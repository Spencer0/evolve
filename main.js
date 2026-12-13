import { menus, saveKey, binding, readSave } from "./journal";
import {
  encounter,
  hero,
  level,
  range,
  roles,
  prices,
  badge,
  traits,
  names,
  talents,
  dropNames,
  fighter,
} from "./encounters";
import { geography, navigatorFor, atmosphere } from "./terrain";
import { sound, music, settings, applySettings } from "./sound";
import {
  facilities,
  items,
  makeProduction,
  recipes,
  insightFee,
} from "./production";
import {
  legacies,
  chapters,
  createCampaign,
  skills,
  masteries,
  powers,
  jobFee,
  colors,
  instructions,
  stationNames,
} from "./campaign";
import { resourceModel, vessel, landmark, guardian } from "./frontier";
import { globe } from "./globe";
import { tip as bindTip, hideTip, refreshTip } from "./tips";
import { transition } from "./transition";
import { outline } from "./outline";
import "./ui.css";
import * as T from "three";
import {
  scene,
  V,
  group,
  part,
  bake as mergeModel,
  plant,
  hut,
  character,
  island,
  tau,
  rand,
} from "./art";
const $ = (s) => document.querySelector(s),
  renderer = new T.WebGLRenderer({ antialias: true }),
  canvas = renderer.domElement;
canvas.id = "world";
document.body.append(canvas);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
const cam = new T.OrthographicCamera(-15, 15, 10, -10, 0.1, 150),
  center = new V(),
  sun = new T.DirectionalLight(0xffedcc, 2.35);
sun.position.set(-15, 26, 12);
sun.castShadow = true;
Object.assign(sun.shadow.camera, {
  left: -32,
  right: 32,
  top: 32,
  bottom: -32,
  far: 90,
});
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.00035;
sun.shadow.normalBias = 0.024;
scene.add(sun, new T.HemisphereLight(0xfffaff, 0xffdba2, 1.68));
const up = new V(0, 1, 0);
let run = createCampaign(),
  ready = false,
  jobs = [],
  field = [],
  ship = null;
let blueprint = null;
run.production = makeProduction();
const era = () => stage + planet;
const resources = [
  ["Fruit", "Wood", "Sunleaf Jungle"],
  ["Berries", "Hardwood", "Amber Highlands"],
  ["Grain", "Copper", "River Plains"],
  ["Spores", "Prism", "Prism Coast"],
  ["Nectar", "Aether", "Lyra"],
];
const harvest = (k) => (k === 3 ? 14 : 6) + (baskets ? 4 : 0) + stage * 2;
const damage = (k) =>
  [3, 17, 32, 20, 20, 0, 24][k] *
  (training ? 1.25 : 1) *
  (era() + 1) *
  (era() === 2 && learned(5) ? 1.25 : 1) *
  (era() === 1 && run.power ? 2 : 1) *
  (legacy(3, 1) ? 1.3 : 1);
const picture = (id, alt = "") => {
  if (/^unit.[456]$/.test(id))
    id = id.slice(0, -1) + { 4: 1, 5: 3, 6: 2 }[id.at(-1)];
  if (id === "food" || id === "wood")
    alt = resources[era()][id === "food" ? 0 : 1];
  if (era()) {
    if (id === "gather") id = "food";
    if (id.startsWith("house")) id = "house" + (Number(id.slice(5)) + 1);
    if (["food", "wood"].includes(id) || id.startsWith("house"))
      id = "era" + era() + id;
  }
  return `<img src="./icons/${id}.${["seed", "compass", "training", "flag", "stop"].includes(id) ? "svg" : "png"}" alt="${alt}">`;
};
let seeds = 0,
  treeModel;
let yaw = 0,
  pitch = 0.865,
  orbit,
  zoom = 20,
  stage = 0,
  planet = 0,
  food = 30,
  wood = 20,
  tech = 0,
  time = 0,
  mode = "",
  paused = false,
  notice = 0,
  won = false;
let units = [],
  sel = [],
  nodes = [],
  sites = [],
  terrain,
  boss,
  fire,
  flames = [],
  hover,
  drag;
const ages = ["Monkey Tribe", "Great Apes", "Humans", "Starborn"],
  houses = ["Workshop", "Forge", "Observatory", "Starport", "Beacon"],
  heroes = [
    ["Moko", "Pip"],
    ["Bruno", "Ivy"],
    ["Terra", "Sol"],
    ["Nova", "Orin"],
    ["Sola", "Vireo"],
  ],
  keys = {},
  map = $("#map"),
  ctx = map.getContext("2d");
const point = (x, z) => new V(x, 0, z),
  dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
function camera() {
  let h = Math.max(zoom, (zoom * 0.98 * innerHeight) / innerWidth),
    w = (h * innerWidth) / innerHeight;
  Object.assign(cam, {
    left: -w / 2,
    right: w / 2,
    top: h * 0.43,
    bottom: -h * 0.57,
  });
  cam.position
    .copy(center)
    .add(new V().setFromSphericalCoords(64, Math.PI / 2 - pitch, yaw));
  cam.lookAt(center);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
}
onresize = () => {
  renderer.setSize(innerWidth, innerHeight);
  camera();
};
onresize();
function ring(parent, r, color) {
  let m = new T.Mesh(
    new T.RingGeometry(r - 0.075, r, 40),
    new T.MeshBasicMaterial({ color, side: T.DoubleSide }),
  );
  parent.add(m);
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.096;
  return m;
}
let building = null,
  baskets = false,
  training = false;
const camp = { name: "Tribe camp", p: point(-1.6, -1.8) },
  lodge = { name: "Guard lodge", p: point(1.5, -2.3) };
const structures = () => [camp, lodge, ...sites];
const canGather = (u) => u.kind === 0 || u.kind === 3;
const selectionRing = ring(scene, 1, 0xffff80);
const cursor = ring(scene, 1, 0xffed65);
function spawn(kind, x = rand() * 3 - 1.5, z = 3) {
  let g = group(scene, x, 0, z),
    u = {
      kind,
      g,
      p: g.position,
      hp: 100,
      ring: ring(g, 0.85, 0xffff8a),
      wait: 0,
    };
  u.trait = units.length % 4;
  u.born = era();
  u.stance = "guard";
  u.queue = [];
  dress(u);
  units.push(u);
  return u;
}
function dress(u) {
  u.body?.removeFromParent();
  Object.assign(
    u,
    character(u.g, stage, u.kind < 4 ? u.kind : [1, 3, 2][u.kind - 4]),
  );
  badge(u);
  if (planet)
    for (let j of [-1, 1]) {
      part(
        u.body,
        0xb992ff,
        j * 0.38,
        1.94,
        -0.13,
        0.12,
        0.54,
        0.12,
        4,
      ).rotation.z = -j * 0.4;
      part(
        u.body,
        0x77ffff,
        j * 0.66,
        1.05,
        -0.35,
        0.33,
        0.64,
        0.13,
        4,
      ).rotation.z = -j * 0.67;
    }
  showGear(u);
}
const prod = () => run.production;
const inv = () => prod().inventory;
const buff = (id) => prod().buffs[id] > 0;
const hasMill = (i) => sites.some((s) => s.facility === i && s.progress === 1);
const millSite = (i) => sites.find((s) => s.facility === i);
const millName = (i) => facilities[i][0];
const materialName = (k) =>
  ({
    food: labels()[0],
    wood: labels()[1],
    a: labels()[2],
    b: labels()[3],
    c: labels()[4],
  })[k] || items[k][0];
function stock(k) {
  return (
    {
      food,
      wood,
      a: run.stores[0],
      b: run.stores[1],
      c: run.stores[2],
      exotic: run.stores[2],
      seed: seeds,
    }[k] ??
    inv()[k] ??
    0
  );
}
function addStock(k, n) {
  if (k === "food") food += n;
  else if (k === "wood") wood += n;
  else if (k === "seed") seeds += n;
  else if (["a", "b", "c", "exotic"].includes(k))
    run.stores[{ a: 0, b: 1, c: 2, exotic: 2 }[k]] += n;
  else inv()[k] = (inv()[k] || 0) + n;
}
const missing = (r) => Object.entries(r[5]).find(([k, n]) => stock(k) < n);
const assigned = (i) => units.filter((u) => u.shift === i);
function currentJob(u) {
  if (u.down) return "Recovering";
  if (u.shift != null) return millName(u.shift);
  if (u.task === boss) return "Hunting";
  if (u.task?.type === "site") return "Building";
  if (u.task?.type === "job") return u.task.label;
  if (specialty(u.task)) return chapter().goods[u.task.index];
  if (u.task?.type === "wood") return labels()[1];
  if (u.task?.type === "food") return labels()[0];
  return u.task ? "Traveling" : "Idle";
}
function assignShift(i, chosen) {
  const site = millSite(i);
  if (assigned(i).length >= 3) return;
  const u =
    chosen ||
    units.find((u) => !u.kind && !u.down && u.shift == null && !u.task) ||
    units.find(
      (u) => !u.kind && !u.down && u.shift == null && u.task?.type !== "site",
    );
  if (!u) return;
  order({ p: site.p.clone().add(point(assigned(i).length - 1, 1.72)) }, [u]);
  u.shift = i;
}
function millSign(g, i) {
  const colors = [0xff6825, 0x52dfff, 0xfbc84c, 0x82a2b0, 0x67e260];
  part(g, 0x482818, 0, 2.2, 1.57, 0.49, 0.49, 0.09, 3).rotation.z = 0.785;
  part(g, colors[i], 0, 2.2, 1.73, 0.4, 0.49, 0.22, 4);
  // Distinct silhouettes stay readable as the base architecture changes.
  if (i === 0) {
    part(g, 0x523537, 1.22, 0.46, 0.9, 0.6, 0.4, 0.6, 1);
    part(g, 0xffb636, 1.22, 0.89, 0.9, 0.52, 0.07, 0.52, 1);
    for (let j = 0; j < 6; j++)
      part(
        g,
        j % 2 ? 0xef4f28 : 0x8bcc45,
        1.22 + 0.27 * Math.cos(j),
        1,
        0.9 + 0.27 * Math.sin(j),
        0.15,
      );
  } else if (i === 1) {
    part(g, 0x255061, -1.1, 1.65, 0.32, 0.2, 1.65, 0.2, 1);
    part(g, 0x6aeeff, -1.1, 3.58, 0.32, 0.39, 0.49, 0.39, 4);
    for (let j = 0; j < 10; j++)
      part(
        g,
        0xffcc6b,
        -1.1 + 0.67 * Math.cos((j * tau) / 10),
        3.58 + 0.67 * Math.sin((j * tau) / 10),
        0.32,
        0.095,
      );
  } else if (i === 4) {
    for (let j = 0; j < 7; j++)
      part(
        g,
        j % 2 ? 0xc2fc51 : 0x53bd72,
        -1.25,
        1.75,
        0.65,
        0.26,
        1.04,
        0.27,
      ).rotation.z = (j - 3) * 0.46;
    part(g, 0xee7eb6, -1.25, 2.72, 0.65, 0.32);
  } else {
    for (let j = 0; j < (i === 2 ? 1 : 2); j++) {
      const x = -1.08 + j * 2.16,
        h = 3.25 + j * 0.5;
      part(g, 0x55444a, x, h / 2, -0.48, 0.32, h / 2, 0.32, 1);
      part(g, 0xb58b5b, x, h, -0.48, 0.41, 0.15, 0.41, 1);
      part(g, 0xff8438, x, h + 0.16, -0.48, 0.29, 0.07, 0.29, 1);
    }
  }
}
function millActive(i) {
  return (
    prod().mills[i].active != null ||
    (i === 1 && run.researchWork != null && assigned(i).length > 0)
  );
}
function millStatus(i) {
  if (i === 1 && run.researchWork != null) return projectStatus();
  const mill = prod().mills[i];
  if (!assigned(i).length) return "Needs a worker";
  if (mill.active != null)
    return (
      items[recipes[mill.active][2]][0] +
      " · " +
      Math.floor((mill.worked / recipes[mill.active][4]) * 100) +
      "%"
    );
  const next = mill.queue[0] ?? mill.repeat;
  if (next == null) return "Idle";
  if (!mill.queue.length && stock(recipes[next][2]) >= mill.limit)
    return "Stock target met";
  const m = missing(recipes[next]);
  if (m) return "Needs " + materialName(m[0]);
  return "Ready";
}
const meals = { tea: 120, stew: 45, roast: 90, ration: 60 };
function serve(k) {
  if (!stock(k) || buff(k)) return;
  addStock(k, -1);
  prod().buffs[k] = meals[k];
  sound("win");
}
function productionRate(mill, workers) {
  return (
    (1 + 0.25 * (mill.rank || 0)) *
    (era() === 2 && learned(6) ? 2 : 1) *
    (legacy(2, 0) ? 1.25 : 1) *
    (1 + (workers - 1) * 0.65)
  );
}
function manufacture(dt) {
  if (prod().autoServe) for (let k of Object.keys(meals)) serve(k);
  for (const k in prod().buffs)
    prod().buffs[k] = Math.max(0, prod().buffs[k] - dt);
  prod().mills.forEach((mill, i) => {
    const site = millSite(i);
    if (!site || site.progress < 1) return;
    const crew = assigned(i).filter(
      (u) => !u.down && !u.load && dist(u.p, site.p) < 3,
    );
    if (!crew.length) return;
    const work = dt * productionRate(mill, crew.length);
    // A chapter project takes priority. Resume the paid batch afterwards.
    if (i === 1 && run.researchWork != null) {
      run.researchWork += work;
      if (run.researchWork >= projectCost()) {
        run.researchWork = null;
        run.learned.push(9);
        air.burst(site.p, 0x83ebff, 20);
        sound("win");
        say(
          chapter().final +
            " complete • " +
            (requiredPorts() < 5 ? "Secure the last port" : "Return to camp"),
        );
        menu();
        saveGame();
      }
      return;
    }
    if (mill.active == null) {
      let id = mill.queue[0] ?? mill.repeat;
      if (id == null) return;
      const r = recipes[id];
      if (!mill.queue.length && stock(r[2]) >= mill.limit) return;
      if (missing(r)) return;
      for (const [k, n] of Object.entries(r[5])) addStock(k, -n);
      mill.active = id;
      mill.queue.shift();
    }
    mill.worked += work;
    const r = recipes[mill.active];
    if (mill.worked >= r[4]) {
      addStock(r[2], r[3]);
      mill.made = Math.min(3, (mill.made || 0) + 1);
      mill.worked = 0;
      mill.active = null;
      if (mill.repeat != null && stock(r[2]) >= mill.limit)
        say(millName(i) + " • Stock target met");
      sound("build");
      say("+" + r[3] + " " + items[r[2]][0] + " • " + millName(i));
    }
  });
}
function wear(u, slot, id) {
  u.gear ??= {};
  if (id && !stock(id)) return;
  const old = u.gear[slot];
  if (old) addStock(old, 1);
  if (id) addStock(id, -1);
  u.gear[slot] = id;
  showGear(u);
}
function showGear(u) {
  u.emblem?.removeFromParent();
  u.emblem = group(u.body);
  const { Weapon, Armor, Tool } = u.gear || {};
  if (Weapon) {
    const c = items[Weapon][4];
    for (let i = 0; i < 7; i++)
      part(
        u.emblem,
        c,
        -0.67 + 0.31 * Math.sin((i * tau) / 7),
        1.74 + 0.31 * Math.cos((i * tau) / 7),
        0,
        0.085,
        0.14,
        0.085,
        4,
      );
    part(u.emblem, c, -0.67, 1.74, 0, 0.22, 0.36, 0.22, 4);
    part(u.emblem, 0xffefc0, -0.67, 1.94, 0.09, 0.08, 0.13, 0.08, 4);
  }
  if (Armor)
    for (let j of [-1, 1])
      part(
        u.emblem,
        Armor === "mantle" ? 0xc8933b : 0x5abfff,
        j * 0.42,
        0.85,
        0,
        0.19,
        0.14,
        0.22,
      );
  if (Armor)
    part(
      u.emblem,
      Armor === "mantle" ? 0xd28348 : 0x519dff,
      0,
      0.58,
      -0.3,
      0.48,
      0.62,
      0.14,
      2,
    );
  if (Tool)
    for (let j of [-1, 1])
      part(u.emblem, 0xffcc74, j * 0.22, 0.72, -0.48, 0.052, 0.31, 0.035, 3);
  if (Tool) part(u.emblem, 0x966639, 0, 0.71, -0.31, 0.28, 0.31, 0.17, 3);
}
function equipBonus(u, slot) {
  return items[u.gear?.[slot]]?.[3] || 0;
}
let selectedMill = 0,
  gearIndex = 0;
function planRecipe(id) {
  const orders = [],
    counts = {},
    short = new Set();
  function make(recipe, depth) {
    const [station, age, k, n, , cost] = recipes[recipe];
    if (!hasMill(station)) short.add(millName(station));
    const lines = [];
    for (let [key, need] of Object.entries(cost)) {
      counts[key] ??= stock(key);
      const child = recipes.findIndex((r) => r[2] === key && r[1] <= era());
      let more = "";
      if (child >= 0 && counts[key] < need && depth < 8) {
        const batches = Math.ceil((need - counts[key]) / recipes[child][3]);
        for (let j = 0; j < batches; j++) more += make(child, depth + 1);
      }
      counts[key] -= need;
      lines.push(
        "<li>" +
          materialName(key) +
          " · " +
          stock(key) +
          " / " +
          need +
          more +
          "</li>",
      );
    }
    orders.push(recipe);
    counts[k] = (counts[k] || 0) + n;
    if (
      prod().mills[station].queue.length +
        orders.filter((n) => recipes[n][0] === station).length >
      10
    )
      short.add("queue space");
    return "<ul>" + lines.join("") + "</ul>";
  }
  const tree = make(id, 0);
  return { tree, orders, missing: [...short].join(", ") };
}
function chain(id) {
  let chain = planRecipe(id);
  if (chain.orders.length < 2) return "";
  return (
    "<details><summary>Recipe tree · " +
    chain.orders.length +
    " batches</summary>" +
    chain.tree +
    '<button data-chain="' +
    id +
    '" ' +
    (chain.missing ? "disabled" : "") +
    ">" +
    (chain.missing ? "Needs " + chain.missing : "Queue prerequisites + item") +
    "</button></details>"
  );
}
function factoryPage() {
  const i = selectedMill,
    m = prod().mills[i],
    built = hasMill(i),
    site = millSite(i);
  const staff = assigned(i);
  const roster = units
    .map((u, j) =>
      !u.kind
        ? `<button class="${u.shift === i ? "chosen" : ""}" data-staff="${j}" ${u.down || (u.shift !== i && staff.length === 3) ? "disabled" : ""}>${unitName(u)} · ${currentJob(u)}</button>`
        : "",
    )
    .join("");
  const inventory = Object.entries(inv())
    .filter(([k, n]) => n > 0)
    .map(([k, n]) => `<span>${items[k][0]} × ${n}</span>`)
    .join("");
  contents.innerHTML = `<div class="factory"><section><small>Settlement</small>
 ${facilities.map(([name, age, cost], j) => (age <= era() ? `<button data-mill="${j}" class="port ${j === i ? "chosen" : ""}">${picture(facilities[j][4])} ${name}<div>${hasMill(j) ? millStatus(j) : cost + " " + labels()[1]}</div></button>` : "")).join("")}
 <h3>Stores</h3><div class="inventory">${inventory || "No finished goods yet"}</div>
 ${["stew", "roast", "tea", "ration"].map((k) => (stock(k) || buff(k) ? `<button class="port" data-eat="${k}" ${!stock(k) || buff(k) ? "disabled" : ""}>${buff(k) ? Math.ceil(prod().buffs[k]) + "s" : "Serve"} · ${items[k][0]}</button>` : "")).join("")}
 </section><section><small>Production</small><h2>${millName(i)}</h2>
 ${
   !built
     ? `<button id="plan" ${site || pending() || wood < facilities[i][2] ? "disabled" : ""}>${site ? "Under construction" : pending() ? "Finish construction first" : "Place • " + facilities[i][2] + " " + labels()[1]}</button>`
     : `<div class="staff"><button id="less" ${!staff.length ? "disabled" : ""}>−</button> ${staff.length} / 3 workers <button id="more" ${staff.length >= 3 ? "disabled" : ""}>+</button> <button id="locateMill">Locate</button></div>
 <details><summary>Choose workers · ${staff.map((u) => "#" + (units.indexOf(u) + 1)).join(", ") || "Unstaffed"}</summary><div class="staff">${roster}</div></details>
 ${i === 1 && run.researchWork != null ? '<p class="here">Chapter research in progress</p>' : ""}
 <p>${millStatus(i)} • ${m.queue.length} queued</p>
 <div class="staff"><button id="millRank" ${(m.rank || 0) >= era() + 1 || wood < millRankPrice() ? "disabled" : ""}>${(m.rank || 0) > era() ? "Rank " + m.rank + " · Max" : "Rank " + ((m.rank || 0) + 1) + " · +25% speed · " + millRankPrice() + " " + labels()[1]}</button>${i === 0 ? '<button id="serve" class="' + (prod().autoServe ? "chosen" : "") + '">Auto-serve ' + (prod().autoServe ? "on" : "off") + "</button>" : ""}</div>
 <div class="queue">${m.queue.map((id, j) => `<button data-remove="${j}">${items[recipes[id][2]][0]} ×</button>`).join("")}</div>
 ${m.repeat != null ? `<p>Maintain ${items[recipes[m.repeat][2]][0]} <input id="limit" type="number" min="1" max="999" aria-label="Stock target" value="${m.limit}"></p>` : ""}
 ${recipes
   .map(([station, age, k, n, duration, cost], id) =>
     station === i && age <= era()
       ? `<div class="recipe"><strong>${items[k][0]} × ${n} · ${duration}s</strong><p>${items[k][1]}</p><div>Consumes · ${Object.entries(
           cost,
         )
           .map(
             ([key, need]) =>
               `<span class="${stock(key) < need ? "short" : ""}">${materialName(key)} ${stock(key)} / ${need}</span>`,
           )
           .join(
             " · ",
           )}</div><button data-make="${id}" ${m.queue.length >= 10 ? "disabled" : ""}>Queue</button> <button data-auto="${id}" class="${id === m.repeat ? "chosen" : ""}">${id === m.repeat ? "Stop auto" : "Maintain"}</button>${chain(id)}</div>`
       : "",
   )
   .join("")}`
 }
 </section></div>`;
  const click = (s, fn) =>
    contents.querySelectorAll(s).forEach(
      (b) =>
        (b.onclick = () => {
          fn(b);
          if (atlas.open) drawPage();
        }),
    );
  click("[data-mill]", (b) => (selectedMill = +b.dataset.mill));
  click("[data-staff]", (b) => {
    let u = units[+b.dataset.staff];
    if (u.shift === i) u.shift = null;
    else assignShift(i, u);
  });
  click("#more", () => assignShift(i));
  click("#less", () => (staff.at(-1).shift = null));
  click("#locateMill", () => {
    select([], site);
    focusField(site);
  });
  click("[data-make]", (b) => {
    m.queue.push(+b.dataset.make);
    if (!assigned(i).length) assignShift(i);
  });
  click("[data-remove]", (b) => m.queue.splice(+b.dataset.remove, 1));
  click("[data-auto]", (b) => {
    m.repeat = m.repeat === +b.dataset.auto ? null : +b.dataset.auto;
    if (m.repeat != null && !assigned(i).length) assignShift(i);
  });
  if ($("#limit"))
    $("#limit").onchange = (e) => {
      m.limit = Math.min(999, Math.max(1, Math.floor(+e.target.value || 1)));
      e.target.value = m.limit;
    };
  click("#serve", () => (prod().autoServe = !prod().autoServe));
  click("#millRank", () => {
    if ((m.rank || 0) <= era() && cost(0, millRankPrice())) {
      m.rank = (m.rank || 0) + 1;
      menu();
      saveGame();
    }
  });
  click("[data-chain]", (b) => {
    const plan = planRecipe(+b.dataset.chain);
    if (plan.missing) return;
    for (const id of plan.orders) {
      const station = recipes[id][0];
      prod().mills[station].queue.push(id);
      if (!assigned(station).length) assignShift(station);
    }
  });
  click("[data-eat]", (b) => serve(b.dataset.eat));
  click("#plan", () => {
    const crew = units
      .filter((u) => !u.kind && !u.down && u.shift == null)
      .sort((a, b) => Number(!!a.task) - Number(!!b.task))
      .slice(0, 3);
    atlas.close();
    if (!crew.length) return say("Free a worker or disarm a guard");
    select(crew);
    mode = "Build";
    blueprint = i;
    say("Place " + millName(i) + " on open grass");
  });
}
function slots(u) {
  return ["Weapon", "Armor", "Tool"].filter((k) =>
    k === "Tool" ? canGather(u) : k !== "Weapon" || u.kind !== 5,
  );
}
function fitBest(u) {
  for (const slot of slots(u)) {
    const best = Object.keys(items)
      .filter((k) => items[k][2] === slot && stock(k) > 0)
      .sort((a, b) => items[b][3] - items[a][3])[0];
    if (best && items[best][3] > equipBonus(u, slot)) wear(u, slot, best);
  }
}
function gearPage() {
  const u = units[gearIndex] || units[0];
  const role = (v) =>
    hero(v) ? roleName(v) : unitName(v) + " · " + roleName(v);
  contents.innerHTML = `<div class="factory"><section><small>Party</small><div class="party">${units.map((member, j) => `<button class="${member === u ? "chosen" : ""}" data-unit="${j}">${picture("unit" + stage + member.kind)} ${role(member)}</button>`).join("")}</div></section>
 <section><small>Equipment</small><h2>${picture("unit" + stage + u.kind)} ${role(u)}</h2><p>${traits[u.trait]}</p><button id="best">Equip best</button> <button id="allGear">Equip all</button>
 <p>${attack(u).toFixed(1)} damage/s · ${equipBonus(u, "Armor") * 100}% protection · +${equipBonus(u, "Tool")} cargo</p>
 ${slots(u)
   .map(
     (
       slot,
     ) => `<div class="recipe"><strong>${slot} · ${u.gear?.[slot] ? items[u.gear[slot]][0] : "Empty"}</strong><p>${items[u.gear?.[slot]]?.[1] || "Craft equipment in the rune forge."}</p>
 ${u.gear?.[slot] ? `<button data-clear="${slot}">Unequip</button>` : ""}
 ${Object.entries(items)
   .map(([k, [name, effect, type]]) =>
     type === slot && stock(k)
       ? `<button data-fit="${k}">${name} · ${effect}</button>`
       : "",
   )
   .join("")}</div>`,
   )
   .join("")}
 <button id="findUnit">Select in field</button></section></div>`;
  $("#best").onclick = () => {
    fitBest(u);
    drawPage();
  };
  $("#allGear").onclick = () => {
    for (let member of [...units].sort((x, y) => +fighter(y) - +fighter(x)))
      fitBest(member);
    drawPage();
  };
  contents.querySelectorAll("[data-unit]").forEach(
    (b) =>
      (b.onclick = () => {
        gearIndex = +b.dataset.unit;
        drawPage();
      }),
  );
  contents.querySelectorAll("[data-clear]").forEach(
    (b) =>
      (b.onclick = () => {
        wear(u, b.dataset.clear, null);
        drawPage();
      }),
  );
  contents.querySelectorAll("[data-fit]").forEach(
    (b) =>
      (b.onclick = () => {
        wear(u, items[b.dataset.fit][2], b.dataset.fit);
        drawPage();
      }),
  );
  $("#findUnit").onclick = () => {
    select([u]);
    focusField(u);
  };
}

function world(transform = false) {
  clearField();
  for (const mesh of [
    terrain,
    treeModel,
    ...nodes.filter((n) => n.type === "food").map((n) => n.g),
    ...structures().map((n) => n.g),
  ]) {
    if (mesh?.isMesh) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }

  const previous = transform ? nodes : null;
  const oldBoss = boss;

  hover = null;
  for (let n of [...nodes, camp, lodge]) n.g?.removeFromParent();
  terrain?.removeFromParent();
  fire?.removeFromParent();
  boss?.g.removeFromParent();
  sites.forEach((s) => s.g.removeFromParent());
  nodes = [];

  flames = [];
  geo = geography(era(), run.port);
  let land = island(planet, era(), run.port, geo);
  air.reset(geo, locationData(), era());
  const shore = Array.from({ length: 128 }, (_, i) =>
    geo.coast((tau * i) / 128),
  );
  mapScale = 85 / Math.max(...shore);
  coastPath = new Path2D();
  shore.forEach((radius, i) => {
    const angle = (tau * i) / shore.length;
    coastPath.lineTo(
      90 + Math.cos(angle) * radius * mapScale,
      90 + Math.sin(angle) * radius * mapScale,
    );
  });
  coastPath.closePath();
  let template = group(scene);
  plant(template, "wood", 1, era());
  treeModel = bake(template);
  treeModel.removeFromParent();
  function node(x, z, type, s = 1) {
    if (type === "wood") return addTree(point(x, z), s, 1);
    let g = group(scene);
    plant(g, type, s, era());
    g = bake(g);
    g.position.set(x, 0, z);
    nodes.push({ g, p: point(x, z), type, s });
  }
  if (locationData().nodes) {
    for (const [x, z, type, s, growth, wood, left, empty] of locationData()
      .nodes) {
      node(x, z, type, s);
      Object.assign(nodes.at(-1), { left, empty });
      if (empty) nodes.at(-1).g.scale.setScalar(0.48);
      if (type === "wood") {
        const n = nodes.at(-1);
        n.wood = wood;
        n.growth = growth;
        n.g.scale.setScalar(
          s * (0.12 + 0.88 * growth) * (0.48 + (0.52 * wood) / 48),
        );
      }
    }
  } else if (transform) {
    for (const n of previous) {
      if (n.fall) continue;
      if (n.type === "wood") {
        addTree(n.p, n.s, n.growth);
        nodes.at(-1).wood = n.wood;
      } else node(n.p.x, n.p.z, n.type, n.s);
    }
  } else {
    for (let [x, z] of [
      [-7, -2],
      [-9, -4],
      [-6, -5],
      [7, 4],
      [9, 3],
      [-10, 5],
      [11, -4],
    ])
      node(x, z, "wood", 1.08 + rand() * 0.34);
    for (let [x, z] of [
      [6, -2],
      [8, -1],
      [6.7, -4],
      [-6, 4],
      [-8, 3],
    ])
      node(x, z, "food");
    for (let i = 0; i < 84; i++) {
      let a = i * 2.4,
        r = 12 + rand() * 10,
        x = r * Math.sin(a),
        z = r * Math.cos(a);
      if (dist(point(x, z), point(0, -16)) < 4) continue;
      if (reserved(point(x, z))) continue;
      node(x, z, i % 6 ? "wood" : "food", 0.8 + rand() * 0.66);
    }
  }
  for (let i = 0; i < 65; i++) {
    let a = rand() * tau,
      r = 14 + rand() * 10;
    if (reserved(point(r * Math.sin(a), r * Math.cos(a)))) continue;
    part(land, 0x879394, r * Math.sin(a), 0, r * Math.cos(a), 1, rand() * 2, 1);
  }
  camp.name = run.port ? "Expedition camp" : "Capital";
  if (run.port) {
    // The caravan operates from canvas shelters overseas. Permanent settlement
    // structures remain at the capital and share their production queues.
    const angle = run.port * 1.24;
    camp.p.set(Math.cos(angle) * 2.45, 0, Math.sin(angle) * 2.45);
    lodge.p.set(-camp.p.x, 0, -camp.p.z);
  } else {
    camp.p.set(-1.6, 0, -1.8);
    lodge.p.set(1.5, 0, -2.3);
  }
  for (const home of structures()) {
    let g = group(scene);
    if (home === lodge) g.scale.setScalar(0.74);
    if (run.port && home === camp) {
      part(g, 0x835831, 0, 0.44, 0, 1.3, 0.48, 1.3, 1);
      part(g, 0xffb73a, 0, 1.5, 0, 1.69, 1.48, 1.69, 2);
      part(g, 0x633720, 0, 2.8, 0, 0.075, 0.79, 0.075, 1);
      part(g, 0xf6533b, 0.46, 3.42, 0, 0.49, 0.2, 0.05, 3);
      part(g, 0x623123, 0, 0.68, 1.16, 0.45, 0.66, 0.17, 3);
    } else
      hut(
        g,
        home === camp
          ? 0
          : home === lodge
            ? 1
            : home.facility != null
              ? home.facility + 1
              : houses.indexOf(home.name) + 1,
        era(),
      );
    if (home === camp)
      for (let [i, k] of (run.trophies || []).entries()) {
        const angle = i * 2.4;
        part(
          g,
          items[k][4],
          Math.sin(angle) * 1.5,
          0.7,
          Math.cos(angle) * 1.5,
          0.16,
          0.42,
          0.16,
          4,
        );
      }
    if (home.facility != null) millSign(g, home.facility);
    if (home === camp && run.housing)
      for (let i = 0; i < run.housing; i++)
        part(
          g,
          0xffe593,
          Math.cos(i * 1.5) * 1.18,
          1.2,
          Math.sin(i * 1.5) * 1.18,
          0.2,
          0.26,
          0.2,
        );
    home.g = bake(g);
    home.g.position.copy(home.p);
  }
  for (let j = 0; j < 10; j++)
    part(
      land,
      0x766760,
      0.82 * Math.sin((j * tau) / 10),
      0.17,
      0.82 * Math.cos((j * tau) / 10) + 0.6,
      0.25,
      0.23,
      0.27,
    );
  terrain = bake(land);
  fire = group(scene, 0, 0, 0.6);
  for (let j = 0; j < 6; j++)
    flames.push(
      part(
        fire,
        j % 2 ? 0xff5b0a : 0xffcc23,
        0.29 * Math.sin(j),
        0.61,
        0.29 * Math.cos(j),
        0.32,
        0.63,
        0.32,
        4,
      ),
    );
  fire.add(new T.PointLight(0xff8400, 5, 3));
  let g = group(scene, 0, 0, -16);
  if (place()[5]) guardian(g, era(), run.port);
  const life = place()[5] ? (era() + 1) * (1800 + run.port * 510) : 0;
  boss = {
    g,
    p: g.position,
    hp: life,
    max: life,
    type: "boss",
  };
  if (transform) {
    boss.hp = life;
    boss.g.visible = boss.hp > 0;
    for (let u of units) {
      const t = u.task;
      if (t === oldBoss || t?.type === "job" || t?.type === "deposit")
        u.task = null;
      else if (t?.type)
        u.task = nodes.find((n) => dist(t.p, n.p) < 0.001) || null;
    }
  }
  boss.g.visible = !!life;
  placeField();
  rebuildPaths();
  battle.reset();

  center.set(0, 0, 0);
  camera();
}
const warning = ring(scene, 1, 0xff3214);
warning.visible = false;
const legacy = (a, i) => run.legacy?.[a] === i;
const chapter = () => chapters[era()];
const place = () => chapter().places[run.port];
const mission = () => place()[3];
const enemy = () => place()[5] || "Guardian";
const learned = (n) => run.learned.includes(n);
const requiredPorts = () => run.done.filter((i) => i < 5).length;
const complete = () => run.done.includes(run.port);
const specialty = (n) => n?.type === "deposit";
const bags = () => [food, wood, ...run.stores];
const labels = () => [...resources[era()].slice(0, 2), ...chapter().goods];
const amountText = (fee) =>
  fee
    .map((n, i) => (n ? n + " " + labels()[i] : ""))
    .filter(Boolean)
    .join(" · ");
function shortfall(fee) {
  const stock = bags();
  return fee
    .map((n, i) => (n > stock[i] ? n - stock[i] + " " + labels()[i] : ""))
    .filter(Boolean)
    .join(", ");
}
function pay(fee) {
  if (shortfall(fee)) return false;
  food -= fee[0];
  wood -= fee[1];
  run.stores = run.stores.map((n, i) => n - fee[i + 2]);
  return true;
}
function clearField() {
  warning.visible = false;
  for (const x of field) {
    x.g.removeFromParent();
    if (x.baked) {
      x.g.geometry.dispose();
      x.g.material.dispose();
    }
  }
  field = [];
  jobs = [];
  ship = null;
}
function locationData() {
  return (run.regions[run.port] ??= {
    progress: [0, 0, 0],
    paid: [false, false, false],
    home: [false, false, false],
  });
}
function reserved(p) {
  return (
    geo.keep.some((q) => dist(q, p) < 3.5) ||
    geo.walls.some((q) => dist(q, p) < 1.55) ||
    p.length() > geo.coast(Math.atan2(p.z, p.x)) - 0.8
  );
}
function placeField() {
  const data = locationData();
  function add(x, z, type, index, draw) {
    let g = group(scene);
    draw(g);
    g = bake(g);
    g.position.set(x, 0, z);
    const obj = { g, p: g.position, type, index, baked: true };
    field.push(obj);
    return obj;
  }

  for (let i = 0; i < (run.port ? 3 : 2); i++) {
    const { x, z } = geo.spots[i];
    add(x, z, "deposit", i, (g) => resourceModel(g, i, era()));
    const [left, empty] = data.deposits?.[i] || [];
    Object.assign(field.at(-1), { left, empty });
    if (empty) field.at(-1).g.scale.setScalar(0.48);
  }
  for (let i = 0; i < (run.port === 5 ? 0 : run.port ? 3 : 1); i++) {
    const { x, z } = geo.goals[i];
    const t = add(x, z, "job", i, (g) => landmark(g, mission(), i));
    t.fee = jobFee(era(), run.port, i);
    t.done = data.home[i];
    t.trigger = data.triggered?.[i];
    t.progress = data.progress[i];
    t.label = run.port
      ? stationNames[mission()] + " " + (i + 1)
      : chapter().craft;
    t.marker = ring(scene, 1.65, 0xffd37b);
    t.marker.position.set(x, 0.15, z);
    field.push({ g: t.marker });
    jobs.push(t);
    if (t.done) finishModel(t);
    else if (data.escorts?.[i]) spawnEscort(t, ...data.escorts[i]);
  }
  for (let i = 0; i < (run.port ? 4 : 3); i++) {
    const a = geo.seed * 0.32 + i * 1.57 + 0.56;
    let p = point(Math.sin(a) * 19, Math.cos(a) * 19);
    for (let j = 0; j < 30 && reserved(p); j++)
      p = point(
        Math.sin(a + j * 0.06) * (19 - (j % 5)),
        Math.cos(a + j * 0.06) * (19 - (j % 5)),
      );
    let n = add(p.x, p.z, "secret", i, (g) => {
      part(g, 0x745948, 0, 0.42, 0, 0.71, 0.44, 0.69, 3);
      part(
        g,
        [0xffc745, 0x95faff, 0x73f595, 0xff4881][i],
        0,
        1,
        0,
        0.51,
        0.74,
        0.51,
        4,
      );
    });
    n.g.visible = false;
  }
  if (run.done.includes(0) && !ship) {
    ship = add(0, 26.8, "ship", 0, (g) => vessel(g, era()));
  }
  if (complete()) {
    boss.hp = 0;
    boss.g.visible = false;
    return;
  }
  if (data.hp != null) boss.hp = data.hp;
  boss.g.visible = boss.hp > 0;
}
function finishModel(t) {
  t.marker.material.color.setHex(0x50ffb8);
  if (!t.index && !run.port && !ship) {
    let g = group(scene);
    vessel(g, era());
    g = bake(g);
    g.position.set(0, 0, 26.8);
    ship = { g, type: "ship", p: g.position, baked: true };
    field.push(ship);
  }
}
function finishJob(t) {
  if (t.done) return;
  t.done = true;
  if (mission() === "light") locationData().light = 80;
  sound("win");
  air.burst(t.p, 0xffdc68);
  locationData().home[t.index] = true;
  finishModel(t);
  if (mission() === "rescue" && units.length < population()) spawn(0);
  if (t.type === "job") say(t.label + " complete");
  for (const u of units) if (u.task === t) u.task = null;
  checkRegion();
}
function checkRegion() {
  if (complete() || !jobs.every((j) => j.done) || boss.hp > 0) return;
  if (
    run.port === 5 &&
    (!locationData().elite || locationData().found?.length !== 4)
  )
    return;
  run.done.push(run.port);
  menu();
  food += legacy(0, 1) ? 400 : 160;
  if (legacy(0, 1)) run.stores[0] += 10;
  wood += 160;
  (run.outposts ??= []).push(outpostId(run.port));
  say(
    place()[0] +
      " secured • Trade unlocked for " +
      tradeName(outpostId(run.port)),
  );
  run.cheer = 2;
  sound("win");
  saveGame();
}
function guardNear(t) {
  return units.some(
    (u) => !u.down && (u.kind === 1 || u.kind === 2) && dist(u.p, t.p) < 6,
  );
}
function atJob(u, t) {
  return !u.down && !u.load && u.task === t && dist(u.p, t.p) < 3.8;
}
function beginWork(t, group) {
  if (t.done) return say("Already complete");
  if (t.progress >= 1) return say("Bring the escort to camp");
  if (
    ["grid", "light"].includes(mission()) &&
    t.index &&
    !jobs[t.index - 1].done
  )
    return say("Complete " + jobs[t.index - 1].label + " first");
  const data = locationData();
  if (!data.paid[t.index]) {
    if (!pay(t.fee)) return say("Need " + shortfall(t.fee));
    data.paid[t.index] = true;
  }
  return true;
}
function spawnEscort(t, x, z) {
  t.traveler = group(scene, x, 0, z);
  character(t.traveler, stage, 0);
  t.traveler.scale.setScalar(0.77);
  field.push({ g: t.traveler });
}
function fieldTick(dt) {
  run.elapsed += dt;
  run.power = Math.max(0, run.power - dt);
  run.cooldown = Math.max(0, run.cooldown - dt);
  if (ship) ship.g.position.y = Math.sin(time * 1.6) * 0.13;
  const data = locationData();
  for (const t of jobs) {
    if (t.done) continue;
    if (t.progress >= 1) {
      if (mission() === "salvage") {
        if (t.carrier?.task?.cargoJob !== t) {
          t.progress = data.progress[t.index] = 0;
          t.carrier = null;
        } else if (t.carrier.p.length() < 3.1) {
          t.carrier.task = null;
          finishJob(t);
        }
        continue;
      }
      if (!t.traveler) {
        spawnEscort(t, t.p.x, t.p.z);
      }
      const pos = t.traveler.position;
      if (units.some((u) => !u.down && dist(u.p, pos) < 5)) {
        t.traveler.rotation.y = Math.atan2(-pos.x, -pos.z);
        pos.multiplyScalar(Math.max(0, 1 - (dt * 1.12) / pos.length()));
        t.traveler.position.y = Math.abs(Math.sin(time * 6)) * 0.12;
      }
      if (pos.length() < 2.5) {
        t.traveler.visible = false;
        finishJob(t);
      }
      continue;
    }
    if (
      mission() === "light" &&
      t.index &&
      jobs[t.index - 1].done &&
      !data.paid[t.index]
    ) {
      data.light = (data.light ?? 120) - dt;
      if (data.light <= 0) {
        let prev = jobs[t.index - 1];
        prev.done = data.home[t.index - 1] = false;
        prev.progress = data.progress[t.index - 1] = 0;
        prev.marker.material.color.setHex(0xffd37b);
        data.light = 120;
        say("Beacon faded • Relight " + prev.label);
      }
    }
    const crew = units.filter((u) => u.task === t && atJob(u, t)).length;
    if (!crew) continue;
    if (mission() === "defend" && !guardNear(t)) continue;
    if (
      mission() === "sync" &&
      !jobs.every(
        (j) => j.done || units.some((u) => u.task === j && atJob(u, j)),
      )
    )
      continue;
    const rate =
      (buff("ration") ? 2 : 1) *
      (learned(6) ? [1.35, 1.5, 1, 2, 1.7][era()] : 1) *
      (era() === 2 && run.power ? 2 : 1);
    const effort =
      {
        ship: 62,
        light: 28,
        hunt: 18,
        grid: 56,
        sync: 65,
        defend: 68,
        rescue: 18,
        salvage: 12,
      }[mission()] +
      era() * 2;
    if (!t.trigger && ["hunt", "defend", "rescue"].includes(mission())) {
      t.trigger = true;
      battle.wave(t, mission() === "defend" ? 3 : 1);
    }
    if (
      ["defend", "hunt"].includes(mission()) &&
      battle.active().some((m) => m.guard === t) &&
      t.progress > 0.75
    )
      continue;
    t.progress = data.progress[t.index] = Math.min(
      1,
      t.progress + (dt * Math.min(3, crew) * rate) / effort,
    );
    if (t.progress >= 1) {
      if (mission() === "salvage") {
        const carrier = units.find((u) => atJob(u, t));
        for (const u of units) if (u.task === t) u.task = null;
        carrier.task = { p: point(0, 1.9), cargoJob: t };
        t.carrier = carrier;
        say("Carrier heading home");
      } else if (mission() === "rescue") {
        for (const u of units) if (u.task === t) u.task = null;
        say("Escort the courier home • stay close");
      } else finishJob(t);
    }
  }
  if (
    mission() === "grid" &&
    Math.floor(time / 5) !== Math.floor((time - dt) / 5)
  ) {
    let n = jobs.filter((t) => t.done).length;
    wood += n * 5;
    run.stores[0] += n * 2;
  }
  if (learned(8) && era() === 1 && run.power)
    for (const u of units) if (!u.down) u.hp = Math.min(100, u.hp + dt * 4);
  battle.tick(dt);
  run.rush = Math.max(0, (run.rush || 0) - dt);
  separate();
  exploreTick(dt);
  if (!complete()) checkRegion();
}
function hurt(u, amount) {
  if (u.down || (era() === 1 && run.power)) return;
  if (
    units.some(
      (v) =>
        v !== u && !v.down && v.gear?.Armor === "ward" && dist(u.p, v.p) < 5,
    )
  )
    amount *= 0.85;
  u.blink = 0.25;
  amount *=
    (u.kind === 1 ? 0.65 : u.kind === 6 && era() === 3 ? 0.5 : 1) *
    (u.trait === 1 ? 0.88 : 1);
  battle.flash(u.p, "−" + Math.ceil(amount), 0xff4444);
  if (run.elapsed - (run.alert ?? -10) > 8) {
    say(unitName(u) + " under attack");
    run.alert = run.elapsed;
  }

  u.hp -=
    amount *
    (legacy(1, 0) ? 0.85 : 1) *
    (1 - equipBonus(u, "Armor")) *
    (learned(5) ? [0.5, u.kind === 1 ? 0.35 : 1, 0.7, 0.5, 0.4][era()] : 1);
  if (u.hp <= 0) {
    u.down = true;
    u.hp = 0;
    u.g.rotation.z = 1.5;
    u.task = null;
    u.rest = 24;
    u.queue = [];
    u.shift = null;
    u.p.copy(point(rand() * 5 - 2.5, 3));
    run.injuries = (run.injuries || 0) + 1;
  }
}
function ability() {
  if (!learned(8) || run.cooldown > 0) return;
  if (era() === 3) {
    if (!cost(0, 80)) return;
    run.stores = run.stores.map((v, i) => v + (i === 2 && !run.port ? 0 : 12));
  }
  if (planet) {
    units.forEach((u) => {
      u.hp = 100;
      u.down = false;
      u.g.rotation.z = 0;
    });
    run.rush = 12;
  }
  run.power = [25, 20, 30, 0, 0][era()];
  run.cooldown = legacy(3, 0) ? 45 : 90;
  say(powers[era()][0] + " activated");
}
function progressionHint() {
  const ports = requiredPorts();
  if (run.researchWork != null && (ports === 5 || !assigned(1).length))
    return [projectStatus(), showHall];
  if (ports >= 3 && !learned(7))
    return ["Research " + skills(era())[7].name, () => openPanel("Skills")];
  if (ports >= 3 && paths() < Math.min(ports - 2, 2))
    return [
      "Master skill paths · " + paths() + "/2",
      () => openPanel("Skills"),
    ];
  if (ports >= 4 && run.researchWork == null) {
    const missing = projectSteps().find((step) => !step.met);
    if (missing)
      return [missing.label, missing.open || (() => openPanel("Skills"))];
    if (!learned(9))
      return ["Research " + chapter().final, () => openPanel("Skills")];
  }
  if (ports < 5)
    return ["Chart a new voyage • Globe", () => openPanel("Globe")];
}
function objective() {
  if (won) return "Two worlds united";
  if (battle.active().some((m) => m.raid && m.p.length() < 8))
    return "Defend camp • Raiders nearby";
  if (run.port === 5 && !complete())
    return (
      "Explore • " +
      (locationData().found?.length || 0) +
      "/4 discoveries" +
      (locationData().elite ? "" : " • Find the sovereign")
    );
  if (pending()) return "Finish " + pending().name;
  if (tech <= era())
    return (
      "Build " +
      houses[era()] +
      " • " +
      Math.min(houseCost(), wood) +
      "/" +
      houseCost() +
      " " +
      labels()[1]
    );
  if (era() && run.legacy?.[era() - 1] == null)
    return "Skills • Choose a permanent legacy";
  if (!run.port && !complete() && !learned(6))
    return "Research " + skills(era())[6].name;
  if (!hasMill(1) && run.done.includes(0))
    return "Build a Research hall";
  const task = jobs.find((t) => !t.done);
  if (task) {
    if (task.progress >= 1)
      return task.carrier ? "Returning cargo" : "Escort courier to camp";
    if (locationData().paid[task.index]) {
      if (mission() === "sync") return "Staff all three pylons together";
      if (mission() === "defend" && !guardNear(task))
        return "Move a guard near " + task.label;
      return task.label + " • " + Math.floor(task.progress * 100) + "%";
    }
    return (
      task.label +
      " • " +
      (shortfall(task.fee) ? "Need " + shortfall(task.fee) : "Send workers")
    );
  }
  if (boss.hp) return "Defeat " + enemy();
  const next = progressionHint();
  if (next) return next[0];
  return planet ? "Unite the colonies" : "Advance at camp";
}
const atlas = $("#atlas"),
  contents = $("#atlasBody");
let page = "Journal",
  traveling = false,
  lastSave = 0;
let started = false;
function encodeTask(t) {
  if (!t) return null;
  return {
    type: t.type,
    x: t.p.x,
    z: t.p.z,
    index: t.index,
    job: t.escort?.index,
    cargo: t.cargoJob?.index,
    attackMove: t.attackMove,
    route: t.route?.map((p) => [p.x, p.z]),
  };
}
function decodeTask(t, u) {
  if (!t) return null;
  const p = point(t.x, t.z);
  if (t.type === "foe") return battle.active().find((m) => dist(p, m.p) < 0.2);
  if (t.type === "boss") return boss;
  if (t.type === "site") return pending();
  if (t.type === "job") return jobs[t.index];
  if (t.type === "deposit")
    return field.find((n) => specialty(n) && n.index === t.index);
  if (t.type) return nodes.find((n) => n.type === t.type && dist(n.p, p) < 0.1);
  if (t.cargo != null) {
    const j = jobs[t.cargo];
    j.carrier = u;
    return { p, cargoJob: j };
  }
  if (t.job != null) {
    const j = jobs[t.job];
    return { p: j.traveler?.position || p, escort: j };
  }
  return {
    p,
    route: t.route?.map((q) => point(...q)),
    index: t.index,
    attackMove: t.attackMove,
  };
}

function timeLabel(seconds) {
  return Math.floor(seconds / 60) + "m " + Math.floor(seconds % 60) + "s";
}
function pack() {
  const data = locationData();
  data.deposits = field.filter(specialty).map((n) => [n.left, n.empty]);
  data.triggered = jobs.map((t) => !!t.trigger);
  data.escorts = jobs.map((t) =>
    t.traveler ? [t.traveler.position.x, t.traveler.position.z] : null,
  );
  battle.pack();
  data.hp = boss.hp;
  data.nodes = nodes
    .filter((n) => !n.fall)
    .map((n) => [n.p.x, n.p.z, n.type, n.s, n.growth, n.wood, n.left, n.empty]);
}
function saveGame() {
  if (!ready || !started || transition.active) return;
  pack();
  const save = {
    run,
    food,
    wood,
    seeds,
    tech,
    training,
    baskets,
    won,
    sites: sites.map((t) => [t.p.x, t.p.z, t.name, t.progress, t.facility]),
    units: units.map((u) => [
      u.kind,
      u.p.x,
      u.p.z,
      u.hp,
      u.down,
      u.load,
      u.amount,
      u.mine,
      u.gear,
      u.shift,
      {
        born: u.born,
        xp: u.xp,
        trait: u.trait,
        special: u.special,
        stance: u.stance,
        offset: u.offset ? [u.offset.x, u.offset.z] : null,
        task: encodeTask(u.task),
        queue: u.queue.map(encodeTask),
      },
    ]),
  };
  try {
    localStorage.setItem(saveKey, JSON.stringify(save));
    lastSave = run.elapsed;
  } catch {
    say("Storage unavailable • keep this tab open");
  }
}
function loadGame() {
  let s;
  try {
    s = readSave(localStorage.getItem(saveKey));
  } catch {
    return;
  }
  if (!s) return;
  run = s.run;
  run.production ??= makeProduction();
  stage = Math.min(3, run.age);
  planet = +(run.age === 4);
  ({ food, wood, seeds, tech, training, baskets, won } = s);
  units.forEach((u) => u.g.removeFromParent());
  units = [];
  const unfinished = s.sites.find((v) => v[3] < 1);
  sites = s.sites
    .filter((v) => v[3] === 1)
    .map(([x, z, name, progress, facility]) => ({
      p: point(x, z),
      name,
      progress,
      facility,
      g: group(scene),
    }));
  world(false);
  for (const [
    kind,
    x,
    z,
    hp,
    down,
    load,
    amount,
    mine,
    gear,
    shift,
  ] of s.units) {
    const u = spawn(kind, x, z);
    u.hp = hp;
    u.down = down;
    u.mine = mine;
    u.gear = gear;
    u.shift = shift;
    showGear(u);
    if (down) u.g.rotation.z = 1.5;
    if (shift != null && dist(u.p, millSite(shift).p) > 3)
      u.task = { p: millSite(shift).p.clone().add(point(0, 1.72)) };
    if (load) {
      u.load = load;
      u.amount = amount;
      u.cargo = part(u.g, 0xf6c05a, 0, 1, -0.55, 0.35);
    }
  }
  sel = units.filter((u) => u.shift == null);
  if (unfinished) {
    build(point(unfinished[0], unfinished[1]), true, unfinished[4]);
    pending().progress = unfinished[3];
    workOn(pending(), 0);
  }
  lastSave = run.elapsed;
  for (let [i, u] of units.entries()) {
    const info = s.units[i][10];
    if (!info) continue;
    u.born = info.born;
    u.trait = info.trait;
    u.xp = info.xp;
    u.special = info.special;
    u.stance = info.stance;
    u.offset = point(...(info.offset || [0, 1.5]));
    u.task = decodeTask(info.task, u) || u.task;
    u.queue = (info.queue || []).map((t) => decodeTask(t, u)).filter(Boolean);
  }
  say("Campaign restored");
}
function travel(port) {
  pack();
  run.port = port;
  world(false);
  units.forEach((u, i) => {
    u.task = null;
    u.queue = [];
    u.p.copy(formation(i).add(point(0, 3.7)));
    if (u.shift != null)
      u.p
        .copy(millSite(u.shift).p)
        .add(point(assigned(u.shift).indexOf(u) - 1, 1.72));
  });
  select(units.filter((u) => u.shift == null));
  resetView();
  saveGame();
  say(place()[0] + " • " + stationNames[mission()] + " expedition");
}
function focusField(obj) {
  if (!obj) return;
  atlas.close();
  center.copy(obj.p);
  camera();
}
// Start during the fourth landing's aftermath so the last voyage and
// research can run in parallel. Only the five main ports count.
const projectCost = () => 90 + 30 * era();
const hallRank = () => prod().mills[1].rank || 0;
const paths = () => masteries(run.learned);
const destination = () =>
  planet ? "United colonies" : stage === 3 ? "Lyra" : ages[stage + 1];
function projectStatus() {
  const percent = Math.floor((100 * run.researchWork) / projectCost());
  const count = assigned(1).length;
  const seconds = Math.ceil(
    (projectCost() - run.researchWork) /
      productionRate(prod().mills[1], count || 1),
  );
  return (
    chapter().final +
    " · " +
    percent +
    "%" +
    (count ? " · " + seconds + "s" : " · Assign a worker")
  );
}
function showHall() {
  selectedMill = 1;
  openPanel("Industry");
}
function projectSteps(minPorts = 4) {
  return [
    { label: houses[era()], met: tech > era() },
    era()
      ? { label: "Legacy", met: run.legacy?.[era() - 1] != null }
      : {
          label: baskets
            ? "Baskets"
            : training
              ? "Training"
              : "Baskets or Training",
          met: baskets || training,
        },
    {
      label: "Hall rank " + hallRank() + "/" + (era() + 1),
      met: hasMill(1) && hallRank() > era(),
      open: showHall,
    },
    { label: Math.min(2, paths()) + "/2 paths", met: paths() >= 2 },
    { label: requiredPorts() + "/5 ports", met: requiredPorts() >= minPorts },
  ];
}
function canStudy(node) {
  if (node.i === 9)
    return run.researchWork == null && projectSteps().every((step) => step.met);
  return node.needs.every(learned);
}
function canAdvance() {
  return learned(9) && projectSteps(5).every((step) => step.met);
}
function research(i) {
  const node = skills(era())[i];
  if (
    learned(i) ||
    !canStudy(node) ||
    stock("insight") < insightCost(i) ||
    !pay(node.fee)
  )
    return;
  addStock("insight", -insightCost(i));
  if (i === 9) {
    run.researchWork = 0;
    if (!assigned(1).length) assignShift(1);
    atlas.close();
    say(chapter().final + " • Staff the Research hall to speed up research");
    if (!assigned(1).length) showHall();
  } else run.learned.push(i);
  saveGame();
  menu();
  if (atlas.open) drawPage();
}
function openPanel(tab) {
  if (transition.active || traveling) return;
  if (tab === "Gear" && !hasMill(2)) return say("Build the Rune forge first");
  if (!tech && tab !== "Journal" && tab !== "Globe" && tab !== "Log")
    return say("Build your Workshop first");
  if (tab === "Gear") gearIndex = Math.max(0, units.indexOf(sel[0]));
  if (
    tab === "Industry" &&
    selectedMill > 0 &&
    facilities[selectedMill][1] > era()
  )
    selectedMill = 0;
  hideTip();
  cancelMode();
  pointer = hover = drag = orbit = null;
  keysReset();
  page = tab;
  atlas.scrollTop = 0;
  if (!atlas.open) atlas.showModal();
  drawPage();
}
function keysReset() {
  for (const k in keys) keys[k] = 0;
}
function feeText(fee) {
  return fee
    .map((amount, i) =>
      amount
        ? `<span class="${bags()[i] < amount ? "short" : ""}">${amount} ${labels()[i]}</span>`
        : "",
    )
    .join(" ");
}
function drawPage() {
  const a = era(),
    c = chapter(),
    state = locationData();
  for (const b of atlas.querySelectorAll("[data-page]"))
    b.classList.toggle("chosen", b.dataset.page === page);
  $("#atlasTitle").textContent = c.name + "   ·   " + requiredPorts() + " / 5";
  $("#wallet").innerHTML = labels()
    .map((n, i) => `<b>${n} &nbsp;${bags()[i]}</b>`)
    .join("");
  if (tech > 0)
    $("#wallet").innerHTML += "<b>Insight " + stock("insight") + "</b>";
  if (page === "Log") {
    contents.innerHTML = "<h2>Field log</h2>";
    for (let [t, msg] of [...(run.messages || [])].reverse()) {
      const p = document.createElement("p");
      p.textContent = timeLabel(t) + " · " + msg;
      contents.append(p);
    }
    return;
  }
  if (page === "Industry") return factoryPage();
  if (page === "Gear") return gearPage();
  if (page === "Globe") {
    contents.innerHTML = `<div class="worldGrid"><div class="sphere"><canvas id="sphere"></canvas><p>Drag to rotate · Select a numbered port</p></div><section><small>${planet ? "LYRA" : "EARTH"} &nbsp; / &nbsp; ${chapter().craft}</small><h2>Chart a voyage</h2>${c.places.map((r, i) => `<button class="port" data-id="${i}">${i + 1} &nbsp; ${r[0]} <em>${i === run.port ? "Here" : run.done.includes(i) ? "Secured" : stationNames[r[3]]}</em></button>`).join("")}<div id="portInfo"></div></section></div>`;
    const globeView = globe($("#sphere"), a, run.port, run.done, choose);
    function choose(i) {
      if (traveling) return;
      const dest = c.places[i];
      globeView.focus(i);
      contents
        .querySelectorAll(".port")
        .forEach((b) => b.classList.toggle("chosen", +b.dataset.id === i));
      const lock = travelLock(i);
      const rough = (i + era() + Math.floor(run.elapsed / 90)) % 3 === 0;
      const fee = 20 + era() * 10;
      let route = "coast";
      $("#portInfo").innerHTML =
        `<p>${stationNames[dest[3]]}${dest[5] ? " · " + dest[5] : ""}</p>${!lock && i !== run.port ? `<p>${rough ? "Storm front" : "Clear skies"} · ${run.done.includes(i) ? "Trade post" : tradeName(outpostId(i)) + " contract"}</p><select id="route"><option value="coast">Coastal passage · free</option><option value="open" ${food < fee ? "disabled" : ""}>Open sea · ${fee} ${labels()[0]} · ${rough ? "storm salvage +35 material" : "drift cache +12 local goods"}</option></select>` : ""}<button id="go" ${lock ? "disabled" : ""}>${lock || (i === run.port ? "Return to field" : "Sail to " + dest[0])}</button>`;
      $("#go").onclick = () => {
        if (i === run.port) return atlas.close();
        if (travelLock(i)) return;
        route = $("#route")?.value;
        if (route === "open" && !cost(fee, 0)) return;
        traveling = true;
        $("#go").disabled = true;
        $("#go").textContent = "Under way…";
        globeView.voyage(i, () => {
          traveling = false;
          atlas.close();
          if (route === "open") {
            if (rough) wood += 35;
            else run.stores[i % 2] += 12;
          }
          travel(i);
        });
      };
    }
    contents
      .querySelectorAll(".port")
      .forEach((b) => (b.onclick = () => choose(+b.dataset.id)));
    choose(run.port);
  } else if (page === "Skills") {
    const list = skills(a);
    function skill(i) {
      let n = list[i],
        known = learned(i),
        ready = canStudy(n);
      if (i !== 9 && i % 3 === 2 && !run.done.includes(0)) return "";
      if (i === 9 && run.researchWork != null)
        return `<button class="research known" id="staffProject"><strong>${projectStatus()}</strong><progress value="${run.researchWork}" max="${projectCost()}"></progress>Manage Research hall · ${assigned(1).length}/3 workers</button>`;
      let req =
        i === 9
          ? projectSteps()
              .filter((step) => !step.met)
              .map((step) => step.label)
              .join(" · ")
          : n.needs.map((j) => list[j].name).join(" + ");
      return `<button class="research ${known ? "known" : ready ? "ready" : ""}" data-node="${i}" ${known || !ready || stock("insight") < insightCost(i) || shortfall(n.fee) ? "disabled" : ""}><strong>${i === 9 && ready && !known ? "Begin " : ""}${n.name}</strong><span>${n.effect}</span><div>${known ? "Researched" : !ready ? "Requires " + req : feeText(n.fee) + (insightCost(i) ? ` <span class="${stock("insight") < insightCost(i) ? "short" : ""}">${insightCost(i)} Insight</span>` : "")}</div></button>`;
    }
    let heritage = "",
      inherited = "";
    for (let j = 0; j < a; j++) {
      const pair = legacies[j];
      if (run.legacy?.[j] != null) {
        const [name, desc] = pair[run.legacy[j]];
        inherited += `<p><strong>${name}</strong> · ${desc}</p>`;
        continue;
      }
      heritage += `<div class="legacy"><small>${chapters[j].name} · Choose a permanent legacy</small><div>${pair.map(([name, desc], k) => `<button data-age="${j}" data-choice="${k}"><strong>${name}</strong> · ${desc}</button>`).join("")}</div></div>`;
    }
    const steps = projectSteps(5);
    const portrait = stage < 3 ? "unit" + (stage + 1) + "0" : "compass";
    let next;
    if (!run.done.includes(0))
      next =
        "Learn " +
        list[6].name +
        " to build the " +
        c.craft +
        ". Launch it to reveal the third skill in each path.";
    else if (requiredPorts() < 4)
      next =
        "Learn " +
        list[7].name +
        " and finish one path to reach port 4. Finish a second path for port 5.";
    else if (learned(9))
      next =
        requiredPorts() < 5
          ? "Secure the last port."
          : planet
            ? "Two worlds united"
            : "Select camp to advance.";
    else if (run.researchWork != null)
      next =
        "Research in progress";
    else {
      const seconds = Math.ceil(
        projectCost() / productionRate(prod().mills[1], 1),
      );
      next =
        "Research takes " + seconds + "s with one worker.";
    }
    contents.innerHTML = `<section class="evolution">
      <div class="projectTitle">${picture(portrait)}<div><small>${planet ? "Final chapter" : "Next age"}</small><h2>${destination()}</h2></div>
      <button id="hallShortcut">Research hall</button></div>
      <div class="milestones">${steps.map(({ label, met }) => `<b class="${met ? "met" : ""}">${label}</b>`).join("")}</div>
      <p>${next}</p>
      ${requiredPorts() >= 4 ? skill(9) : ""}
    </section>${heritage}${inherited ? "<details><summary>Inherited legacies</summary>" + inherited + "</details>" : ""}
    <div class="paths">${["Industry", "Survival", "Navigation"].map((name, i) => `<section><h3>${name}${learned(i * 3 + 2) ? " · Mastered" : ""}</h3>${[0, 1, 2].map((j) => skill(i * 3 + j)).join("")}</section>`).join("")}</div>`;
    $("#hallShortcut").onclick = showHall;
    if ($("#staffProject")) $("#staffProject").onclick = showHall;
    contents.querySelectorAll("[data-choice]").forEach(
      (b) =>
        (b.onclick = () => {
          const age = +b.dataset.age,
            choice = +b.dataset.choice;
          run.legacy ??= {};
          if (run.legacy[age] != null) return;
          run.legacy[age] = choice;
          menu();
          if (age === 1 && choice === 1) addStock("insight", 6);
          saveGame();
          drawPage();
        }),
    );
    contents
      .querySelectorAll("[data-node]")
      .forEach((b) => (b.onclick = () => research(+b.dataset.node)));
  } else {
    const count = run.log.length * 5 + requiredPorts();
    contents.innerHTML = `<div class="journal"><section><small>CHAPTER ${a + 1} / 5 · ${timeLabel(run.elapsed)} PLAYED</small>
 <h2>${won ? "Two worlds united" : place()[0]}</h2><p>${won ? "Earth and Lyra are united." : instructions[mission()]}</p><h3>Field orders</h3>
 ${jobs.map((t, i) => `<button class="task" data-job="${i}">${t.label} · ${t.done ? "Complete" : t.progress >= 1 ? "Escort" : Math.floor(t.progress * 100) + "%"}<div>${state.paid[i] ? "Supplied" : feeText(t.fee)}</div></button>`).join("")}
 ${place()[5] ? `<button id="hunt" class="task">${enemy()} · ${boss.hp ? Math.ceil(boss.hp) + " HP" : "Defeated"}<div>Finish field orders first</div></button>` : ""}</section>
 <section><small>${count} / 25 PORTS SECURED</small><h2>Expedition log</h2>
 ${chapters.map((v, i) => `<p class="${a === i ? "here" : ""}">${i + 1}. ${v.name} · ${i < a ? "Complete" : a === i ? requiredPorts() + "/5" : "Locked"}</p>`).join("")}
 <h3>Supplies</h3>
 ${chapter()
   .goods.map(
     (n, i) =>
       `<button class="locate" data-mine="${i}" style="color:${colors[i]}">${n} · ${run.stores[i]} ${!run.port && i === 2 ? "(overseas)" : ""}</button>`,
   )
   .join("")}
 ${run.outposts?.length ? "<h3>Trade posts</h3>" : ""}
 ${(run.outposts || []).map((id) => `<button class="task" data-trade="${id}" ${(run.trades?.[id] || 0) > run.elapsed || stock(contract(id).cost) < contract(id).fee ? "disabled" : ""}>${tradeName(id)} · ${contractText(id)} ${(run.trades?.[id] || 0) > run.elapsed ? Math.ceil(run.trades[id] - run.elapsed) + "s" : ""}</button>`).join("")}
 <h3>Discoveries · ${state.found?.length || 0} / ${run.port ? 4 : 3}</h3>${state.found?.includes(1) ? `<p>${lore[era()]}</p>` : ""}
 <h3>Trophies</h3><p>${(run.trophies || []).map((k) => items[k][0]).join(" · ") || "None yet"}</p>
 <button id="restart">New campaign</button></section></div>`;
    contents.querySelectorAll("[data-job]").forEach(
      (b) =>
        (b.onclick = () => {
          const j = jobs[+b.dataset.job];
          focusField(j.traveler ? { p: j.traveler.position } : j);
        }),
    );
    contents.querySelectorAll("[data-mine]").forEach(
      (b) =>
        (b.onclick = () => {
          let n = field.find(
            (n) => specialty(n) && n.index === +b.dataset.mine,
          );
          if (n) focusField(n);
          else openPanel("Globe");
        }),
    );
    if ($("#hunt")) $("#hunt").onclick = () => focusField(boss);
    contents.querySelectorAll("[data-trade]").forEach(
      (b) =>
        (b.onclick = () => {
          let id = +b.dataset.trade,
            { cost, fee, good, n } = contract(id);
          if (stock(cost) < fee) return;
          addStock(cost, -fee);
          addStock(good, n);
          run.trades ??= {};
          run.trades[id] = run.elapsed + 60;
          sound("win");
          drawPage();
        }),
    );
    $("#restart").onclick = () => {
      if (confirm("Erase this saved campaign and start again?")) {
        ready = false;
        localStorage.removeItem(saveKey);
        location.reload();
      }
    };
  }
}
function travelLock(i) {
  if (i === run.port) return "";
  if (!complete() && battle.active().some((m) => m.raid && !m.elite))
    return "Repel the raid before leaving";
  if (pending()) return "Finish construction first";
  if (!run.done.includes(0)) return "Build the " + chapter().craft + " first";
  if ((i === 3 || i === 4) && !run.done.includes(i)) {
    if (!learned(7)) return "Research " + skills(era())[7].name;
    if (paths() < i - 2)
      return i === 3 ? "Master one skill path" : "Master two skill paths";
  }
  return "";
}

let relicIndex = 0;
for (let [a, c] of chapters.entries())
  for (let [j, p] of c.places.entries())
    if (p[5]) {
      const rating = 0.45 + a * 0.32 + j * 0.04;
      items["relic" + a + j] = [
        dropNames[relicIndex++],
        "+" + Math.round(rating * 100) + "% attack • " + p[5],
        "Weapon",
        rating,
        0xffad32,
      ];
    }
let geo,
  mapScale,
  coastPath,
  walk,
  speed = 1;
const air = atmosphere();
const bake = (group) => air.shade(mergeModel(group));
function insightCost(i) {
  return insightFee(i) + (insightFee(i) ? era() : 0);
}
function housingPrice() {
  return 160 + (run.housing || 0) * 90 + era() * 40;
}
function speedOf(u) {
  const a = era();
  return (
    (3.1 + stage * 0.42) *
    (buff("stew") ? 1.3 : 1) *
    (legacy(1, 2) ? 1.18 : 1) *
    (u.trait === 0 ? 1.12 : 1) *
    (weather() && a === 1 && !learned(1) ? 0.7 : 1) *
    (learned(1) ? [1.28, 1.15, u.load ? 2 : 1, 1.45, u.load ? 2 : 1][a] : 1)
  );
}
const income = [];
function recordIncome(i, n) {
  income.push([run.elapsed, i, n]);
}
function rate(i) {
  return income.reduce(
    (sum, [t, k, n]) => sum + (k === i && run.elapsed - t < 60 ? n : 0),
    0,
  );
}
function bar(h, label, red = false) {
  return (
    label +
    '<div class="life"><div style="width:' +
    Math.max(0, h * 100) +
    "%;background:" +
    (red ? "#ff634b" : "#77ed9e") +
    '"></div></div>'
  );
}
function visible(p) {
  return locationData().seen?.some(
    ([x, z, r]) => Math.hypot(p.x - x, p.z - z) < r,
  );
}
function exploreTick(dt) {
  const data = locationData();
  run.cheer = Math.max(0, (run.cheer || 0) - dt);
  run.morph = Math.max(0, (run.morph || 0) - dt);
  while (income.length && run.elapsed - income[0][0] > 60) income.shift();
  if (
    era() === 3 &&
    learned(3) &&
    Math.floor(run.elapsed / 5) !== Math.floor((run.elapsed - dt) / 5)
  )
    food += 3;
  if ((data.scan = (data.scan || 0) - dt) > 0) return;
  data.scan = 0.38;
  for (let u of units)
    if (!u.down) air.reveal(data, u.p, u.kind === 6 && era() === 0 ? 10 : 6.8);
  data.found ??= [];
  for (let n of field.filter((n) => n.type === "secret")) {
    n.g.visible = visible(n.p) && !data.found.includes(n.index);
    if (!n.g.visible || !units.some((u) => !u.down && dist(u.p, n.p) < 3))
      continue;
    data.found.push(n.index);
    n.g.visible = false;
    if (n.index === 0) {
      wood += 150;
      run.stores[0] += 20;
      say("Supply cache • +150 material and 20 " + labels()[2]);
    }
    if (n.index === 1) {
      addStock("insight", 2);
      say("Ruins • +2 insight • " + lore[era()]);
    }
    if (n.index === 2) {
      if (run.port) run.stores[2] += 20;
      else food += 60;
      say("Friendly camp • Supplies shared");
    }
    if (n.index === 3) {
      battle.spawn(n.p, true, true);
      say("Hidden sovereign awakened");
    }
    sound("win");
    air.burst(n.p, 0xffcf57);
  }
}
const lore = [
  "The first voyagers mapped the tides on shells.",
  "The herds remember the rivers under the ice.",
  "The old grid follows a buried river.",
  "The aurora carries fragments of a song.",
  "The song is a map of living worlds.",
];
function drawField(dt) {
  air.draw(
    time,
    paused ? 0 : dt,
    sun,
    weather(),
    settings.quality,
    !settings.still,
  );
  if (battle.shake && !settings.still)
    cam.position.x += Math.sin(time * 94) * battle.shake;
  const watch = [...units, ...field.filter(specialty)].map((u) =>
    project(u.p, 1),
  );
  for (let n of nodes)
    if (n.type === "wood" && !n.fall) {
      const p = project(n.p, 2),
        px = innerWidth / (cam.right * 2);
      n.g.scale.y =
        n.g.scale.x *
        (watch.some(
          (q) =>
            Math.abs(q.x - p.x) < 1.12 * px && Math.abs(q.y - p.y) < 1.42 * px,
        )
          ? 0.37
          : 1);
      n.g.rotation.x = settings.still ? 0 : 0.022 * Math.sin(time + n.p.x);
    }
  for (let s of structures())
    if (s.progress == null || s.progress === 1)
      s.g.scale.y =
        run.morph > 0 && !settings.still ? 1 - (0.76 * run.morph) / 2.5 : 1;
  for (let m of battle.active()) m.g.visible = visible(m.p);
  for (let s of sites)
    if (s.facility != null && s.progress === 1) {
      if (!s.lights || s.lights.parent !== s.g) {
        const g = (s.lights = group(s.g));
        for (let j of [-1, 1])
          part(g, 0xffcf54, j * 0.95, 0.84, 0.98, 0.2, 0.27, 0.14, 3);
        for (let i = 0; i < 3; i++)
          part(
            g,
            i % 2 ? 0xc99152 : 0x764828,
            1.35,
            0.24 + i * 0.47,
            1,
            0.37,
            0.23,
            0.35,
            3,
          );
      }
      const mill = prod().mills[s.facility];
      const active = millActive(s.facility);
      s.lights.visible = active || mill.made > 0;
      s.lights.children.forEach(
        (m, i) => (m.visible = i < 2 ? active : i - 2 < (mill.made || 0)),
      );
    }
  if (
    !paused &&
    !settings.still &&
    Math.floor(time * 2) !== Math.floor((time - dt * speed) * 2)
  ) {
    for (let s of sites) {
      if (s.progress < 1) air.burst(s.p, 0xffb14b, 2);
      if (s.facility != null && millActive(s.facility))
        air.burst(s.p.clone().add(point(1.1, 0)).setY(2), 0xffcf80, 3);
    }
    if (ship) air.burst(ship.p.clone().add(point(-2, 0)).setY(-1), 0x96eeff, 3);
  }
}

const population = () =>
  12 + era() * 3 + (run.housing || 0) * 4 + (legacy(0, 2) ? 4 : 0);
const basketPrice = () => 150 + era() * 60;
const trainingPrice = () => 180 + era() * 60;
const armPrice = 40;
const millRankPrice = () => 300 + era() * 120;
const houseCost = () => 250 + era() * 150;
const evolveCost = () => [500 + era() * 250, 600 + era() * 300];
const weather = () =>
  !!run.port && Math.floor(run.elapsed / 42 + run.port) % 4 === 2;
const unitName = (u) =>
  hero(u)
    ? heroes[u.born ?? stage][u.kind - 2]
    : names[units.indexOf(u) % names.length] +
      (units.indexOf(u) >= names.length ? " II" : "");
const roleName = (u) =>
  hero(u)
    ? unitName(u) + " · Lv " + level(u)
    : roles(era(), heroes[era()])[u.kind];
const attack = (u) =>
  damage(u.kind) *
  (1 + equipBonus(u, "Weapon")) *
  (u.trait === 2 ? 1.12 : 1) *
  (hero(u) ? 1 + 0.12 * (level(u) - 1) : 1) *
  (run.rush > 0 ? 1.6 : 1);
function rebuildPaths() {
  walk = navigatorFor(geo, [
    [camp.p, 1.52],
    [lodge.p, 1.15],
    [point(0, 0.55), 0.78],
    ...sites.map((x) => [x.p, 1.6]),
    ...nodes
      .filter((n) => n.type === "wood" && !n.fall)
      .map((n) => [n.p, 0.67]),
    ...(boss.hp ? [[boss.p, 1.8]] : []),
  ]);
}
const battle = encounter({
  get age() {
    return era();
  },
  get run() {
    return run;
  },
  get factor() {
    return (run.difficulty ?? 1) * (run.challenge ? 1.35 : 1);
  },
  get units() {
    return units;
  },
  get jobs() {
    return jobs;
  },
  get deposits() {
    return field.filter(specialty);
  },
  get data() {
    return locationData();
  },
  get secured() {
    return complete();
  },
  get boss() {
    return boss;
  },
  get enemy() {
    return enemy();
  },
  get weather() {
    return weather();
  },
  point,
  ring,
  say,
  hit: hurt,
  sound,
  add: addStock,
  move: (...args) => walk(...args),
  damage: attack,
  fail(reason) {
    if (!run.defeat) {
      run.defeat = reason;
      resultScreen(false);
    }
  },
  drop() {
    const k = "relic" + era() + run.port;
    addStock(k, 1);
    (run.trophies ??= []).push(k);
    food += 65;
    say(enemy() + " defeated • " + items[k][0] + " earned");
    checkRegion();
  },
});
function separate() {
  for (let i = 0; i < units.length; i++)
    for (let j = 0; j < i; j++) {
      const u = units[i],
        v = units[j],
        gap = dist(u.p, v.p);
      if (gap >= 0.98) continue;
      const delta =
        gap < 0.001
          ? point(Math.cos(i), Math.sin(i))
          : u.p.clone().sub(v.p).normalize();
      u.p.addScaledVector(delta, (0.98 - gap) * 0.28);
      v.p.addScaledVector(delta, -(0.98 - gap) * 0.28);
    }
}
function formation(i) {
  const a = i * 2.4,
    r = Math.sqrt(i) * 0.86;
  return point(Math.cos(a) * r, Math.sin(a) * r);
}
function heroAction(u) {
  if (u.special > 0 || u.down) return say("Hero recovering");
  if (u.kind === 2) run.rush = 8 + level(u);
  else
    for (let v of units)
      if (!v.down) v.hp = Math.min(100, v.hp + 35 + 5 * level(u));
  u.special = 45;
  air.burst(u.p, 0x75ffbc, 16);
  sound("win");
  say(unitName(u) + (u.kind === 2 ? " • Battle cry" : " • Healing song"));
}
world();
sel = [
  spawn(0, -2.6, 1.3),
  spawn(0, -1, 2.8),
  spawn(0, 1.2, 2.7),
  spawn(0, 2.7, 0.9),
];
function say(msg) {
  run.messages ??= [];
  if (run.messages.at(-1)?.[1] !== msg) run.messages.push([run.elapsed, msg]);
  if (run.messages.length > 45) run.messages.shift();
  $("output").textContent = msg;
  notice = performance.now() + 2800;
}
function order(t, group = sel, next = false) {
  if (!next) sound("order");
  if (!next) for (let u of group) u.queue = [];

  if (t.type === "secret") return order({ p: t.p }, group);
  if (t.type === "ship") return openPanel("Globe");
  if (t === boss && !jobs.every((j) => j.done))
    return say("Finish the field orders first • Journal");
  if (t.type === "job") {
    if (t.carrier && !t.done) return say("Carrier already returning to camp");
    if (t.traveler && !t.done) {
      if (!group.length) return say("Select escorts first");
      group.forEach((u, i) => {
        if (!u.down) {
          u.shift = null;
          u.task = { p: t.traveler.position, escort: t, index: i };
        }
      });
      return;
    }
    if (group.length && group.every((u) => !canGather(u)))
      return order({ p: t.p }, group);
    if (tech <= era()) return say("Build " + houses[era()] + " first");
    if (!run.port && !learned(6))
      return say("Research " + skills(era())[6].name + " first");
    group = group.filter((u) => !u.kind && !u.down);
    if (mission() === "sync") {
      group = group.filter((u) => u.task?.type !== "job" || u.task === t);
      if (group.length > 3)
        group = group.slice(
          0,
          Math.max(
            1,
            Math.floor(
              group.length /
                jobs.filter((j) => !j.done && !units.some((u) => u.task === j))
                  .length,
            ),
          ),
        );
    }
    if (!group.length) return say("Select workers first");
    if (!beginWork(t, group)) return;
  }
  if (t.type === "site") group = group.filter((u) => !u.kind && !u.down);
  else if (t.type && t !== boss && t.type !== "foe")
    group = group.filter(canGather);
  if (t.empty > 0) say("Restoring • " + Math.ceil(t.empty) + "s until harvest");
  if (t.type === "wood" && (t.growth < 1 || t.fall))
    return say("Wait for growth to finish");
  if (!group.length) {
    say("Select a worker to gather or a unit to command");
    return;
  }
  if (specialty(t)) {
    group = [...group].sort(
      (a, b) =>
        Number(!!a.task || a.shift != null) -
        Number(!!b.task || b.shift != null),
    );
    let assigned = units.filter(
      (u) => u.task === t && !group.includes(u),
    ).length;
    group = group.filter((u) => !u.down).slice(0, Math.max(0, 3 - assigned));
    if (!group.length) return say("Deposit fully staffed");
    say(group.length + " assigned to " + chapter().goods[t.index]);
  }
  group.forEach((u, i) => {
    u.shift = null;
    if (u.down) return;
    let angle = (i * tau) / group.length,
      r = group.length === 1 ? 0 : Math.sqrt(group.length) * 0.56;
    u.offset = point(Math.sin(angle), Math.cos(angle)).multiplyScalar(
      Math.max(
        t === boss || t.type === "foe"
          ? range(u, era()) - 0.2
          : t.type === "site"
            ? 2.02
            : 1.55,
        t === boss || t.type === "foe" ? 0 : Math.min(2.8, group.length * 0.19),
      ),
    );
    u.task = t.type
      ? t
      : {
          attackMove: t.attackMove,
          p: t.p.clone().add(formation(i)).clampLength(0, 23),
        };
    u.wait = 0;
  });
  cancelMode();
}
function step(u, dt) {
  if (
    u.shift != null &&
    !u.task &&
    !u.down &&
    dist(u.p, millSite(u.shift).p) > 2.7
  )
    assignReturn(u);
  let t = u.task;
  if (t?.escort?.done) t = u.task = null;
  // A queued command takes over once the current foraging trip is complete.
  if (u.queue.length && u.load && t?.type && canGather(u)) t = u.task = null;
  if (u.down) {
    u.hp += dt * (learned(4) ? [6.5, 4, 10, 4, 4][era()] : 4);
    if (u.hp >= 100) {
      u.down = false;
      u.hp = 100;
      u.g.rotation.z = 0;
    }
    return;
  }
  if (legacy(2, 2) || (learned(4) && [1, 4].includes(era())))
    u.hp = Math.min(100, u.hp + dt * (era() === 4 ? 3 : 2));
  if (buff("roast")) u.hp = Math.min(100, u.hp + dt * 6);
  if (u.p.length() < 5) u.hp = Math.min(100, u.hp + dt * (learned(4) ? 12 : 6));
  if (t?.type === "site" && t.progress >= 1) t = u.task = null;
  if (t?.fall) {
    const next = u.queue.length
      ? null
      : nodes
          .filter((n) => n.type === "wood" && n.growth === 1 && !n.fall)
          .sort((a, b) => dist(a.p, u.p) - dist(b.p, u.p))[0];
    u.task = t = next || null;
    u.wait = 0;
  }

  if ((t === boss || t?.type === "foe") && !t.hp) t = u.task = null;
  if (!t && u.queue?.length && !u.load) {
    const target = u.queue.shift();
    if (!target.fall && target.progress !== 1) order(target, [u], true);
    t = u.task;
  }
  if (fighter(u) && ((!t && u.stance === "hunt") || t?.attackMove)) {
    const foe = battle.active().find((m) => dist(m.p, u.p) < 8);
    if (foe) {
      if (t) u.queue.unshift(t);
      order(foe, [u], true);
      t = u.task;
    }
  }
  let target = u.load ? new V() : t?.type ? t.p.clone().add(u.offset) : t?.p;
  if (!u.load && (t === boss || t?.type === "foe")) {
    target = t.p.clone().add(
      u.p
        .clone()
        .sub(t.p)
        .normalize()
        .multiplyScalar(range(u, era()) - 0.18),
    );
    if (dist(u.p, t.p) <= range(u, era()) + 0.35) target = u.p;
  }
  let walking = false,
    working = false;
  if (target) {
    if (t?.type && !u.load && dist(target, u.p) < 0.7)
      u.g.rotation.y = Math.atan2(-u.offset.x, -u.offset.z);
    let d = dist(u.p, target),
      stop = u.load ? 2.45 : t?.escort ? 1.4 : t?.type ? 0.67 : 0.34;
    if (d > stop) {
      walking = true;
      let dir = target.clone().sub(u.p).normalize();
      u.g.rotation.y = Math.atan2(dir.x, dir.z);
      walk(u, target, Math.min(d - stop + 0.06, dt * speedOf(u)));
    } else if (u.load) {
      if (era() === 0 && run.power) u.amount *= 2;
      recordIncome(
        u.load === "deposit" ? 2 + u.mine : u.load === "food" ? 0 : 1,
        u.amount,
      );
      if (u.load === "deposit") {
        run.stores[u.mine] += u.amount;
        if (era() === 1 && learned(3)) food += 8;
        if (era() === 3 && learned(2)) wood += 6;
        if (era() === 4 && learned(7) && u.mine === 2) addStock("insight", 1);
      } else if (u.load === "wood") wood += u.amount;
      else food += u.amount;
      let tag = document.createElement("span"),
        pos = project(u.p, 2);
      tag.className = "gain";
      tag.style.setProperty("--pickup-x", innerWidth * 0.5 - pos.x + "px");
      tag.style.setProperty("--pickup-y", 52 - pos.y + "px");
      tag.style.left = pos.x + "px";
      tag.style.top = pos.y + "px";
      tag.innerHTML =
        "+" +
        u.amount +
        (u.load === "deposit"
          ? " " + chapter().goods[u.mine]
          : picture(u.load, u.load));
      $("#gains").append(tag);
      setTimeout(() => tag.remove(), 1000);
      u.load = null;
      u.cargo.removeFromParent();
    } else if (t === boss || t.type === "foe") {
      working = true;
    } else if (t.type === "job") {
      working = true;
    } else if (t.type === "site") {
      working = true;
      workOn(t, dt);
    } else if (t.type) {
      working = true;
      u.wait += dt;
      if (t.empty > 0) {
        u.wait = 0;
        // Move on to the nearest ready node of the same kind instead of idling.
        const next = (specialty(t) ? field : nodes)
          .filter(
            (n) =>
              n !== t &&
              n.type === t.type &&
              (!specialty(t) || n.index === t.index) &&
              !(n.empty > 0) &&
              !n.fall &&
              !(n.growth < 1),
          )
          .sort((a, b) => dist(a.p, u.p) - dist(b.p, u.p))[0];
        if (next) u.task = next;
        return;
      }
      if (
        u.wait >
        (specialty(t) ? 5 : 1.55) /
          (u.trait === 3 ? 1.2 : 1) /
          (u.gear?.Tool === "swift" ? 2 : 1) /
          (era() === 3 && learned(0) && specialty(t) ? 2 : 1)
      ) {
        u.wait = 0;
        u.load = t.type;
        u.amount = harvest(u.kind);
        if (specialty(t)) {
          u.mine = t.index;
          u.amount =
            4 +
            (t.index === 2 && legacy(2, 1) ? 2 : 0) +
            (legacy(3, 2) ? 3 : 0) +
            equipBonus(u, "Tool") +
            (buff("tea") ? 3 : 0) +
            (u.kind === 3 ? 2 : 0) +
            (learned(2) ? [2, 0, 4, 0, 0][era()] : 0) +
            (learned(0) && era() === 4 ? 3 : 0) +
            (learned(7) && t.index === 2 ? [2, 4, 3, 5, 0][era()] : 0);
          if (
            (learned(2) && [1, 4].includes(era())) ||
            (era() === 1 && learned(0) && !t.index)
          )
            u.amount *= 2;
        } else if (t.type === "food" && learned(3))
          u.amount = Math.ceil(u.amount * [1.5, 1, 2, 1, 1][era()]);
        else if (t.type === "wood" && learned(0))
          u.amount = Math.ceil(u.amount * [1.5, 1, 2, 1, 1][era()]);
        if (specialty(t) || t.type === "food") {
          t.left ??= specialty(t) ? 120 : 160;
          u.amount = Math.min(t.left, u.amount);
          t.left -= u.amount;
          if (!t.left) {
            t.empty = specialty(t) ? 30 : 120;
            t.g.scale.setScalar(0.48);
          }
        }
        air.burst(t.p, specialty(t) ? 0x78eee5 : 0xffcc68);
        sound("gather");
        if (t.type === "wood") {
          u.amount = Math.min(u.amount, t.wood);
          t.wood -= u.amount;
          if (!t.wood) {
            t.fall = 0.001;
            seeds += legacy(0, 0) ? 2 : 1;
            if (legacy(0, 0)) wood += 12;
            if (hover === t) hover = null;
            say(
              resources[era()][1] +
                " depleted • " +
                (legacy(0, 0) ? "+2 " : "+1 ") +
                (era() < 2 ? "seed" : "survey token"),
            );
          }
        }
        u.cargo = part(
          u.g,
          specialty(t)
            ? parseInt(colors[t.index].slice(1), 16)
            : t.type === "food"
              ? 0xff4115
              : 0x99512c,
          0,
          1,
          -0.55,
          0.34,
          0.42,
          0.34,
        );
      }
    } else if (t.cargoJob) {
      working = false;
    } else if (t.escort) {
      working = false;
    } else if (t.route) {
      t.index = (t.index + 1) % t.route.length;
      t.p = t.route[t.index];
    } else u.task = null;
  }
  if (u.shift != null && !walking && millActive(u.shift)) {
    const mill = millSite(u.shift);
    u.g.rotation.y = Math.atan2(mill.p.x - u.p.x, mill.p.z - u.p.z);
    working = true;
  }
  if (u.blink > 0) u.body.rotation.z = Math.sin(u.blink * 12) * 0.3;
  else u.body.rotation.z = 0;
  if (u.strike > 0.44) working = true;
  u.body.position.y =
    0.07 +
    (run.cheer > 0 ? Math.abs(Math.sin(time * 6)) * 0.45 : 0) +
    (walking ? 0.22 : 0.045) *
      Math.abs(Math.sin(time * (walking ? 11 : 3) + u.g.id));
  u.body.rotation.x = working
    ? 0.32 + 0.38 * Math.sin(time * 10)
    : walking
      ? 0.16
      : 0;
  u.arms.forEach((arm, i) => {
    arm.rotation.x = u.load
      ? -1.28
      : u.strike > 0.44
        ? -2.4 * Math.sin((u.strike - 0.44) * 6)
        : t?.type === "site" && working
          ? -1.6 + Math.sin(time * 14) * 1.28
          : working
            ? -1.3 + 0.73 * Math.sin(time * 10 + i * 0.4)
            : walking
              ? -0.55 * Math.sin(time * 14 + i * Math.PI)
              : 0;
  });
  u.legs.forEach(
    (l, i) =>
      (l.rotation.x = walking ? Math.sin(time * 14 + i * Math.PI) * 0.8 : 0),
  );
}
function cost(f, w) {
  if (food < f || wood < w) {
    say(
      "Need " +
        f +
        " " +
        resources[era()][0] +
        " and " +
        w +
        " " +
        resources[era()][1],
    );
    return false;
  }
  food -= f;
  wood -= w;
  return true;
}
function hire(k) {
  if (k >= 2 && tech <= era())
    return say("Build the " + houses[stage + planet] + " first");
  if ([2, 3].includes(k) && units.some((u) => u.kind === k && u.born === era()))
    return say("Already recruited");
  if (units.length >= population()) return say("Expand housing at camp");
  if (cost(prices[k], 0)) {
    const origin = building || camp;
    let u = spawn(k, origin.p.x, origin.p.z + 1.6);
    order(
      { p: origin.rally || origin.p.clone().add(point(rand() * 3 - 1.5, 4)) },
      [u],
    );
    say(roles(era(), heroes[era()])[k] + " recruited");
    menu();
  }
}
function addTree(p, s, growth) {
  const g = treeModel.clone();
  g.position.copy(p);
  g.scale.setScalar(s * (0.12 + 0.88 * growth));
  scene.add(g);
  nodes.push({ g, p, s, growth, type: "wood", wood: 48, fall: 0 });
}
function replant(p) {
  if (!seeds) return say("Deplete a deposit first");
  if (
    p.length() < 4.7 ||
    p.length() > 22 ||
    [...nodes, ...sites].some((n) => dist(p, n.p) < (n.name ? 2.8 : 1.8))
  )
    return say("Choose clear grass outside camp");
  seeds--;
  addTree(p, 1.15, 0);
  rebuildPaths();
  cancelMode();
  say(
    (era() < 2 ? "Seed planted" : "Survey started") + " • Ready in 50 seconds",
  );
}
function forest(dt) {
  for (let n of [...nodes, ...field])
    if (n.empty > 0) {
      n.empty = Math.max(
        0,
        n.empty - dt * (era() === 4 && learned(3) && n.type === "food" ? 2 : 1),
      );
      if (!n.empty) {
        n.left = null;
        n.g.scale.setScalar(1);
      }
    }
  for (let i = nodes.length - 1; i >= 0; i--) {
    const n = nodes[i];
    if (n.type !== "wood") continue;
    n.growth = Math.min(1, n.growth + dt / 50);
    const size = n.s * (0.12 + 0.88 * n.growth) * (0.48 + (0.52 * n.wood) / 48);
    n.g.scale.setScalar(T.MathUtils.damp(n.g.scale.x, size, 6, dt));
    if (n.fall) {
      n.fall += dt;
      n.g.rotation.z = Math.min(1, n.fall * n.fall) * 1.55;
      n.g.position.y = -Math.max(0, n.fall - 1) * 2;
      if (n.fall > 1.6) {
        n.g.removeFromParent();
        nodes.splice(i, 1);
      }
    }
  }
}
const pending = () => sites.find((s) => s.progress < 1);
function clearPlot(p) {
  return (
    p.length() >= 4.7 &&
    p.length() <= 11 &&
    ![...nodes, ...sites, ...field.filter(specialty)].some(
      (n) => dist(n.p, p) < 2.65,
    )
  );
}
function build(p, restoring = false, facility = blueprint) {
  if (!restoring) {
    if (pending() || (facility == null ? tech > era() : hasMill(facility)))
      return;
    if (!sel.some((u) => !u.kind && !u.down))
      return say("Select an available worker");
    buildMenu = false;

    if (!clearPlot(p)) return say("Choose open ground 5–11 steps from camp");
    if (!cost(0, facility == null ? houseCost() : facilities[facility][2]))
      return;
  }
  let g = group(scene, p.x, 0, p.z);
  let model = group(g),
    scaffold = group(g);
  hut(model, facility == null ? era() + 1 : facility + 1, era());
  if (facility != null) millSign(model, facility);
  for (let j = 0; j < 8; j++) {
    let pole = group(scaffold);
    pole.rotation.y = (j * tau) / 8;
    part(pole, 0x87512c, 0, 0.87, 1.68, 0.073, 0.87, 0.073, 1);
    for (let y of [0.32, 1.45])
      part(pole, 0xd59e51, 0, y, 1.54, 0.68, 0.065, 0.075, 3);
  }
  let site = {
    g,
    p,
    model,
    scaffold,
    type: "site",
    facility,
    name: facility == null ? houses[era()] : millName(facility),
    progress: 0,
  };
  site.pieces = [];
  model.traverse((m) => {
    if (!m.isMesh) return;
    const y = m.position.y;
    const start =
      y < 1.26
        ? 0
        : y < 1.55
          ? 0.27
          : y < 2.32
            ? 0.38
            : y < 2.68
              ? 0.55
              : y < 2.99
                ? 0.68
                : 0.84;
    site.pieces.push({ m, y, height: m.scale.y, start });
  });
  sites.push(site);
  rebuildPaths();
  model.visible = false;
  if (!restoring) order(site);
  menu();
  say("Workers assigned • Right-click the site to add builders");
}
function workOn(site, dt) {
  site.progress = Math.min(
    1,
    site.progress +
      (dt * (learned(6) ? [1.35, 1.5, 1, 2, 1.7][era()] : 1)) / 12,
  );
  site.model.visible = true;
  for (const { m, y, height, start } of site.pieces) {
    const f = T.MathUtils.smoothstep(
      site.progress,
      start,
      start + (start === 0 ? 0.38 : 0.155),
    );
    m.visible = f > 0;
    m.scale.y = height * f;
    m.position.y = y - height * (1 - f);
  }
  site.scaffold.scale.y = 0.65 + 0.65 * site.progress;
  if (site.progress < 1) return;
  site.scaffold.removeFromParent();
  air.burst(site.p, 0xffb95c);
  sound("build");
  site.pieces = null;
  site.type = null;
  if (site.facility == null) tech++;
  else {
    selectedMill = site.facility;
  }
  for (let u of units) if (u.task === site) u.task = null;
  menu();
  say(
    site.name +
      (site.facility == null
        ? " complete • Select it to recruit"
        : " complete • Select to manage production"),
  );
  saveGame();
}
function advance() {
  if (planet || won || transition.active) return;
  if (pending()) return say("Complete construction before evolving");
  if (!canAdvance()) return openPanel("Skills");
  if (!cost(...evolveCost())) return;
  hideTip();
  pointer = hover = drag = orbit = null;
  Object.keys(keys).forEach((k) => (keys[k] = 0));
  transition.start(
    renderer,
    stage,
    resources[era() + 1],
    stage === 3 ? "Lyra" : ages[stage + 1],
    changeAge,
  );
}
function changeAge() {
  inv().insight = legacy(1, 1) ? 6 : 0;
  run.log.push({ time: run.elapsed, skills: run.learned });
  run.age++;
  run.morph = 2.5;
  units.forEach((u) => {
    u.queue = [];
    u.task = null;
  });
  run.port = 0;
  run.done = [];
  run.learned = [];
  run.researchWork = null;
  run.regions = {};
  run.stores = [0, 0, 0];
  run.cooldown = run.power = 0;
  for (const u of units)
    if (u.load === "deposit") {
      u.load = null;
      u.cargo.removeFromParent();
    }

  if (stage === 3) {
    planet = 1;
    building = camp;
    camp.rally = lodge.rally = null;
    sites.forEach((s) => s.g.removeFromParent());
    sites = sites.filter((s) => s.facility != null);
    world();
    units.forEach((u, i) => {
      dress(u);
      u.task = null;
      u.p.copy(point(Math.sin(i) * 3, Math.cos(i) * 3));
    });
    say("Lyra • Establish a new colony");
  } else {
    stage++;
    world(true);
    units.forEach((u) => {
      dress(u);
    });
    say("Welcome to the age of " + ages[stage]);
  }
  for (const u of units)
    if (u.shift != null) {
      u.task = null;
      u.p
        .copy(millSite(u.shift).p)
        .add(point(assigned(u.shift).indexOf(u) - 1, 1.72));
    }
  resetView();
  menu();
  hud();
}
function cancelMode() {
  blueprint = null;
  mode = "";
  notice = 0;
  cursor.visible = false;
  $("footer .active")?.classList.remove("active");
}
// Workers open a list of structures from Build; it closes on any new selection.
let buildMenu = false;
const facilityRoles = [
  "Meals and buffs",
  "Insight for skills",
  "Weapons and armor",
  "Alloys and silk",
  "Rare cultures",
];
function openBuildList() {
  buildMenu = true;
  menu();
}
function select(next, site = null) {
  sound("select");
  cancelMode();
  buildMenu = false;
  building = site;
  sel = next;
  menu();
}
function explore() {
  sel.forEach((u, i) => {
    if (u.down) return;
    u.shift = null;
    const start = Math.atan2(u.p.x, u.p.z) + i * 0.35;
    const route = Array.from({ length: 10 }, (_, j) => {
      const angle = start + (j * tau) / 10;
      return point(Math.sin(angle), Math.cos(angle)).multiplyScalar(
        18 + (i % 4),
      );
    });
    u.queue = [];
    u.task = { route, index: 0, p: route[0] };
  });
  say("Scouting the coastline • Stop to end patrol");
}
function convert(from, to) {
  const candidates = sel.filter((u) => u.kind === from && !u.down);
  if (!candidates.length) return say("Resting units must recover first");
  if (to === 1 && !cost(armPrice * candidates.length, 0)) return;
  for (let u of candidates) {
    if (to && u.gear?.Tool) wear(u, "Tool", null);
    u.kind = to;
    u.shift = null;
    u.task = null;
    dress(u);
  }
  menu();
}
function describe(icon, title, label, fallback, paid, locked) {
  const k = roles(era(), heroes[era()]).indexOf(title);
  const priceFor = {
    Worker: [prices[0]],
    Guard: [prices[1]],
    Training: [0,  trainingPrice()],
    Baskets: [0,  basketPrice()],
    [houses[era()]]: [0, houseCost()],
    ...Object.fromEntries(facilities.map((f) => [f[0], [0, f[2]]])),
    Arm: [sel.filter((u) => !u.kind && !u.down).length * armPrice],
    Plant: [0, 0, 1],
    Prospect: [0, 0, 1],
    Evolve: evolveCost(),
    Launch: evolveCost(),
  };
  const [f = 0, w = 0, s = 0] = k > 1 ? [prices[k]] : priceFor[title] || [];
  let category = paid ? "Tribe upgrade" : "Command",
    stats = [],
    text = fallback,
    status = "";
  if (k >= 0) {
    category = [
      "Recruit • Worker",
      "Recruit • Guard",
      "Hero • Champion",
      "Hero • Forager",
      "Ranged",
      "Support",
      "Age specialist",
    ][k];
    text = [
      "Collect supplies, construct buildings and plant seeds. Arm a worker to turn them into a guard.",
      "Protect builders and battle guardians. Disarm to return to gathering.",
      "Your strongest fighter. Send this champion to lead the hunt. Gains levels and stays through evolution.",
      `Carries ${harvest(3)} per trip, ${harvest(3) - harvest(0)} more than a worker. Can also fight. Gains levels and stays through evolution.`,
      "Attacks at range. Hold ground to cover the crew.",
      "Heals allies within six steps.",
      talents[era()],
    ][k];
    stats = [
      ["Health", 100],
      ["Damage/s", damage(k)],
    ];
    if (k === 0 || k === 3) stats.push(["Per trip", harvest(k)]);
    if (units.length >= population()) status = "Tribe full";
  } else {
    text =
      {
        Baskets:
          "All gatherers carry 4 more supplies per trip. Lasts through evolution.",
        Training:
          "Increases damage for every tribe member by 25%, including future recruits.",
        Build: "Choose a structure to place.",
        Plant: `Use a seed to grow a new deposit outside camp. Yields 48 ${resources[era()][1]} after 50 seconds.`,
        Gather: `Choose ${fallback}. Gatherers deliver supplies to camp and repeat automatically.`,
        Arm: "Train selected workers as guards. Disarm for free.",
        Assist:
          "Send selected workers to the construction site. Progress pauses when all workers leave.",
        Explore: "Patrol the coast until given another order.",
        Rally:
          "Choose where new recruits assemble. You can also right-click the ground with this building selected.",
        Evolve: `Enter the age of ${ages[stage + 1]}. Buildings transform and stockpiles convert one-for-one. Heroes keep their levels.`,
        Launch:
          "Found a new colony on Lyra. Your tribe, stockpiles and upgrades travel with you. Production buildings travel with your colony.",
      }[title] || fallback;
    if (title === "Progress") {
      category = "Age advancement";
      stats = [
        ["Mastered paths", paths() + "/2"],
        ["Main ports", requiredPorts() + "/5"],
      ];
      text = run.researchWork != null ? projectStatus() : fallback;
    }
    if (title === "Evolve" || title === "Launch") {
      category = "Age advancement";
      if (!canAdvance()) status = "See Skills";
    }
  }
  if (!status)
    status =
      f > food
        ? "Need " + (f - food) + " " + resources[era()][0]
        : w > wood
          ? "Need " + (w - wood) + " " + resources[era()][1]
          : s > seeds
            ? "Need a seed"
            : "";
  const footer = paid
    ? `<span>${locked || !/\d/.test(label) ? label : "Cost &nbsp; " + label}</span><strong class="${status && !locked ? "missing" : ""}">${locked ? "Complete" : status || "Available"}</strong>`
    : label.length === 1
      ? "Hotkey &nbsp; " + label
      : "";
  return { title, category, icon: picture(icon), text, stats, footer };
}

function menu() {
  hideTip();
  $("#era").innerHTML =
    "<i>" +
    picture("unit" + stage + "0") +
    "</i><small>" +
    (planet ? "LYRA" : "EARTH") +
    "  •  AGE 0" +
    (era() + 1) +
    "</small>" +
    (planet ? "Lyra Kin" : ages[stage]);
  const actions = $("#actions"),
    shop = $("#shop");
  shop.replaceChildren();
  shop.dataset.empty =
    building?.type === "site"
      ? "Construction in progress"
      : sel.length
        ? "Select a worker or building for purchases"
        : "Select a building to recruit or upgrade";
  actions.replaceChildren();
  const unit = (k) => "unit" + stage + k;
  const price = (n, type = "food") => n + " " + picture(type, type);
  function purchase(icon, name, label, tip, fn) {
    action(icon, name, label, tip, fn, shop);
  }
  function action(icon, name, label, tip, fn, panel = actions) {
    const b = document.createElement("button");
    b.innerHTML =
      "<i>" + picture(icon) + "</i>" + name + "<small>" + label + "</small>";
    bindTip(b, () => describe(icon, name, label, tip, panel === shop, !fn));
    b.dataset.command = name;
    b.setAttribute("aria-label", name);
    b.dataset.hotkey = binding(name)?.toUpperCase() || "";
    b.disabled = !fn;
    b.onclick = () => {
      if (paused) return;
      cancelMode();
      fn();
      if (mode) b.classList.add("active");
    };
    panel.append(b);
  }
  function target(name, msg) {
    return () => {
      mode = name;
      say(msg);
    };
  }
  function recruit(k) {
    const taken =
      [2, 3].includes(k) && units.some((u) => u.kind === k && u.born === era());
    purchase(
      unit(k),
      roles(era(), heroes[era()])[k],
      taken ? "Joined" : price(prices[k]),
      [
        "Train a worker",
        "Train a guard",
        "Recruit a champion",
        "Recruit a master gatherer",
        "Ranged attacker",
        "Heal nearby allies",
        talents[era()],
      ][k],
      taken ? null : () => hire(k),
    );
  }
  if (building?.type === "site") {
    action(
      "unit" + stage + "0",
      "Assign",
      "Worker",
      "Send a nearby worker",
      () => {
        let worker = units
          .filter((u) => !u.kind && !u.down && u.task !== building)
          .sort((a, b) => dist(a.p, building.p) - dist(b.p, building.p))[0];
        if (worker) order(building, [worker]);
        else say("No other worker available");
      },
    );
    return;
  }
  if (building?.facility != null) {
    const i = building.facility;
    purchase(facilities[i][4], "Production", "Recipes", millStatus(i), () => {
      selectedMill = i;
      openPanel("Industry");
    });
    if (i === 1)
      purchase("compass", "Skills", "Research", "Research tree", () =>
        openPanel("Skills"),
      );
    if (i === 2)
      purchase("training", "Gear", "Equip", "Equip your tribe", () =>
        openPanel("Gear"),
      );
    action(unit(0), "Staff", "Assign", "Send one available worker", () => {
      assignShift(i);
      say(assigned(i).length + " assigned");
    });
    action("stop", "Release", "All", "End shifts", () => {
      for (const u of assigned(i)) u.shift = null;
    });
    return;
  }
  if (building) {
    if (building === camp) {
      recruit(0);
      if (tech)
        action(
          "house1",
          "Housing",
          "+4 beds",
          "Expand camp for " +
            housingPrice() +
            " " +
            labels()[1] +
            " • Up to four expansions",
          () => {
            if ((run.housing || 0) >= 4) return say("All housing built");
            if (cost(0, housingPrice())) {
              run.housing = (run.housing || 0) + 1;
              menu();
              say("Housing expanded • " + population() + " beds");
            }
          },
        );
      purchase(
        "gather",
        "Baskets",
        baskets ? "Learned" : price( basketPrice(), "wood"),
        "Carry 4 more per trip",
        baskets
          ? null
          : () => {
              if (cost(0,  basketPrice())) {
                baskets = true;
                menu();
                say("All gatherers carry 4 more per trip");
              }
            },
      );
    } else if (building === lodge) {
      recruit(1);
      if (tech > era()) {
        action(
          "unit" + stage + "1",
          "Ranger",
          price(prices[4]),
          "Ranged attacker",
          () => hire(4),
        );
        action(
          "unit" + stage + "3",
          "Mender",
          price(prices[5]),
          "Heal nearby units",
          () => hire(5),
        );
        action(
          "unit" + stage + "2",
          roles(era(), heroes[era()])[6],
          price(prices[6]),
          talents[era()],
          () => hire(6),
        );
      }
      purchase(
        "training",
        "Training",
        training ? "Learned" : price( trainingPrice(), "wood"),
        "Increase attack by 25%",
        training
          ? null
          : () => {
              if (cost(0,  trainingPrice())) {
                training = true;
                menu();
                say("Tribe attack increased by 25%");
              }
            },
      );
    } else if (building.name === houses[era()] && tech > era()) {
      recruit(2);
      recruit(3);
      purchase("compass", "Skills", "Research", "Research tree", () =>
        openPanel("Skills"),
      );
    } else {
      recruit(0);
      recruit(1);
    }
    if (building === camp) {
      action("compass", "Voyage", "Globe", "Chart a voyage", () =>
        openPanel("Globe"),
      );
      action("flag", "Journal", "Orders", "Field orders and log", () =>
        openPanel("Journal"),
      );
    }
    action(
      "flag",
      "Rally",
      "Set point",
      "Set destination for new units",
      target("Rally", "Choose a rally point on land"),
    );
    if (
      !won &&
      tech > era() &&
      (building === camp || building.name === houses[era()])
    ) {
      const icon = stage === 3 ? "compass" : "unit" + (stage + 1) + "0";
      if (!planet && canAdvance()) {
        purchase(
          icon,
          stage === 3 ? "Launch" : "Evolve",
          price(evolveCost()[0]) + " " + price(evolveCost()[1], "wood"),
          "Advance your tribe",
          advance,
        );
      } else {
        action(
          icon,
          "Progress",
          "Skills",
          "View requirements for " + destination(),
          () => openPanel("Skills"),
        );
      }
    }
    return;
  }
  if (!sel.length) {
    action("house3", "Camp", "C", "Select tribe camp", () => select([], camp));
    action(unit(0), "Workers", "Select", "Select all workers", () =>
      select(units.filter((u) => !u.kind)),
    );
    action(unit(1), "Tribe", "Q", "Select all units", () => select([...units]));
    return;
  }
  if (buildMenu && sel.some((u) => !u.kind && !u.down)) {
    const houseBuilt = tech > era();
    const blocked = () =>
      pending()
        ? "Finish " + pending().name + " first"
        : !houseBuilt
          ? "Build the " + houses[era()] + " first"
          : "";
    const plan = (i) => () => {
      if (i != null && blocked()) return say(blocked());
      if (pending()) return say(blocked());
      mode = "Build";
      blueprint = i;
      say(
        "Place the " +
          (i == null ? houses[era()] : millName(i)) +
          " on open grass near camp",
      );
    };
    purchase(
      "house" + (stage + planet),
      houses[era()],
      houseBuilt ? "Built" : price(houseCost(), "wood"),
      "Heroes and research",
      houseBuilt ? null : plan(null),
    );
    facilities.forEach(([name, age, price_, , icon], i) => {
      if (age > era()) return;
      const done = hasMill(i) || !!millSite(i);
      purchase(
        icon,
        name,
        done ? "Built" : price(price_, "wood"),
        facilityRoles[i],
        done ? null : plan(i),
      );
    });
    action("stop", "Back", "Esc", "Return to orders", () => {
      buildMenu = false;
      menu();
    });
    return;
  }
  if (sel.some(hero)) {
    const h = sel.find(hero);
    purchase(
      unit(h.kind),
      h.kind === 2 ? "Battle cry" : "Heal",
      unitName(h),
      "Level " +
        level(h) +
        (h.special > 0 ? " • " + Math.ceil(h.special) + "s" : " • Ready"),
      () => heroAction(h),
    );
  }
  if (sel.some(fighter)) {
    action(
      "training",
      "Advance",
      "Attack move",
      "Move and engage enemies along the way",
      target("Advance", "Choose destination"),
    );
    action(
      "flag",
      "Stance",
      sel.find(fighter).stance,
      "Guard, pursue or hold fire",
      () => {
        let next = { guard: "hunt", hunt: "passive", passive: "guard" }[
          sel.find(fighter).stance
        ];
        sel.forEach((u) => (u.stance = next));
        menu();
      },
    );
  }
  const workers = sel.filter((u) => !u.kind),
    guards = sel.filter((u) => u.kind === 1);
  if (sel.some(canGather))
    action(
      "gather",
      "Gather",
      "G",
      resources[era()].slice(0, 2).join(" or "),
      target("Gather", "Choose a resource"),
    );
  if (workers.length && pending())
    action(
      "house" + (stage + planet),
      "Assist",
      "Build",
      "Resume construction",
      () => order(pending()),
    );
  else if (workers.length)
    purchase(
      "house" + (stage + planet),
      "Build",
      "Structures",
      "Choose a structure to place",
      openBuildList,
    );
  if (workers.length && (tech || seeds))
    purchase(
      "seed",
      era() < 2 ? "Plant" : "Prospect",
      price(1, "seed"),
      (era() < 2 ? "Grow " : "Survey for ") + resources[era()][1],
      () =>
        seeds
          ? target("Plant", "Choose clear grass")()
          : say(
              era() < 2
                ? "Deplete a tree for seeds"
                : "Deplete a vein for survey tokens",
            ),
    );
  action("compass", "Explore", "Patrol", "Scout the island perimeter", explore);
  if (workers.length && tech > 0)
    purchase(
      unit(1),
      "Arm",
      price(workers.filter((u) => !u.down).length * armPrice),
      "Turn selected workers into guards",
      () => convert(0, 1),
    );
  if (guards.length && !workers.length)
    action(unit(0), "Disarm", "Free", "Return guards to work", () =>
      convert(1, 0),
    );
  if (boss.hp && !workers.length && sel.some((u) => u.kind))
    action("training", "Attack", "Hunt", "Attack " + enemy(), () =>
      boss.hp ? order(boss) : say("No guardian here"),
    );
  action(
    "stop",
    "Hold",
    "Stop",
    "Hold position and defend within range",
    () => {
      for (let u of sel) {
        u.task = null;
        u.shift = null;
        u.stance = "guard";
        u.queue = [];
      }
    },
  );
}
menu();
function project(p, h = 0) {
  let v = p.clone();
  v.y = h;
  v.project(cam);
  return { x: ((1 + v.x) * innerWidth) / 2, y: ((1 - v.y) * innerHeight) / 2 };
}
function hit(e) {
  let ray = new T.Raycaster();
  ray.setFromCamera(
    new T.Vector2(
      (e.clientX * 2) / innerWidth - 1,
      1 - (e.clientY * 2) / innerHeight,
    ),
    cam,
  );
  let p = ray.ray.intersectPlane(new T.Plane(new V(0, 1, 0), 0), new V()),
    px = innerWidth / (cam.right * 2);
  function near(n, h, r) {
    let a = project(n.p, h);
    return Math.hypot(a.x - e.clientX, a.y - e.clientY) < r * px;
  }
  return {
    p,
    t:
      battle.active().find((m) => near(m, 0.8, 1)) ||
      jobs.find(
        (j) =>
          j.traveler && !j.done && near({ p: j.traveler.position }, 0.8, 0.9),
      ) ||
      field.find((n) => n.type && n.g.visible && near(n, 1.25, 0.86)) ||
      units.find((u) => near(u, 0.9, 0.95)) ||
      field.find((n) => n.type && n.g.visible && near(n, 0.55, 1.35)) ||
      structures().find(
        (n) =>
          near(n, n === lodge ? 1.1 : 1.55, n === lodge ? 1.27 : 1.7) ||
          near(n, 0.5, 1.05),
      ) ||
      (boss.hp && near(boss, 1.4, 2.4)
        ? boss
        : nodes.find(
            (n) =>
              !n.fall &&
              near(
                n,
                n.type === "wood" ? 1.8 * n.g.scale.x : 0.6,
                n.type === "wood"
                  ? Math.max(0.6, 1.65 * n.g.scale.x)
                  : 1.65 * n.s,
              ),
          )),
  };
}
function adjust(turn, tilt, scale = 1) {
  yaw += turn;
  pitch = T.MathUtils.clamp(pitch + tilt, 0.42, 1.42);
  zoom = T.MathUtils.clamp(zoom * scale, 7, 56);
  hover = null;
  cursor.visible = false;
  camera();
}
function resetView() {
  center.set(0, 0, 0);
  yaw = 0;
  pitch = 0.865;
  zoom = 20;
  adjust(0, 0);
}
for (const [title, path, run] of [
  [
    "Rotate left (Z)",
    "M4 10a9 9 0 1 1 1 8M4 3v7h7",
    () => adjust(-tau / 12, 0),
  ],
  [
    "Rotate right (X)",
    "M20 10a9 9 0 1 0-1 8M20 3v7h-7",
    () => adjust(tau / 12, 0),
  ],
  ["Higher view (R)", "M4 16l8-8 8 8", () => adjust(0, 0.16)],
  ["Lower view (F)", "M4 8l8 8 8-8", () => adjust(0, -0.16)],
  ["Zoom in", "M4 12h16M12 4v16", () => adjust(0, 0, 0.8)],
  ["Zoom out", "M4 12h16", () => adjust(0, 0, 1.25)],
  ["Reset view (Space)", "M3 11l9-8 9 8M6 9v11h12V9", resetView],
]) {
  let button = document.createElement("button");
  bindTip(button, () => ({
    title,
    category: "Camera",
    text: "Middle-drag to orbit. Scroll to zoom.",
  }));
  button.setAttribute("aria-label", title);
  button.innerHTML = `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"><path d="${path}"/></svg>`;
  button.onclick = run;
  $("#camera").append(button);
}
const touches = new Map();
let pinching = null;
canvas.ondblclick = (e) => {
  let u = hit(e).t;
  if (u?.kind != null && !paused)
    select(units.filter((v) => v.kind === u.kind));
};
canvas.onpointercancel = () => {
  touches.clear();
  pinching = null;
  orbit = drag = null;
  $("#box").style.display = "none";
};
canvas.oncontextmenu = (e) => e.preventDefault();
canvas.onpointerdown = (e) => {
  if (e.pointerType === "touch") {
    touches.set(e.pointerId, e);
    canvas.setPointerCapture(e.pointerId);
    if (touches.size > 1) {
      drag = null;
      $("#box").style.display = "none";
      pinching = gesture();
      return;
    }
  }
  if (e.button === 1 || (e.button === 0 && e.altKey)) {
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    orbit = e;
    return;
  }
  if (!paused) {
    canvas.setPointerCapture(e.pointerId);
    drag = e;
  }
};
let pointer = null;
function updateHover(e) {
  let { p, t } = hit(e);
  hover = t;
  cursor.visible = mode === "Plant" || mode === "Build";
  cursor.material.color.setHex(
    mode === "Build" ? (clearPlot(p) ? 0x60ff80 : 0xff4138) : 0xffed65,
  );
  cursor.position.x = p.x;
  cursor.position.z = p.z;
  cursor.scale.setScalar(
    mode === "Build" ? 1.7 : t === boss ? 2 : t?.type ? 1.25 : 0.8,
  );
  canvas.style.cursor = t || mode ? "pointer" : "default";
}
function gesture() {
  const [a, b] = touches.values();
  return {
    x: (a.clientX + b.clientX) / 2,
    y: (a.clientY + b.clientY) / 2,
    d: Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)),
  };
}
canvas.onpointermove = (e) => {
  if (touches.has(e.pointerId)) {
    touches.set(e.pointerId, e);
    if (pinching && touches.size >= 2) {
      const n = gesture();
      center.add(
        point(pinching.x - n.x, (pinching.y - n.y) / Math.sin(pitch))
          .multiplyScalar((cam.right * 2) / innerWidth)
          .applyAxisAngle(up, yaw),
      );
      adjust(0, 0, pinching.d / n.d);
      pinching = n;
      return;
    }
  }
  if (orbit) {
    adjust(
      (orbit.clientX - e.clientX) * 0.008,
      (e.clientY - orbit.clientY) * 0.006,
    );
    orbit = e;
    return;
  }
  pointer = e;
  updateHover(e);
  if (drag && !drag.button)
    Object.assign($("#box").style, {
      display: "block",
      left: Math.min(e.clientX, drag.clientX) + "px",
      top: Math.min(e.clientY, drag.clientY) + "px",
      width: Math.abs(e.clientX - drag.clientX) + "px",
      height: Math.abs(e.clientY - drag.clientY) + "px",
    });
};
cursor.visible = false;
canvas.onpointerleave = () => {
  pointer = null;
  hover = null;
  cursor.visible = false;
};
canvas.onpointerup = (e) => {
  touches.delete(e.pointerId);
  if (pinching) {
    if (!touches.size) pinching = null;
    return;
  }
  if (orbit) {
    orbit = null;
    return;
  }
  let a = drag;
  drag = null;
  $("#box").style.display = "none";
  if (!a || paused) return;
  let { p, t } = hit(e);
  if (e.button === 2 && mode) {
    cancelMode();
    return;
  }
  if (
    !e.button &&
    Math.hypot(a.clientX - e.clientX, a.clientY - e.clientY) > 8 &&
    !pinching
  ) {
    select(
      units.filter((u) => {
        let s = project(u.p, 0.9);
        return (
          (s.x - a.clientX) * (s.x - e.clientX) <= 0 &&
          (s.y - a.clientY) * (s.y - e.clientY) <= 0
        );
      }),
    );
    return;
  }
  if (
    e.shiftKey &&
    sel.length &&
    (e.button === 2 || t?.type) &&
    t?.kind === undefined
  ) {
    const target = t?.type ? t : { p, attackMove: mode === "Advance" };
    for (let u of sel) if (u.queue.length < 10) u.queue.push(target);
    cancelMode();
    say("Order queued • " + sel[0].queue.length);
    return;
  }
  if (mode === "Advance") return order({ p, attackMove: true });
  if (mode === "Build") return build(p);
  if (t?.type === "ship") return openPanel("Globe");
  if (!e.button && t?.name) return select([], t);
  if (!e.button && t?.kind !== undefined)
    return select(e.shiftKey ? [...new Set([...sel, t])] : [t]);
  if (building) {
    if (mode === "Rally" || e.button === 2) {
      if (p.length() > 23) return say("Choose a point on land");
      building.rally = p;
      cancelMode();
      say("Rally point set");
    } else select([]);
    return;
  }
  if (mode === "Plant") return replant(p);
  if (t?.type === "site") return order(t);

  if (mode === "Gather" && !["wood", "food", "deposit"].includes(t?.type))
    return say("Choose a resource");
  if (t?.type) return order(t);
  if (!e.button && e.pointerType !== "touch") return select([]);
  if (p.length() < 24) order({ p });
};
canvas.onwheel = (e) => {
  const before = hit(e).p;
  adjust(0, 0, Math.pow(1.12, Math.sign(e.deltaY)));
  center.add(before.sub(hit(e).p)).clampLength(0, 23);
  camera();
};
function mapPoint(e) {
  const r = map.getBoundingClientRect();
  return point(
    (((e.clientX - r.left) / r.width - 0.5) * map.width) / mapScale,
    (((e.clientY - r.top) / r.height - 0.5) * map.height) / mapScale,
  ).clampLength(0, 23);
}
map.oncontextmenu = (e) => {
  e.preventDefault();
  if (!paused) order({ p: mapPoint(e) });
};
map.onclick = (e) => {
  center.copy(mapPoint(e));
  camera();
};
function pauseIcon() {
  const b = $("#pause");
  b.setAttribute("aria-label", paused ? "Resume" : "Pause");
  b.innerHTML = `<svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor"><path d="${paused ? "M2 1L17 9L2 17Z" : "M2 1h5v16H2ZM11 1h5v16h-5Z"}"/></svg>`;
}
pauseIcon();
function pause() {
  paused = !paused;
  pauseIcon();
  if (paused) say("Paused");
  else notice = 0;
}
$("#pause").onclick = pause;
const groups = {};
const book = $("#book");
const ui = menus({
  get run() {
    return run;
  },
  time: timeLabel,
  place: () => place()[0],
  tip: guidance,
  freeze() {
    hideTip();
    keysReset();
    pointer = hover = drag = orbit = null;
  },
  save: saveGame,
  leave() {
    ready = false;
  },
  quality,
  begin() {
    started = true;
    saveGame();
    hud();
    if (run.defeat) resultScreen(false);
    else if (won) resultScreen(true);
  },
  retry() {
    const data = locationData();
    data.hp = boss.max;
    data.hostiles = null;
    data.integrity = 350;
    data.nextRaid = 115;
    data.escorts = [];
    data.triggered = [];
    data.light = 120;
    if (run.port === 5 && !data.elite)
      data.found = data.found?.filter((i) => i !== 3);
    if (!complete()) {
      data.home = [false, false, false];
      data.progress = [0, 0, 0];
      data.paid = [false, false, false];
    }
    run.defeat = null;
    units.forEach((u, i) => {
      u.down = false;
      u.g.rotation.z = 0;
      u.hp = 100;
      u.task = null;
      u.queue = [];
      u.p.copy(formation(i).add(point(0, 3.6)));
    });
    if (pending()) {
      const n = pending();
      n.g.removeFromParent();
      sites.splice(sites.indexOf(n), 1);
      wood += n.facility == null ? houseCost() : facilities[n.facility][2];
    }
    world(false);
    for (let u of units) if (u.shift != null) assignReturn(u);
    select(units.filter((u) => u.shift == null));
    resetView();
    saveGame();
  },
});
function assignReturn(u) {
  u.task = { p: millSite(u.shift).p.clone().add(point(0, 1.7)) };
}
book.onclose = hideTip;
$("#help").onclick = ui.guide;
$("#optionsBtn").onclick = () => ui.options();
$("#idle").onclick = () => select(idle());
$("#logBtn").onclick = () => openPanel("Log");
$("#speed").onclick = () => {
  speed = speed === 1 ? 2 : speed === 2 ? 3 : 1;
  $("#speed").textContent = speed + "×";
};
bindTip($("#pause"), () => ({
  title: paused ? "Resume" : "Pause",
  category: "Time",
  text: "Pause the field. Panels remain available.",
}));
onkeydown = (e) => {
  let k = e.key.toLowerCase();
  if (atlas.open || book.open) return;
  if (!transition.active) {
    for (let name of ["Globe", "Journal", "Skills", "Gear"])
      if (binding(name) === k) return openPanel(name);
    if (binding("Pause") === k) return pause();
    if (/^[1-9]$/.test(k)) {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        groups[k] = [...sel];
        say("Group " + k + " • " + sel.length);
      } else if (groups[k]) select([...groups[k]]);
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const commands = [...document.querySelectorAll("footer [data-command]")];
    if (/^f[1-9]$/.test(k)) {
      e.preventDefault();
      commands[+k.slice(1) - 1]?.click();
      return;
    }
    const command = commands.find((b) => binding(b.dataset.command) === k);
    if (command && !paused) return command.click();
  }
  if (transition.active) {
    if (["escape", " "].includes(k)) transition.skip();
    e.preventDefault();
    return;
  }
  if (
    k === " " &&
    e.target.tagName === "BUTTON" &&
    e.target.matches(":focus-visible")
  )
    return;
  keys[k] = 1;
  if (k === "escape") {
    if (mode) cancelMode();
    else if (buildMenu) {
      buildMenu = false;
      menu();
    } else select([]);
  }
  if (k === binding("Tribe")) select([...units]);
  if (k === binding("Idle"))
    select(
      units.filter((u) => !u.kind && !u.task && !u.down && u.shift == null),
    );
  if (k === binding("Camp")) select([], camp);

  if (k === " ") {
    e.preventDefault();
    resetView();
  }
};
onkeyup = (e) => (keys[e.key.toLowerCase()] = 0);
onblur = () => Object.keys(keys).forEach((k) => (keys[k] = 0));
function html(s, v) {
  let e = $(s);
  if (e.innerHTML !== v) e.innerHTML = v;
}
bindTip($("#stock"), () => ({
  title: resources[era()][2],
  category: "Stockpile",
  text:
    resources[era()][0] +
    " pays for recruits. Use " +
    resources[era()][1] +
    " for buildings and upgrades. " +
    (era() < 2
      ? "Plant seeds for new trees."
      : "Spend survey tokens to prospect for new deposits."),
  stats: [
    [resources[era()][0], food],
    [resources[era()][1], wood],
    [era() < 2 ? "Seeds" : "Survey tokens", seeds],
  ],
}));
function hud() {
  $("#idle").textContent = "Idle " + idle().length;
  $("#idle").disabled = !idle().length;
  const data = locationData();
  $("#coach").hidden = !settings.guide || era() !== 0 || run.elapsed > 600;
  if (!$("#coach").hidden) $("#coach").textContent = guidance();
  const events = Object.keys(meals)
    .filter(buff)
    .map((k) => items[k][0] + " " + Math.ceil(prod().buffs[k]) + "s");
  if (run.port && !complete())
    events.unshift(
      "Camp " +
        Math.ceil(data.integrity) +
        "/350 · Raid " +
        Math.max(0, Math.ceil(data.nextRaid)) +
        "s",
    );
  if (weather())
    events.push(
      ["Rain", "Snow · slower travel", "Rain", "Plasma storm", "Mist"][era()],
    );
  if (mission() === "light" && data.light && !jobs.every((j) => j.done))
    events.push("Light " + Math.ceil(data.light) + "s");
  $("#status").textContent = events.join("  •  ");

  html(
    "#stock",
    `<b>${picture("food", "Fruit")} ${food}<em> +${rate(0)}/m</em></b><b>${picture("wood", "Wood")} ${wood}<em> +${rate(1)}/m</em></b><b>${picture("seed", "Seeds")} ${seeds}</b><b>${picture("unit" + stage + "0", "Population")} ${units.length}/${population()}</b>`,
  );
  const u = sel[0],
    portrait = building
      ? building === camp
        ? era()
          ? "era" + era() + "house0"
          : "house3"
        : building === lodge
          ? "house0"
          : building.facility != null
            ? facilities[building.facility][4]
            : "house" + houses.indexOf(building.name)
      : u
        ? "unit" + stage + u.kind
        : "compass";
  const total = sel.reduce((n, v) => n + Math.ceil(Math.max(0, v.hp)), 0);
  const fraction = building
    ? (building.progress ?? 1)
    : total / Math.max(1, 100 * sel.length);
  const status = building
    ? building.type === "site"
      ? "Under construction"
      : building.facility != null
        ? millStatus(building.facility)
        : building.rally
          ? "Rally point set"
          : "Ready"
    : !u
      ? "Click a unit or structure"
      : u.down
        ? "Recovering"
        : u.load
          ? "Returning to camp"
          : u.task?.type === "site"
            ? "Building " + u.task.name
            : u.shift != null
              ? "Working • " + millName(u.shift)
              : u.task === boss || u.task?.type === "foe"
                ? "In combat"
                : u.task?.type
                  ? currentJob(u)
                  : u.task?.route
                    ? "Exploring"
                    : u.task
                      ? "Moving"
                      : "Awaiting orders";
  html("#portrait", picture(portrait));
  document.body.classList.toggle("unselected", !building && !sel.length);
  html(
    "#details",
    `<div class="bar"><div style="width:${fraction * 100}%"></div></div>${building ? Math.floor(100 * fraction) + "%" : u ? total + " / " + sel.length * 100 + " HP" : ""}<div class="state">${status}</div>`,
  );
  html(
    "#selection",
    building
      ? "<small>BUILDING</small>" + building.name
      : !sel.length
        ? "Select a unit"
        : "<small>SELECTED</small>" +
          (sel.length === 1
            ? hero(sel[0])
              ? roleName(sel[0])
              : unitName(sel[0]) + " • " + roleName(sel[0])
            : sel.length + " units"),
  );
  const goal = objective();
  html(
    "#quest",
    `<small>${place()[0]} · ${requiredPorts()}/5</small>${goal}${run.researchWork != null && !goal.startsWith(chapter().final) ? "<small>" + projectStatus() + "</small>" : ""}`,
  );
  document.querySelectorAll("[data-page]").forEach((b) => {
    b.hidden =
      b.dataset.page === "Gear"
        ? !hasMill(2)
        : ["Journal", "Globe"].includes(b.dataset.page)
          ? false
          : tech === 0;
  });
  $("#regional").hidden = tech === 0;
  chapter().goods.forEach((n, i) => {
    const el = $("#regional").children[i];
    el.style.color = colors[i];
    el.hidden = i === 2 && !run.done.includes(0);
    const staff = units.filter(
      (u) => specialty(u.task) && u.task.index === i,
    ).length;
    const title =
      n +
      " " +
      run.stores[i] +
      (rate(2 + i) ? " +" + rate(2 + i) + "/m" : "") +
      (staff ? " · " + staff + "/3" : "");
    if (el.textContent !== title) el.textContent = title;
  });
  $("#power").hidden = !learned(8);
  $("#power").textContent =
    powers[era()][0] +
    (run.power
      ? " " + Math.ceil(run.power) + "s"
      : run.cooldown
        ? " · " + Math.ceil(run.cooldown) + "s"
        : "");
  if (performance.now() > notice && !paused) $("output").textContent = "";
  let marks = "";
  function mark(n, h, label) {
    let { x, y } = project(n.p, h);
    if (x < 0 || x > innerWidth || y < 25 || y > innerHeight) return;
    const margin = Math.min(90, innerWidth * 0.2);
    x = Math.max(margin, Math.min(innerWidth - margin, x));
    marks +=
      '<span style="left:' + x + "px;top:" + y + 'px">' + label + "</span>";
  }
  selectionRing.visible = !!building;
  if (building) {
    selectionRing.position.set(building.p.x, 0.1, building.p.z);
    selectionRing.scale.setScalar(building === lodge ? 1.55 : 2.04);
    if (building.rally) mark({ p: building.rally }, 0.15, "Rally");
  }
  const site = pending();
  if (site)
    mark(
      site,
      2 + site.progress * 2,
      site.name +
        " • " +
        Math.floor(site.progress * 100) +
        "% • " +
        units.filter((u) => u.task === site).length +
        " builders",
    );
  if (hover?.name && hover !== site)
    mark(
      hover,
      hover === lodge ? 3 : 4,
      hover.name +
        (hover.facility != null ? " · " + millStatus(hover.facility) : ""),
    );
  if (mode === "Build" && cursor.visible)
    mark(
      { p: cursor.position },
      0.25,
      clearPlot(cursor.position)
        ? "Place " + (blueprint == null ? houses[era()] : millName(blueprint))
        : "Blocked • clear grass near camp",
    );
  if (boss.hp)
    mark(
      boss,
      3.6,
      bar(
        boss.hp / boss.max,
        enemy() +
          " • " +
          Math.ceil(boss.hp) +
          (boss.phase ? " · Phase " + boss.phase : ""),
        true,
      ),
    );
  for (const t of jobs) {
    if (t.done || !tech) continue;
    const paid = locationData().paid[t.index];
    const status = !paid
      ? amountText(t.fee)
      : mission() === "defend" && !guardNear(t)
        ? "Guard needed"
        : Math.floor(t.progress * 100) + "%";
    if (t.carrier) mark(t.carrier, 2.6, "Returning cargo");
    else if (t.traveler)
      mark(
        { p: t.traveler.position },
        2,
        units.some((u) => u.task?.escort === t)
          ? "Escorting"
          : "Click to escort",
      );
    else mark(t, 2.55, t.label + " · " + status);
  }
  if (hover?.type === "deposit" && !hover.empty)
    mark(
      hover,
      2.5,
      chapter().goods[hover.index] +
        " · " +
        units.filter((u) => u.task === hover).length +
        "/3",
    );
  if (hover?.type === "secret" && hover.g.visible)
    mark(
      hover,
      2,
      ["Cache", "Tablet", "Friendly camp", "Sovereign den"][hover.index],
    );
  if (hover?.empty)
    mark(hover, 3.5, "Restoring • " + Math.ceil(hover.empty) + "s");
  if (hover?.type === "ship") mark(hover, 3, chapter().craft + " · Globe");
  if (["food", "wood"].includes(hover?.type) && !hover.empty)
    mark(
      hover,
      hover.type === "wood" ? 3.6 : 1.6,
      hover.type === "wood"
        ? hover.growth < 1
          ? (era() < 2 ? "Growing " : "Surveying ") +
            Math.floor(hover.growth * 100) +
            "%"
          : resources[era()][1] + " • " + hover.wood
        : "Gather " + resources[era()][0],
    );
  units.forEach((u) => {
    u.ring.visible = sel.includes(u);
    if (u.hp < 99) mark(u, 2.35, bar(u.hp / 100, u.down ? "Recovering" : ""));
  });
  for (let m of battle.active())
    if (visible(m.p)) mark(m, 2.2, bar(m.hp / m.max, m.label, true));
  for (let m of battle.zones) mark(m, 1, m.label + " • Move!");
  for (let m of battle.flashes) mark(m, 0, m.amount);
  html("#marks", marks);
  document.querySelectorAll("footer [data-command]").forEach((b, i) => {
    if (!binding(b.dataset.command) && b.dataset.hotkey !== "F" + (i + 1))
      b.dataset.hotkey = "F" + (i + 1);
  });
  ctx.fillStyle = planet ? "#4e377a" : "#167d8d";
  ctx.fillRect(0, 0, 180, 180);
  function dot(p, c, r) {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(90 + p.x * mapScale, 90 + p.z * mapScale, r, 0, tau);
    ctx.fill();
  }
  ctx.fillStyle = ["#96bb59", "#be8a45", "#68ab78", "#576ed1", "#b988c8"][
    era()
  ];
  ctx.fill(coastPath);
  ctx.strokeStyle = "#edcd82";
  ctx.lineWidth = 4;
  ctx.stroke(coastPath);
  ctx.lineWidth = 1;
  nodes.forEach((n) => dot(n.p, n.type === "wood" ? "#36774a" : "#fc9930", 3));
  for (const n of field) {
    if (n.type === "secret" && n.g.visible) dot(n.p, "#fff56b", 4);
    if (specialty(n)) dot(n.p, colors[n.index], 6);
    if (n.type === "job") dot(n.p, n.done ? "#40ab54" : "#ffffa3", 6);
  }
  air.drawMist(ctx, mapScale);
  for (let m of battle.active()) if (visible(m.p)) dot(m.p, "#ff3950", 4);
  if (boss.hp) dot(boss.p, "#c62826", 5);
  dot(new V(), "#72492a", 6);
  units.forEach((u) => dot(u.p, "white", 2.5));
  ctx.strokeStyle = "white";
  ctx.save();
  ctx.translate(90 + center.x * mapScale, 90 + center.z * mapScale);
  ctx.rotate(-yaw);
  let w = cam.right * mapScale,
    h = ((cam.top - cam.bottom) * mapScale) / 2 / Math.sin(pitch);
  ctx.translate(0, 0.14 * h);
  ctx.strokeRect(-w, -h, w * 2, h * 2);
  ctx.beginPath();
  ctx.moveTo(-5, -h);
  ctx.lineTo(0, -h - 6);
  ctx.lineTo(5, -h);
  ctx.fillStyle = "white";
  ctx.fill();
  ctx.restore();
}
for (const b of document.querySelectorAll("[data-page]"))
  b.onclick = () => openPanel(b.dataset.page);
$("#quest").onclick = () => {
  if (transition.active) return;
  if (won) return openPanel("Journal");
  if (battle.active().some((m) => m.raid && m.p.length() < 8)) {
    resetView();
    select(units.filter(fighter));
    return;
  }
  if (pending()) {
    select([], pending());
    focusField(pending());
    return;
  }
  if (tech <= era()) {
    select(units.filter((u) => !u.kind && !u.down && u.shift == null));
    resetView();
    return say(
      "Gather " +
        labels()[1] +
        " • Choose Build and place " +
        houses[era()] +
        " on clear grass",
    );
  }
  if ((era() && run.legacy?.[era() - 1] == null) || (!run.port && !learned(6)))
    return openPanel("Skills");
  if (!hasMill(1) && run.done.includes(0)) {
    select(units.filter((u) => !u.kind && !u.down && u.shift == null));
    openBuildList();
    return;
  }
  if (!complete()) return openPanel("Journal");
  const next = progressionHint();
  if (next) return next[1]();
  resetView();
  select([], camp);
};
bindTip($("#power"), () => ({
  title: powers[era()][0],
  category: "Age ability",
  text: powers[era()][1],
  footer: "Cooldown • " + (legacy(3, 0) ? 45 : 90) + "s",
}));
for (let i = 0; i < 3; i++) {
  let btn = document.createElement("button");
  btn.dataset.good = i;
  bindTip(btn, () => ({
    title: chapter().goods[i],
    category: "Regional supplies",
    text:
      i === 2 && !run.port
        ? "Available overseas. Build your ship and choose a destination on the globe."
        : "Click to locate the deposit, then select up to three gatherers and click its crystals. These supplies reset on evolution.",
  }));
  $("#regional").append(btn);
}
$("#regional").onclick = (e) => {
  if (!e.target.dataset.good) return;
  const n = field.find(
    (t) => specialty(t) && t.index === +e.target.dataset.good,
  );
  if (n) focusField(n);
  else openPanel("Globe");
};
$("#power").onclick = () => {
  if (!paused) ability();
};
$("#closeAtlas").onclick = () => {
  if (!traveling) atlas.close();
};
atlas.oncancel = (e) => {
  if (traveling) e.preventDefault();
};
addEventListener("pagehide", saveGame);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) saveGame();
});
loadGame();
menu();
hud();
applySettings();
quality();
ready = true;
requestAnimationFrame(() => {
  if (!started) renderer.render(scene, cam);
});
ui.title();
$("#loading").remove();
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker
    .register("./sw.js")
    .catch(() => say("Offline installation unavailable"));

let last = performance.now();
function frame(now) {
  let dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  music(
    era(),
    atlas.open || book.open ? "menu" : battle.battle ? "battle" : "field",
  );
  if (atlas.open || book.open) {
    requestAnimationFrame(frame);
    return;
  }
  if (transition.active) {
    transition.frame(now);
    if (!transition.active) saveGame();
    requestAnimationFrame(frame);
    return;
  }
  refreshTip();
  let held = (a, b) => +(!!keys[a] || !!keys[b]);
  let turn = Number(!!keys.x) - Number(!!keys.z),
    tilt = Number(!!keys.r) - Number(!!keys.f);
  if (turn || tilt) adjust(turn * dt * 1.8, tilt * dt);
  center
    .addScaledVector(
      point(
        held("d", "arrowright") - held("a", "arrowleft"),
        held("s", "arrowdown") - held("w", "arrowup"),
      ).applyAxisAngle(up, yaw),
      dt * Math.min(16, zoom * 0.8),
    )
    .clampLength(0, 23);
  camera();
  if (settings.edge && pointer && pointer.pointerType === "mouse" && !drag) {
    center.add(
      point(
        (pointer.clientX > innerWidth - 10) - (pointer.clientX < 10),
        (pointer.clientY > innerHeight - 10) - (pointer.clientY < 10),
      )
        .applyAxisAngle(up, yaw)
        .multiplyScalar(dt * 12),
    );
  }
  if (!paused) {
    const steps = Math.max(speed, Math.ceil((dt * speed) / 0.12));
    for (let sub = 0; sub < steps && !run.defeat; sub++) {
      simulate((dt * speed) / steps);
    }
    if (run.elapsed - lastSave > 12) saveGame();

    flames.forEach((m, i) => {
      m.scale.y = 0.62 + 0.25 * Math.sin(time * 11 + i * 4);
      m.rotation.z = 0.22 * Math.cos(time * 9 + i);
    });
    if (!battle.battle) boss.g.rotation.y = 0.27 * Math.sin(time);
    boss.g.scale.y = 1 + 0.04 * Math.sin(time * 4);
  }
  if (pointer && !orbit) updateHover(pointer);
  hud();
  drawField(dt);
  if (enhance && settings.quality === "High") enhance(era());
  else renderer.render(scene, cam);
  outline(
    renderer,
    scene,
    cam,
    hover?.traveler?.visible ? hover.traveler : hover?.g,
  );
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function resultScreen(win) {
  atlas.close();
  hideTip();
  sound(win ? "evolve" : "alarm");
  ui.result(win);
  saveGame();
}
function simulate(dt) {
  time += dt;
  for (let u of units) step(u, dt);
  forest(dt);
  fieldTick(dt);
  manufacture(dt);
  if (planet && !won && !run.defeat && canAdvance()) {
    won = true;
    resultScreen(true);
  }
}
var enhance;
function quality() {
  if (settings.quality === "High" && !enhance)
    import("./grade")
      .then((m) => (enhance = m.grade(renderer, scene, cam)))
      .catch(() => say("Advanced effects unavailable"));
  renderer.setPixelRatio(
    Math.min(
      devicePixelRatio,
      settings.quality === "Low" ? 1 : settings.quality === "High" ? 2 : 1.4,
    ),
  );
  renderer.shadowMap.enabled = settings.quality !== "Low";
  onresize();
}
function idle() {
  return units.filter(
    (u) => !u.kind && !u.down && !u.load && !u.task && u.shift == null,
  );
}
function guidance() {
  if (!era() && !tech) {
    if (pending())
      return "Right-click the scaffold to add builders.";
    if (wood < houseCost())
      return "Click palms to gather wood. Click bushes for food.";
    return "Choose Build, then click clear grass near camp.";
  }
  if (!era() && !learned(6))
    return "Gather Flint, then research Knotted rope.";
  if (!run.port && !complete())
    return "Send workers to the shipyard.";
  if (complete() && requiredPorts() >= 3) return objective();
  if (!run.port)
    return "Recruit guards, then sail from the Globe.";
  if (!hasMill(1))
    return "Select workers, then Build › Research hall.";
  return objective();
}
function outpostId(i) {
  return i === 5 ? 25 + era() : era() * 5 + i;
}
function tradeName(id) {
  return id >= 25
    ? chapters[id - 25].places[5][0]
    : chapters[Math.floor(id / 5)].places[id % 5][0];
}

function contract(id) {
  if (id >= 25)
    return {
      good: ["stew", "tea", "ingot", "ink", "culture"][id - 25],
      fee: 70,
      cost: "food",
      n: 2,
    };
  const tier = Math.floor(id / 5),
    i = id % 5;
  const good = ["a", "b", "c", "insight", "silk"][i];
  return {
    good,
    cost: i % 2 ? "food" : "wood",
    fee: 32 + tier * 7,
    n: [10, 10, 6, 2, 2][i] + tier,
  };
}
function contractText(id) {
  const { good, cost, fee, n } = contract(id);
  return fee + " " + materialName(cost) + " → " + n + " " + materialName(good);
}
