import { settings, applySettings } from "./sound";
import { chapters } from "./campaign";
import { items, recipes, facilities } from "./production";
const $ = (s) => document.querySelector(s);
const slotKey = "wild-slot";
function get(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
export const slot = Number(get(slotKey)) || 1;
const key = (i) => "wild-origins-v3" + (i > 1 ? "-" + i : "");
export const saveKey = key(slot);
export const shortcuts = {
  Globe: "m",
  Skills: "t",
  Journal: "j",
  Camp: "c",
  Tribe: "q",
  Idle: "i",
  Pause: "p",
  Gather: "g",
  Build: "b",
  Industry: "u",
  Plant: "v",
  Prospect: "v",
  Explore: "e",
  Arm: "h",
  Disarm: "h",
  Advance: "y",
  Stance: "n",
  Hold: "l",
  Attack: "k",
  Assist: "b",
  Rally: "o",
  Gear: ".",
};
export function binding(name) {
  return settings.bindings[name] || shortcuts[name];
}
export function readSave(raw) {
  if (!raw || raw.length > 4e6) return;
  try {
    const s = JSON.parse(raw, (k, v) => {
      if (
        ["__proto__", "constructor", "prototype"].includes(k) ||
        (typeof v === "string" && /[<>&"']/u.test(v))
      )
        throw Error();
      return v;
    });
    const r = s.run;
    if (
      !Number.isInteger(r.age) ||
      !Number.isInteger(r.port) ||
      !chapters[r.age]?.places[r.port] ||
      (r.researchWork != null &&
        (!Number.isFinite(r.researchWork) || r.researchWork < 0)) ||
      !Array.isArray(r.done) ||
      !Array.isArray(r.learned) ||
      !Array.isArray(r.log) ||
      !r.regions ||
      !Array.isArray(r.stores) ||
      !r.production
    )
      return;
    if (
      !s.units.length ||
      s.units.length > 60 ||
      s.sites.length > 20 ||
      ![s.food, s.wood, s.tech, s.seeds, r.elapsed, ...r.stores].every(
        Number.isFinite,
      )
    )
      return;
    for (let u of s.units) {
      if (
        !Array.isArray(u) ||
        !Number.isInteger(u[0]) ||
        u[0] < 0 ||
        u[0] > 6 ||
        !u.slice(1, 4).every(Number.isFinite)
      )
        return;
      if (Object.values(u[8] || {}).some((k) => k && !items[k])) return;
      if (u[9] != null && !s.sites.some((t) => t[4] === u[9] && t[3] === 1))
        return;
    }
    for (let [x, z, n, p, f] of s.sites)
      if (![x, z, p].every(Number.isFinite) || (f != null && !facilities[f]))
        return;
    if (r.production.mills.length !== facilities.length) return;
    for (let [i, m] of r.production.mills.entries())
      if (
        [m.active, m.repeat, ...m.queue].some(
          (id) => id != null && recipes[id]?.[0] !== i,
        )
      )
        return;
    return s;
  } catch {
    return null;
  }
}
export function menus(api) {
  const box = $("#book");
  const saved = () => readSave(get(saveKey));
  function show(html, back) {
    api.freeze();
    box.innerHTML = html;
    box.oncancel = (e) => {
      e.preventDefault();
      back?.();
    };
    if (!box.open) box.showModal();
    box.scrollTop = 0;
    for (let b of box.querySelectorAll(".back")) b.onclick = back;
  }
  const close = () => box.close();
  function title() {
    const s = saved();
    show(`<section class="cover"><small>THE TRIBE CHRONICLES</small>
 <div class="medallion"><img src="./icons/unit00.png" alt=""></div>
 <h1>Wild Origins</h1>
 <p>From one island to the stars</p>
 ${
   s
     ? `<button class="primary" id="begin">Continue · ${chapters[s.run.age].places[s.run.port][0]}</button><p>Chapter ${s.run.age + 1} &nbsp; / &nbsp; ${api.time(s.run.elapsed)}</p>`
     : `
 <label>Difficulty <select id="difficulty"><option value=".62">Story</option><option selected value="1">Standard</option><option value="1.55">Veteran</option></select></label>
 <label><input id="challenge" type="checkbox"> Challenge · stronger, frequent raids</label>
 <button class="primary" id="begin">Begin expedition</button>`
 }
 <div class="row"><button id="saves">Campaigns · ${slot}</button><button id="options">Settings</button></div></section>`);
    $("#begin").onclick = () => {
      if (!s) {
        api.run.difficulty = +$("#difficulty").value;
        api.run.challenge = $("#challenge").checked;
      }
      close();
      api.begin();
    };
    $("#saves").onclick = () => saves(title);
    $("#options").onclick = () => options(title);
  }
  function saves(back) {
    show(
      `<small>LOCAL ARCHIVE</small><h2>Campaigns</h2>
 ${[1, 2, 3]
   .map((i) => {
     const s = readSave(get(key(i)));
     return `<button class="wide" data-slot="${i}">${i} &nbsp; ${s ? chapters[s.run.age].places[s.run.port][0] + " · " + api.time(s.run.elapsed) : "New expedition"} ${i === slot ? "· Active" : ""}</button>`;
   })
   .join("")}
 <p>Export a backup to a file or import into the active slot. Switching slots saves your current campaign.</p>
 <div class="row"><button id="export">Export</button><button id="import">Import</button><input type="file" accept=".json" hidden id="file"><button id="erase">Reset active slot</button><button class="back">Back</button></div><p id="problem"></p>`,
      back,
    );
    function reload(i) {
      localStorage.setItem(slotKey, String(i));
      api.leave();
      location.reload();
    }
    for (let b of box.querySelectorAll("[data-slot]"))
      b.onclick = () => {
        if (+b.dataset.slot === slot) return back();
        api.save();
        reload(+b.dataset.slot);
      };
    $("#erase").onclick = () => {
      if (confirm("Erase campaign " + slot + " permanently?")) {
        localStorage.removeItem(saveKey);
        reload(slot);
      }
    };
    $("#export").onclick = () => {
      api.save();
      if (!saved())
        return ($("#problem").textContent =
          "Begin an expedition before exporting.");
      let a = document.createElement("a");
      a.download = "wild-origins-" + slot + ".json";
      a.href = URL.createObjectURL(
        new Blob([get(saveKey)], { type: "application/json" }),
      );
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
    $("#import").onclick = () => $("#file").click();
    $("#file").onchange = async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      const s = f.size <= 4e6 && readSave(await f.text());
      if (!s)
        return ($("#problem").textContent =
          "Choose a valid Wild Origins save.");
      if (confirm("Replace campaign " + slot + " with this file?")) {
        localStorage.setItem(saveKey, JSON.stringify(s));
        reload(slot);
      }
    };
  }
  function options(back = close) {
    show(
      `<small>FIELD GUIDE</small><h2>Settings</h2><div class="row"><button class="back">Return</button><button id="saves">Campaigns</button><button id="keys">Controls</button></div>
 <label>Volume <input type="range" min="0" max="1" step=".01" id="volume" value="${settings.volume}"></label>
 <label>Graphics <select id="quality">${["Low", "Balanced", "High"].map((q) => `<option ${settings.quality === q ? "selected" : ""}>${q}</option>`).join("")}</select></label>
 ${Object.entries({
   guide: "Guided objectives",
   large: "Larger interface text",
   contrast: "Colour-blind palette",
   still: "Reduce motion",
   edge: "Pan at screen edges",
 })
   .map(
     ([k, v]) =>
       `<label><input type="checkbox" id="${k}" ${settings[k] ? "checked" : ""}> ${v}</label>`,
   )
   .join("")}`,
      back,
    );
    for (let el of box.querySelectorAll("select,input"))
      el.oninput = () => {
        settings[el.id] =
          el.type === "checkbox"
            ? el.checked
            : el.type === "range"
              ? +el.value
              : el.value;
        applySettings();
        api.quality();
      };
    $("#saves").onclick = () => saves(() => options(back));
    $("#keys").onclick = () => controls(() => options(back));
  }
  function controls(back) {
    show(
      `<small>COMMANDS</small><h2>Controls</h2><button class="back">Back</button>
 <p>Drag to select. Double-click for the same role. Right-click to move or interact. Shift queues orders. Ctrl + 1–9 assigns a group. Press its number to recall it.</p>
 <p>WASD pans. Scroll to zoom, middle drag to orbit. Space returns to camp. On touch, drag to select or use two fingers to pan and pinch.</p>
 <p>F1–F9 activate visible purchases and commands in order. Choose a key below and press its replacement.</p>
 <div class="row">${Object.keys(shortcuts)
   .map(
     (k) =>
       `<button data-key="${k}">${k} · ${binding(k).toUpperCase()}</button>`,
   )
   .join("")}</div><button id="resetKeys">Default bindings</button>`,
      back,
    );
    $("#resetKeys").onclick = () => {
      settings.bindings = {};
      applySettings();
      controls(back);
    };
    for (let b of box.querySelectorAll("[data-key]"))
      b.onclick = () => {
        b.textContent = "Press a key";
        b.onkeydown = (e) => {
          e.preventDefault();
          e.stopPropagation();
          const k = e.key.toLowerCase();
          if (!/^[a-z]$/.test(k) || "wasdzxrf".includes(k))
            return controls(back);
          const name = b.dataset.key;
          for (let n of Object.keys(shortcuts))
            if (binding(n) === k) settings.bindings[n] = binding(name);
          settings.bindings[name] = k;
          applySettings();
          controls(back);
        };
      };
  }
  function guide() {
    show(
      `<small>FIELD GUIDE</small><h2>${api.place()}</h2><p>${api.tip()}</p>
 <div class="row"><button class="primary back">Return to field</button><button id="keys">Controls</button><button id="options">Settings</button></div>
 <details><summary>Building and production</summary><p>Select workers and click trees. Place a Workshop on clear ground. In Industry, assign workers and queue batches. Maintain sets a stock target. Move a worker away to release them.</p></details>
 <details><summary>Expeditions</summary><p>Click an order in the Journal to locate it. Select workers, then click its marker. Protect the crew with guards and menders. Red circles warn of incoming damage. If the party falls or camp is destroyed, retry the expedition.</p></details>
 <details><summary>Evolution</summary><p>Buy Baskets or Training in the first age. Choose a legacy in later ages. Upgrade the Research hall each age. Master two paths by learning their third skills. After four main ports, start the chapter project in Skills and keep workers at the hall. Finish the project and secure all five ports to advance at camp. Regional supplies and insight reset. Heroes and trade posts persist.</p></details>`,
      close,
    );
    $("#keys").onclick = () => controls(guide);
    $("#options").onclick = () => options(guide);
  }
  function result(win) {
    const r = api.run;
    show(
      `<section class="cover ${win ? "finale" : ""}"><small>${win ? "THE LAST VOYAGE" : "EXPEDITION LOST"}</small>
 <div class="orbit"><i></i></div><h1>${win ? "Two worlds united" : api.place()}</h1>
 <p>${win ? "The song of Lyra reaches the island where your tribe began. A second dawn rises over Earth." : r.defeat + ". Regroup and restart the current expedition. Buildings, research and completed ports are safe."}</p>
 <p>${r.age * 5 + r.done.filter((i) => i < 5).length + (r.outposts || []).filter((i) => i >= 25).length} ports · ${r.kills || 0} victories · ${r.injuries || 0} injuries · ${api.time(r.elapsed)}</p>
 ${win ? "<small>Wild Origins · Spencer0 / Evolve<br>Original music and procedural art<br>Thank you for playing</small>" : ""}
 <button class="primary" id="resume">${win ? "Continue exploring" : "Regroup"}</button><button id="saves">Campaigns</button></section>`,
      null,
    );
    $("#resume").onclick = () => {
      close();
      if (!win) api.retry();
    };
    $("#saves").onclick = () => saves(() => result(win));
  }
  return { title, options, guide, result };
}
