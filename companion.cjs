// RetroArch inventory and opt-in import of local owned game files. No remote execution.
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

// Each inbox folder has explicit file types and known compatible cores.
const importSystems = {
  NES: ["Nintendo - Nintendo Entertainment System", ["nes"], ["mesen", "fceumm", "nestopia"]],
  SNES: ["Nintendo - Super Nintendo Entertainment System", ["sfc", "smc"], ["snes9x", "bsnes", "snes9x2010"]],
  GB: ["Nintendo - Game Boy", ["gb"], ["gambatte", "mgba", "sameboy"]],
  GBC: ["Nintendo - Game Boy Color", ["gbc"], ["gambatte", "mgba", "sameboy"]],
  GBA: ["Nintendo - Game Boy Advance", ["gba"], ["mgba", "vbam", "gpsp"]],
  N64: ["Nintendo - Nintendo 64", ["z64", "n64", "v64"], ["mupen64plus_next", "parallel_n64"]],
  Genesis: ["Sega - Mega Drive - Genesis", ["md", "gen", "smd"], ["genesis_plus_gx", "picodrive"]],
};
const component = (name) => name.length > 0 && name.length <= 150 &&
  !/[\\/:*?"<>|\x00-\x1f]/.test(name) && !/[. ]$/.test(name) &&
  !/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name);
function importDirs(base) {
  const cfg = read(p.join(base, "retroarch.cfg"));
  const folder = (key, fallback) => {
    const v = cfg.match(new RegExp("^" + key + '\\s*=\\s*"([^"]*)"', "m"))?.[1];
    return p.resolve(base, (v && v !== "default" ? v : fallback)
      .replace(/^:[\\/]/, "").replace(/^~[\\/]/, () => require("node:os").homedir() + p.sep));
  };
  const abs = fs.realpathSync(base);
  if (!fs.statSync(abs).isDirectory()) throw Error("RetroArch folder is unavailable.");
  const managed = (name) => plainChild(abs, name, true);
  return { base: abs, inbox: managed("WebLibrary Inbox"), output: managed("WebLibrary Games"),
    playlists: fs.realpathSync(folder("playlist_directory", "playlists")),
    cores: fs.realpathSync(folder("libretro_directory", "cores")) };
}
function plainChild(parent, name, make = false) {
  if (!component(name)) throw Error("Invalid local filename.");
  const dest = p.join(parent, name);
  if (make) {
    try { fs.mkdirSync(dest); } catch (e) { if (e.code !== "EEXIST") throw e; }
  }
  const st = fs.lstatSync(dest);
  const resolved = fs.realpathSync(dest);
  if (st.isSymbolicLink() || p.relative(parent, resolved) !== name ||
      (make ? !st.isDirectory() : !st.isFile())) throw Error("Only regular local files and folders are supported.");
  return dest;
}
function pendingImports(dirs) {
  const result = [];
  for (const [system, [db, exts, cores]] of Object.entries(importSystems)) {
    const sourceDir = plainChild(dirs.inbox, system, true);
    const core = cores.find((name) => {
      try { return !!plainChild(dirs.cores, name + "_libretro.dll"); } catch { return false; }
    });
    for (const file of fs.readdirSync(sourceDir).sort()) {
      if (result.length >= 100) return result;
      if (!exts.includes(p.extname(file).slice(1).toLowerCase())) continue;
      try {
        const source = plainChild(sourceDir, file), st = fs.statSync(source);
        if (!st.size || st.size > 128 * 1024 * 1024) continue;
        const outDir = plainChild(dirs.output, system, true);
        const id = hash(JSON.stringify([system, file, st.size, st.mtimeMs, st.ino])).toString("hex");
        result.push({ id, system, db, core, sourceDir, source, outDir, file });
      } catch { /* Invalid, missing, or redirected file: leave it alone. */ }
    }
  }
  return result;
}
function importGame(dirs, jobId) {
  const game = pendingImports(dirs).find(({ id }) => id === jobId);
  if (!game) throw Error("The game is no longer in the inbox. Refresh and try again.");
  if (!game.core) throw Error("Install a compatible RetroArch core on the PC first.");
  const source = plainChild(game.sourceDir, game.file);
  const core = plainChild(dirs.cores, game.core + "_libretro.dll");
  const target = p.join(game.outDir, game.file);
  const name = "Web Library - " + game.system + ".lpl";
  const listFile = p.join(dirs.playlists, name);
  let list = { version:"1.5", default_core_path:"", default_core_name:"",
    label_display_mode:0, right_thumbnail_mode:0, left_thumbnail_mode:0, sort_mode:0, items:[] };
  try {
    list = JSON.parse(read(plainChild(dirs.playlists, name)));
    if (!Array.isArray(list.items)) throw Error("Invalid playlist");
  } catch (e) {
    if (e.code !== "ENOENT") throw Error("The Web Library playlist could not be read.");
  }
  try { fs.copyFileSync(source, target, fs.constants.COPYFILE_EXCL); }
  catch (e) {
    if (e.code !== "EEXIST") throw e;
    const installed = plainChild(game.outDir, game.file);
    if (fs.statSync(installed).size !== fs.statSync(source).size ||
        !hash(fs.readFileSync(source)).equals(hash(fs.readFileSync(installed))))
      throw Error("A different game file with that name is already installed.");
  }
  if (list.items.some((item) => item?.path?.toLowerCase() === target.toLowerCase())) return;
  list.items.push({ path:target, label:p.parse(game.file).name, core_path:core,
    core_name:game.core, crc32:"DETECT", db_name:game.db + ".lpl" });
  const temp = p.join(dirs.playlists, ".weblib-" + c.randomBytes(12).toString("hex") + ".tmp");
  try {
    fs.writeFileSync(temp, JSON.stringify(list, null, 2) + "\n", {flag:"wx"});
    fs.renameSync(temp, listFile);
  } finally { fs.rmSync(temp, {force:true}); }
}
function openInstall(code, blob) {
  if (blob.length < 29 || blob.length > 4096) throw Error("Invalid install message");
  const d = c.createDecipheriv("aes-256-gcm", hash("install:" + code), blob.subarray(0, 12));
  d.setAuthTag(blob.subarray(-16));
  return JSON.parse(Buffer.concat([d.update(blob.subarray(12, -16)), d.final()]));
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
  const allowInstalls = process.argv.includes("--enable-install");
  const api = "https://weblibraryy.awesomemahbvc.workers.dev/api/inventory";
  const headers = { Authorization: "Bearer " + hash("auth:" + code).toString("hex") };
  const dirs = allowInstalls ? importDirs(root) : null;
  if (dirs) console.log("Installs enabled. Put owned game files in:", dirs.inbox);
  let last = "", sent = 0, receipt = null;
  async function tick() {
    try {
      if (dirs) {
        const response = await fetch(api + "?slot=install", {headers, redirect:"error", signal:AbortSignal.timeout(12000)});
        if (response.ok) {
          let job;
          try { job = openInstall(code, Buffer.from(await response.arrayBuffer())); } catch { /* Never act on corrupted messages. */ }
          if (job && /^[a-f0-9]{64}$/.test(job.game) && /^[a-f0-9]{32}$/.test(job.id) &&
              Number.isSafeInteger(job.until) && job.until >= Date.now() && job.until <= Date.now() + 600000 &&
              job.id !== receipt?.id) {
            try { importGame(dirs, job.game); receipt = {id:job.id, ok:true}; }
            catch (e) { console.error("Import failed:", e.message); receipt = {id:job.id, ok:false, reason:e.code ? "The PC could not read or write the selected file." : e.message}; }
          }
        }
      }
      const data = scan(root);
      if (dirs) {
        data.ready = pendingImports(dirs).map(({id,system,file,core}) => [id,system,file,core || ""]);
        data.receipt = receipt;
      }
      const digest = hash(JSON.stringify(data)).toString("hex");
      if (digest !== last || Date.now() - sent > 3600000) {
        const res = await fetch(
          api,
          {
            method: "PUT",
            redirect: "error",
            signal: AbortSignal.timeout(20000),
            headers,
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
    if (!process.argv.includes("--once")) setTimeout(tick, dirs ? 20000 : 300000);
  }
  await tick();
}
module.exports = { scan, seal, importDirs, pendingImports, importGame, openInstall };
if (require.main === module) run();
