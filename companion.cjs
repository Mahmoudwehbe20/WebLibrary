// Read-only RetroArch inventory. No remote command channel.
const fs = require("node:fs"),
  p = require("node:path"),
  z = require("node:zlib"),
  c = require("node:crypto");
const hash = (s) => c.createHash("sha256").update(s).digest();
const root = process.argv[2] || "C:\\RetroArch-Win64";
const home = p.join(process.env.LOCALAPPDATA || __dirname, "WebLibrary");
const read = (file) => fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "");
function playlist(file) {
  let b = fs.readFileSync(file);
  if (b.subarray(0, 6).toString() === "#RZIPv") {
    const chunks = [];
    let size = 0;
    for (let i = 20; i < b.length;) {
      const n = b.readUInt32LE(i);
      i += 4;
      const inflate = b[6] === 1 ? z.inflateSync : z.zstdDecompressSync;
      const part = inflate(b.subarray(i, i + n), {
        maxOutputLength: 8 * 1024 * 1024,
      });
      size += part.length;
      if (size > 64000000) throw Error("Oversized playlist");
      chunks.push(part);
      i += n;
    }
    b = Buffer.concat(chunks);
  }
  const s = b
    .toString()
    .replace(/^\uFEFF/, "")
    .trimStart();
  if (s.startsWith("{")) return JSON.parse(s);
  const lines = s.split(/\r?\n/),
    items = [];
  for (let i = 0; i + 5 < lines.length; i += 6)
    items.push({
      path: lines[i],
      label: lines[i + 1],
      core_path: lines[i + 2],
      db_name: lines[i + 5],
    });
  return { items };
}
function scan(base) {
  const cfg = read(p.join(base, "retroarch.cfg"));
  const resolve = (s) =>
    p.resolve(
      base,
      s
        .replace(/^:[\\/]/, "")
        .replace(/^~[\\/]/, () => require("node:os").homedir() + p.sep),
    );
  const folder = (key, fallback) => {
    const v = cfg.match(new RegExp("^" + key + '\\s*=\\s*"([^"]*)"', "m"))?.[1];
    return resolve(v && v !== "default" ? v : fallback);
  };
  const cores = fs
    .readdirSync(folder("libretro_directory", "cores"))
    .filter((f) => /_libretro\.dll$/i.test(f))
    .map((f) => f.replace(/_libretro\.dll$/i, ""))
    .sort();
  const dir = folder("playlist_directory", "playlists"),
    games = [],
    seen = new Set();
  let missing = 0,
    skipped = 0;
  for (const file of fs
    .readdirSync(dir)
    .filter((x) => /\.lpl$/i.test(x) && !/^content_/i.test(x))) {
    try {
      const list = playlist(p.join(dir, file));
      for (const g of list.items) {
        if (!g?.path || /^(?:\\\\|\/\/|[a-z]{2,}:)/i.test(g.path)) continue;
        const local = resolve(g.path.split("#")[0]),
          key = local.toLowerCase();
        if (seen.has(key)) continue;
        if (!fs.statSync(local, { throwIfNoEntry: false })?.isFile()) {
          missing++;
          continue;
        }
        seen.add(key);
        const system = p.basename(g.db_name || file).replace(/\.lpl$/i, "");
        const title = p.basename(g.label || p.parse(local).name);
        const raw = [g.core_path, list.default_core_path].find(
          (v) => v && v !== "DETECT",
        );
        const core = raw ? p.basename(raw).replace(/_libretro\.dll$/i, "") : "";
        games.push([system, title, core]);
      }
    } catch {
      skipped++;
    }
  }
  return { games, cores, missing, skipped };
}
function seal(code, data) {
  const iv = c.randomBytes(12),
    cipher = c.createCipheriv("aes-256-gcm", hash("key:" + code), iv);
  return Buffer.concat([
    iv,
    cipher.update(JSON.stringify(data)),
    cipher.final(),
    cipher.getAuthTag(),
  ]);
}
async function run() {
  fs.mkdirSync(home, { recursive: true });
  const file = p.join(home, "pair.txt");
  if (!fs.existsSync(file))
    fs.writeFileSync(file, c.randomBytes(12).toString("hex"), {
      mode: 0o600,
      flag: "wx",
    });
  const code = read(file).trim();
  if (!/^[0-9a-f]{24}$/.test(code)) throw Error("Invalid pairing file");
  console.log(
    "Web Library > Retro > Installed. Private code:",
    code.match(/.{4}/g).join("-"),
  );
  let last = "",
    sent = 0;
  async function tick() {
    try {
      const data = scan(root),
        digest = hash(JSON.stringify(data)).toString("hex");
      if (digest !== last || Date.now() - sent > 3600000) {
        const res = await fetch(
          "https://weblibraryy.awesomemahbvc.workers.dev/api/inventory",
          {
            method: "PUT",
            redirect: "error",
            signal: AbortSignal.timeout(20000),
            headers: {
              Authorization: "Bearer " + hash("auth:" + code).toString("hex"),
            },
            body: seal(code, { ...data, updated: Date.now() }),
          },
        );
        if (res.status !== 204) throw Error("Sync returned " + res.status);
        last = digest;
        sent = Date.now();
        console.log(
          "Synced",
          data.games.length,
          "games,",
          data.cores.length,
          "cores,",
          data.missing,
          "missing,",
          data.skipped,
          "unreadable playlists",
        );
      }
    } catch (e) {
      console.error(e.message);
    }
    if (!process.argv.includes("--once")) setTimeout(tick, 300000);
  }
  await tick();
}
module.exports = { scan, seal };
if (require.main === module) run();
