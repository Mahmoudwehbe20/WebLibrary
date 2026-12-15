(() => {
  "use strict";
  const key = "weblib:pc-downloads-address";
  let destination = "";
  function privateAddress(value) {
    let u;
    try { u = new URL(String(value).trim()); } catch { return ""; }
    if (!["http:", "https:"].includes(u.protocol) || u.port !== "8765" ||
        u.username || u.password || u.pathname !== "/" || u.search || u.hash) return "";
    const h = u.hostname;
    const n = /^\d{1,3}(?:\.\d{1,3}){3}$/.test(h) ? h.split(".").map(Number) : [];
    if (h !== "localhost" && h !== "127.0.0.1" &&
        !(n.length === 4 && n.every(v => v >= 0 && v <= 255) &&
          (n[0] === 10 || (n[0] === 192 && n[1] === 168) ||
           (n[0] === 172 && n[1] >= 16 && n[1] < 32)))) return "";
    return u.origin + "/";
  }
  function saved() {
    try { return privateAddress(localStorage.getItem(key) || ""); } catch { return ""; }
  }
  function suggested() {
    const hash = new URLSearchParams(location.hash.slice(1));
    return privateAddress(hash.get("pc") || "");
  }
  function openAt(address) {
    const link = document.createElement("a");
    link.href = address + (destination ? "#retro=" + encodeURIComponent(destination) : "#downloads");
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.click();
  }
  function dialog() {
    let el = document.getElementById("wl-pc-link");
    if (el) return el;
    el = document.createElement("dialog");
    el.id = "wl-pc-link";
    el.setAttribute("aria-labelledby", "wl-pc-heading");
    el.innerHTML = '<form id="wl-pc-form"><h2 id="wl-pc-heading">PC downloads</h2><p>Open the download companion on your PC’s Wi-Fi or private network. Downloads continue on your PC after you close this page.</p><label for="wl-pc-address">Companion address</label><input id="wl-pc-address" type="url" placeholder="http://192.168.x.x:8765/" autocomplete="off" spellcheck="false" required><p id="wl-pc-status" role="status"></p><div><button type="button" data-pc-close>Cancel</button><button type="submit">Save and open</button></div></form>';
    document.body.append(el);
    el.querySelector("[data-pc-close]").onclick = () => el.close();
    el.querySelector("form").onsubmit = (event) => {
      event.preventDefault();
      const address = privateAddress(el.querySelector("input").value);
      if (!address) { el.querySelector("[role=status]").textContent = "Enter the private address shown on your PC, including port 8765."; return; }
      try { localStorage.setItem(key, address); } catch {}
      if (suggested()) history.replaceState(null, "", location.pathname + location.search);
      el.close();
      openAt(address);
    };
    return el;
  }
  function show(game = "", edit = false) {
    destination = String(game || "").slice(0, 160);
    const address = saved();
    if (address && !edit) return openAt(address);
    const el = dialog();
    el.querySelector("input").value = suggested() || address;
    el.querySelector("[role=status]").textContent = "";
    if (!el.open) el.showModal();
  }
  function addGameLink(anchor, game) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "wl-pc-game";
    b.textContent = "Find on PC";
    b.onclick = () => show(game.name);
    anchor.append(b);
  }
  window.PCDownloads = { show, addGameLink };
  function init() {
    const row = document.querySelector("#app header .marquee");
    const gear = row?.querySelector(".gear");
    if (row && gear) {
      const button = document.createElement("button");
      button.type = "button";
      button.id = "wl-pc-shortcut";
      button.innerHTML = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v12m-4-4 4 4 4-4M5 16v4h14v-4"/></svg><span>Downloads</span>';
      button.onclick = () => show();
      gear.before(button);
    }
    const field = document.getElementById("dsinput")?.closest("details");
    if (field) {
      const group = document.createElement("details");
      group.className = "fold";
      const summary = document.createElement("summary");
      summary.textContent = "PC downloads";
      const help = document.createElement("p");
      help.className = "help";
      help.textContent = "Set or update the private address of your Windows download companion. This does not change your game catalog.";
      const edit = document.createElement("button");
      edit.type = "button";
      edit.className = "chip";
      edit.textContent = "Edit PC address";
      edit.onclick = () => show("", true);
      group.append(summary, help, edit);
      field.after(group);
    }
    if (suggested()) show("", true);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
