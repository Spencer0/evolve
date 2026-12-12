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
  available,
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
import "./style.css";
import "./voyage.css";
import * as T from "three";
import {
  scene,
  V,
  group,
  part,
  bake,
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
  [3, 17, 32, 20][k] *
  (training ? 1.25 : 1) *
  (stage + 1) *
  (era() === 1 && run.power ? 2 : 1) *
  (legacy(3, 1) ? 1.3 : 1);
const picture = (id, alt = "") => {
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
  dress(u);
  units.push(u);
  return u;
}
function dress(u) {
  u.body?.removeFromParent();
  Object.assign(u, character(u.g, stage, u.kind));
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
function millStatus(i) {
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
function manufacture(dt) {
  for (const k in prod().buffs)
    prod().buffs[k] = Math.max(0, prod().buffs[k] - dt);
  prod().mills.forEach((mill, i) => {
    const site = millSite(i);
    if (!site || site.progress < 1) return;
    const crew = assigned(i).filter(
      (u) => !u.down && !u.load && dist(u.p, site.p) < 3,
    );
    if (!crew.length) return;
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
    mill.worked +=
      dt * (legacy(2, 0) ? 1.25 : 1) * (1 + (crew.length - 1) * 0.65);
    const r = recipes[mill.active];
    if (mill.worked >= r[4]) {
      addStock(r[2], r[3]);
      mill.worked = 0;
      mill.active = null;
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
    part(u.emblem, c, -0.67, 1.94, 0, 0.15, 0.29, 0.15, 4);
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
  if (Tool) part(u.emblem, 0x966639, 0, 0.71, -0.31, 0.28, 0.31, 0.17, 3);
}
function equipBonus(u, slot) {
  return items[u.gear?.[slot]]?.[3] || 0;
}
let selectedMill = 0,
  gearIndex = 0;
function factoryPage() {
  const i = selectedMill,
    m = prod().mills[i],
    built = hasMill(i),
    site = millSite(i);
  const staff = assigned(i);
  const roster = units
    .map((u, j) =>
      !u.kind
        ? `<button class="${u.shift === i ? "chosen" : ""}" data-staff="${j}" ${u.down || (u.shift !== i && staff.length === 3) ? "disabled" : ""}>#${j + 1} · ${currentJob(u)}</button>`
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
 </section><section><small>Production</small><h2>${millName(i)}</h2><p>${facilities[i][3]}</p>
 ${
   !built
     ? `<button id="plan" ${site || pending() || wood < facilities[i][2] ? "disabled" : ""}>${site ? "Under construction" : pending() ? "Finish construction first" : "Place • " + facilities[i][2] + " " + labels()[1]}</button>
 <p>Assign available workers automatically when you place the foundation. Production buildings move with your caravan, including on Lyra.</p>`
     : `<div class="staff"><button id="less" ${!staff.length ? "disabled" : ""}>−</button> ${staff.length} / 3 workers <button id="more" ${staff.length >= 3 ? "disabled" : ""}>+</button> <button id="locateMill">Locate</button></div>
 <details><summary>Choose workers · ${staff.map((u) => "#" + (units.indexOf(u) + 1)).join(", ") || "Unstaffed"}</summary><div class="staff">${roster}</div></details>
 <p>${millStatus(i)} • ${m.queue.length} queued. Orders start when a worker and all inputs are available. Issuing field orders takes workers off shift.</p>
 <div class="queue">${m.queue.map((id, j) => `<button data-remove="${j}">${items[recipes[id][2]][0]} ×</button>`).join("")}</div>
 ${m.repeat != null ? `<p>Maintain ${m.limit} ${items[recipes[m.repeat][2]][0]} <button id="limit">Change target</button></p>` : ""}
 ${recipes
   .map(([station, age, k, n, duration, cost], id) =>
     station === i && age <= era()
       ? `<div class="recipe"><strong>${items[k][0]} × ${n} · ${duration}s</strong><p>${items[k][1]}</p><div>${Object.entries(
           cost,
         )
           .map(
             ([key, need]) =>
               `<span class="${stock(key) < need ? "short" : ""}">${need} ${materialName(key)}</span>`,
           )
           .join(
             " · ",
           )}</div><button data-make="${id}" ${m.queue.length >= 10 ? "disabled" : ""}>Queue</button> <button data-auto="${id}" class="${id === m.repeat ? "chosen" : ""}">${id === m.repeat ? "Stop auto" : "Maintain"}</button></div>`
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
  click(
    "#limit",
    () =>
      (m.limit =
        m.limit === 6 ? 12 : m.limit === 12 ? 24 : m.limit === 24 ? 1 : 6),
  );
  click("[data-eat]", (b) => {
    const k = b.dataset.eat;
    addStock(k, -1);
    prod().buffs[k] = { tea: 120, stew: 90, roast: 90, ration: 60 }[k];
  });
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
function gearPage() {
  const u = units[gearIndex] || units[0];
  const role = (v) => ["Worker", "Guard", ...heroes[stage]][v.kind];
  contents.innerHTML = `<div class="factory"><section><small>Party</small><div class="party">${units.map((member, j) => `<button class="${member === u ? "chosen" : ""}" data-unit="${j}">${picture("unit" + stage + member.kind)} ${role(member)} ${j + 1}</button>`).join("")}</div></section>
 <section><small>Equipment</small><h2>${picture("unit" + stage + u.kind)} ${role(u)} ${units.indexOf(u) + 1}</h2>
 <p>${(damage(u.kind) * (1 + equipBonus(u, "Weapon"))).toFixed(1)} damage/s · ${equipBonus(u, "Armor") * 100}% protection · +${equipBonus(u, "Tool")} cargo</p>
 ${["Weapon", "Armor", "Tool"]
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
  let land = island(planet, era(), run.port);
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
    for (const [x, z, type, s, growth, wood] of locationData().nodes) {
      node(x, z, type, s);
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
  for (const home of structures()) {
    let g = group(scene);
    if (home === lodge) g.scale.setScalar(0.74);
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
    if (home.facility != null) millSign(g, home.facility);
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
  if (place()[5]) guardian(g, era());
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
  const turn = run.port * 0.87 + era() * 0.44;
  if (dist(p, point(0, -16)) < 4 || dist(p, point(0, 22)) < 3) return true;
  for (let i = 0; i < 3; i++) {
    const a = turn + 2.094 * i;
    if (dist(p, point(13 * Math.cos(a + 0.51), 13 * Math.sin(a + 0.51))) < 2.7)
      return true;
    if (dist(p, point(18 * Math.cos(a + 1.52), 18 * Math.sin(a + 1.52))) < 3.2)
      return true;
  }
  return false;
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
  const turn = run.port * 0.87 + era() * 0.44;
  for (let i = 0; i < (run.port ? 3 : 2); i++) {
    const angle = turn + 2.094 * i + 0.51;
    add(13 * Math.cos(angle), 13 * Math.sin(angle), "deposit", i, (g) =>
      resourceModel(g, i, era()),
    );
  }
  for (let i = 0; i < (run.port ? 3 : 1); i++) {
    const angle = turn + 2.094 * i + 1.52;
    const x = run.port ? 18 * Math.cos(angle) : 0,
      z = run.port ? 18 * Math.sin(angle) : 22;
    const t = add(x, z, "job", i, (g) => landmark(g, mission(), i));
    t.fee = jobFee(era(), run.port, i);
    t.done = data.home[i];
    t.progress = data.progress[i];
    t.label = run.port
      ? stationNames[mission()] + " " + (i + 1)
      : chapter().craft;
    t.marker = ring(scene, 1.65, 0xffd37b);
    t.marker.position.set(x, 0.15, z);
    field.push({ g: t.marker });
    jobs.push(t);
    if (t.done) finishModel(t);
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
  locationData().home[t.index] = true;
  finishModel(t);
  if (mission() === "rescue" && units.length < 20) spawn(0);
  if (t.type === "job") say(t.label + " complete");
  for (const u of units) if (u.task === t) u.task = null;
  checkRegion();
}
function checkRegion() {
  if (complete() || !jobs.every((j) => j.done) || boss.hp > 0) return;
  run.done.push(run.port);
  food += legacy(0, 1) ? 135 : 55;
  wood += 55;
  say(
    place()[0] +
      " secured • +" +
      (legacy(0, 1) ? 135 : 55) +
      " food, +55 material",
  );
  saveGame();
}
function guardNear(t) {
  return units.some(
    (u) => !u.down && (u.kind === 1 || u.kind === 2) && dist(u.p, t.p) < 6,
  );
}
function atJob(u, t) {
  return (
    !u.down &&
    !u.load &&
    u.task === t &&
    dist(u.p, t.p.clone().add(u.offset)) < 0.53
  );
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
function fieldTick(dt) {
  run.elapsed += dt;
  run.power = Math.max(0, run.power - dt);
  run.cooldown = Math.max(0, run.cooldown - dt);
  if (ship) ship.g.position.y = Math.sin(time * 1.6) * 0.13;
  const data = locationData();
  for (const t of jobs) {
    if (t.done) continue;
    if (t.progress >= 1) {
      if (!t.traveler) {
        t.traveler = group(scene, t.p.x, 0, t.p.z);
        character(t.traveler, stage, 0);
        t.traveler.scale.setScalar(0.77);
        field.push({ g: t.traveler });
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
      (learned(6) ? 1.35 : 1) *
      (era() === 2 && run.power ? 2 : 1);
    const effort = run.port ? 78 + era() * 6 : 62;
    t.progress = data.progress[t.index] = Math.min(
      1,
      t.progress + (dt * Math.min(3, crew) * rate) / effort,
    );
    if (t.progress >= 1) {
      if (mission() === "rescue" || mission() === "salvage") {
        for (const u of units) if (u.task === t) u.task = null;
        say("Escort the courier home • stay close");
      } else finishJob(t);
    }
  }
  if (
    mission() === "grid" &&
    Math.floor(time / 5) !== Math.floor((time - dt) / 5)
  )
    wood += jobs.filter((t) => t.done).length;
  if (learned(8) && era() === 1 && run.power)
    for (const u of units) if (!u.down) u.hp = Math.min(100, u.hp + dt * 4);
  if (boss.hp && units.some((u) => u.task === boss && dist(u.p, boss.p) < 4)) {
    boss.timer = (boss.timer || 0) + dt;
    if (boss.timer > 7) {
      warning.visible = true;
      warning.scale.setScalar(4.4);
      warning.position.set(boss.p.x, 0.15, boss.p.z);
      if (boss.timer >= 10) {
        for (const u of units)
          if (!u.down && dist(u.p, boss.p) < 4.4) hurt(u, 38 + era() * 3);
        boss.timer = 0;
        warning.visible = false;
      }
    }
  } else {
    boss.timer = 0;
    warning.visible = false;
  }
  if (!complete()) checkRegion();
}
function hurt(u, amount) {
  if (era() === 1 && run.power) return;
  u.hp -=
    amount *
    (legacy(1, 0) ? 0.85 : 1) *
    (1 - equipBonus(u, "Armor")) *
    (learned(5) ? 0.5 : 1);
  if (u.hp <= 0) {
    u.down = true;
    u.hp = 0;
    u.g.rotation.z = 1.5;
    u.task = null;
    u.p.copy(point(rand() * 4 - 2, 3));
  }
}
function ability() {
  if (!learned(8) || run.cooldown > 0) return;
  if (era() === 3) {
    if (!cost(0, 80)) return;
    run.stores = run.stores.map((v) => v + 30);
  }
  if (planet) {
    units.forEach((u) => {
      u.hp = 100;
      u.down = false;
      u.g.rotation.z = 0;
    });
    if (jobs.every((j) => j.done) && boss.hp > 0)
      boss.hp = Math.max(1, boss.hp - boss.max * 0.2);
  }
  run.power = [25, 20, 30, 0, 0][era()];
  run.cooldown = legacy(3, 0) ? 45 : 90;
  say(powers[era()][0] + " activated");
}
function objective() {
  if (won) return "Two worlds united";
  if (pending()) return "Finish " + pending().name;
  if (tech <= era())
    return (
      "Build " +
      houses[era()] +
      " • " +
      Math.min(40, wood) +
      "/40 " +
      labels()[1]
    );
  if (era() && run.legacy?.[era() - 1] == null)
    return "Skills • Choose a permanent legacy";
  if (!run.port && !complete() && !learned(6))
    return "Research " + skills(era())[6].name;
  if (!hasMill(1) && run.done.includes(0))
    return "Industry • Build a Research hall";
  const task = jobs.find((t) => !t.done);
  if (task) {
    if (task.progress >= 1) return "Escort courier to camp";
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
  if (run.done.length < 5) return "Chart a new voyage • Globe";
  if (!learned(9)) return "Research " + chapter().final;
  return planet ? "Unite the colonies" : "Advance at camp";
}
const atlas = $("#atlas"),
  contents = $("#atlasBody");
let page = "Journal",
  traveling = false,
  lastSave = 0;
const saveKey = "wild-origins-v3";
function timeLabel(seconds) {
  return Math.floor(seconds / 60) + "m " + Math.floor(seconds % 60) + "s";
}
function pack() {
  const data = locationData();
  data.hp = boss.hp;
  data.nodes = nodes
    .filter((n) => !n.fall)
    .map((n) => [n.p.x, n.p.z, n.type, n.s, n.growth, n.wood]);
}
function saveGame() {
  if (!ready || transition.active) return;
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
    s = JSON.parse(localStorage.getItem(saveKey));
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
  say("Campaign restored • Reassign idle crews");
}
function travel(port) {
  pack();
  run.port = port;
  world(false);
  units.forEach((u, i) => {
    u.task = null;
    u.p.copy(point(Math.sin(i * 2.4) * 3, Math.cos(i * 2.4) * 3));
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
function research(i) {
  const node = skills(era())[i];
  if (
    learned(i) ||
    !available(i, run.learned, run.done.length) ||
    stock("insight") < insightFee(i) ||
    !pay(node.fee)
  )
    return;
  addStock("insight", -insightFee(i));
  run.learned.push(i);
  if (i === 9 && planet) {
    won = true;
    page = "Journal";
  }
  saveGame();
  menu();
  drawPage();
}
function openPanel(tab) {
  if (paused || transition.active || traveling) return;
  if (!tech && tab !== "Journal" && tab !== "Globe")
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
  $("#atlasTitle").textContent = c.name + "   ·   " + run.done.length + " / 5";
  $("#wallet").innerHTML = labels()
    .map((n, i) => `<b>${n} &nbsp;${bags()[i]}</b>`)
    .join("");
  if (tech > 0)
    $("#wallet").innerHTML += "<b>Insight " + stock("insight") + "</b>";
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
      $("#portInfo").innerHTML =
        `<p>${dest[4]}</p><button id="go" ${lock ? "disabled" : ""}>${lock || (i === run.port ? "Return to field" : "Sail to " + dest[0])}</button>`;
      $("#go").onclick = () => {
        if (i === run.port) return atlas.close();
        if (travelLock(i)) return;
        traveling = true;
        $("#go").disabled = true;
        $("#go").textContent = "Under way…";
        globeView.voyage(i, () => {
          traveling = false;
          atlas.close();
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
        ready = available(i, run.learned, run.done.length);
      if (i !== 9 && i % 3 === 2 && !run.done.includes(0)) return "";
      let req =
        i === 9
          ? "All 5 ports and any 2 branch masters"
          : n.needs.map((j) => list[j].name).join(" + ");
      return `<button class="research ${known ? "known" : ready ? "ready" : ""}" data-node="${i}" ${known || !ready || stock("insight") < insightFee(i) || shortfall(n.fee) ? "disabled" : ""}><strong>${n.name}</strong><span>${n.effect}</span><div>${known ? "Researched" : !ready ? "Requires " + req : feeText(n.fee) + (insightFee(i) ? ` <span class="${stock("insight") < insightFee(i) ? "short" : ""}">${insightFee(i)} Insight</span>` : "")}</div></button>`;
    }
    let heritage = "";
    for (let j = 0; j < a; j++) {
      const pair = legacies[j];
      heritage += `<div class="legacy"><small>${chapters[j].name} · ${run.legacy?.[j] == null ? "Choose a permanent legacy" : "Inherited"}</small><div>${pair.map(([name, desc], k) => (run.legacy?.[j] != null && !legacy(j, k) ? "" : `<button data-age="${j}" data-choice="${k}" ${legacy(j, k) ? "disabled" : ""}><strong>${name}</strong> · ${desc}</button>`)).join("")}</div></div>`;
    }
    contents.innerHTML = `${heritage}<p class="brief">Research uses supplies. Produce insight at the Research hall under Industry. Master two paths and secure five ports to advance. Skills reset each age.</p><div class="paths">${["Industry", "Survival", "Navigation"].map((name, i) => `<section><h3>${name}</h3>${[0, 1, 2].map((j) => skill(i * 3 + j)).join("")}</section>`).join("")}</div>${skill(9)}`;
    contents.querySelectorAll("[data-choice]").forEach(
      (b) =>
        (b.onclick = () => {
          const age = +b.dataset.age,
            choice = +b.dataset.choice;
          run.legacy ??= {};
          if (run.legacy[age] != null) return;
          run.legacy[age] = choice;
          if (age === 1 && choice === 1) addStock("insight", 6);
          saveGame();
          drawPage();
        }),
    );
    contents
      .querySelectorAll("[data-node]")
      .forEach((b) => (b.onclick = () => research(+b.dataset.node)));
  } else {
    const count = run.log.length * 5 + run.done.length;
    contents.innerHTML = `<div class="journal"><section><small>CHAPTER ${a + 1} / 5 · ${timeLabel(run.elapsed)} PLAYED</small>
 <h2>${won ? "Two worlds united" : place()[0]}</h2><p>${won ? "Your people have established a living network across Earth and Lyra." : place()[4]}</p>
 <p>${instructions[mission()]}</p><h3>Field orders</h3>
 ${jobs.map((t, i) => `<button class="task" data-job="${i}">${t.label} · ${t.done ? "Complete" : t.progress >= 1 ? "Escort" : Math.floor(t.progress * 100) + "%"}<div>${state.paid[i] ? "Supplied" : feeText(t.fee)}</div></button>`).join("")}
 ${place()[5] ? `<button id="hunt" class="task">${enemy()} · ${boss.hp ? Math.ceil(boss.hp) + " HP" : "Defeated"}<div>Finish the field orders before attacking. Retreat from the red ring.</div></button>` : ""}
 <p>Click an order to locate it. Send workers by clicking its numbered marker. Up to three builders contribute at once.</p></section>
 <section><small>${count} / 25 PORTS SECURED</small><h2>Expedition log</h2>
 ${chapters.map((v, i) => `<p class="${a === i ? "here" : ""}">${i + 1}. ${v.name} · ${i < a ? "Complete" : a === i ? run.done.length + "/5" : "Locked"}</p>`).join("")}
 <h3>Supplies</h3><p>Choose gatherers, then click a resource here to locate it on the field. Click the deposit to collect it. Each deposit supports three gatherers.</p>
 ${chapter()
   .goods.map(
     (n, i) =>
       `<button class="locate" data-mine="${i}" style="color:${colors[i]}">${n} · ${run.stores[i]} ${!run.port && i === 2 ? "(overseas)" : ""}</button>`,
   )
   .join("")}
 <p>Travel moves your tribe and camp together. Basic resources carry over. Regional supplies and research reset each chapter.</p>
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
  if (pending()) return "Finish construction first";
  if (!run.done.includes(0)) return "Build the " + chapter().craft + " first";
  if (i >= 3 && !learned(7) && !run.done.includes(i))
    return "Research " + skills(era())[7].name;
  return "";
}

world();
sel = [
  spawn(0, -2.6, 1.3),
  spawn(0, -1, 2.8),
  spawn(0, 1.2, 2.7),
  spawn(0, 2.7, 0.9),
];
function say(msg) {
  $("output").textContent = msg;
  notice = performance.now() + 2800;
}
function order(t, group = sel) {
  if (t.type === "ship") return openPanel("Globe");
  if (t === boss && !jobs.every((j) => j.done))
    return say("Finish the field orders first • Journal");
  if (t.type === "job") {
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
    if (group.length && group.every((u) => u.kind === 1 || u.kind === 2))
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
  else if (t.type && t !== boss) group = group.filter(canGather);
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
        t === boss ? 2.4 : t.type === "site" ? 2.02 : 1.55,
        group.length * 0.19,
      ),
    );
    u.task = t.type
      ? t
      : {
          p: t.p
            .clone()
            .add(point(r * Math.sin(angle), r * Math.cos(angle)))
            .clampLength(0, 23),
        };
    u.wait = 0;
  });
  cancelMode();
}
function step(u, dt) {
  let t = u.task;
  if (t?.escort?.done) t = u.task = null;
  if (u.down) {
    u.hp += dt * (learned(4) ? 24 : 12);
    if (u.hp >= 100) {
      u.down = false;
      u.hp = 100;
      u.g.rotation.z = 0;
    }
    return;
  }
  if (buff("roast")) u.hp = Math.min(100, u.hp + dt * 6);
  if (u.p.length() < 5) u.hp = Math.min(100, u.hp + dt * (learned(4) ? 12 : 6));
  if (t?.fall) {
    const next = nodes
      .filter((n) => n.type === "wood" && n.growth === 1 && !n.fall)
      .sort((a, b) => dist(a.p, u.p) - dist(b.p, u.p))[0];
    u.task = t = next || null;
    u.wait = 0;
  }
  if (t?.type === "site" && t.progress >= 1) t = u.task = null;
  if (t === boss && !boss.hp) t = u.task = null;
  let target = u.load ? new V() : t?.type ? t.p.clone().add(u.offset) : t?.p;
  let walking = false,
    working = false;
  if (target) {
    if (t?.type && !u.load && dist(target, u.p) < 0.46)
      u.g.rotation.y = Math.atan2(-u.offset.x, -u.offset.z);
    let d = dist(u.p, target),
      stop = u.load ? 2.2 : t?.escort ? 1.4 : t?.type ? 0.45 : 0.08;
    if (d > stop) {
      walking = true;
      let dir = target.clone().sub(u.p).normalize();
      u.g.rotation.y = Math.atan2(dir.x, dir.z);
      u.p.addScaledVector(
        dir,
        Math.min(
          d - stop + 0.01,
          dt *
            (3.1 + stage * 0.42) *
            (buff("stew") ? 2 : 1) *
            (learned(1) ? 1.28 : 1),
        ),
      );
    } else if (u.load) {
      if (era() === 0 && run.power) u.amount *= 2;
      if (u.load === "deposit") run.stores[u.mine] += u.amount;
      else if (u.load === "wood") wood += u.amount;
      else food += u.amount;
      let tag = document.createElement("span"),
        pos = project(u.p, 2);
      tag.className = "gain";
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
    } else if (t === boss) {
      working = true;
      boss.hp = Math.max(
        0,
        boss.hp - dt * damage(u.kind) * (1 + equipBonus(u, "Weapon")),
      );
      hurt(u, dt * [22, 10, 7, 8][u.kind]);
      if (!boss.hp) {
        boss.g.visible = false;
        food += 50;
        say(enemy() + " defeated");
        checkRegion();
      }
    } else if (t.type === "job") {
      working = true;
    } else if (t.type === "site") {
      working = true;
      workOn(t, dt);
    } else if (t.type) {
      working = true;
      u.wait += dt;
      if (u.wait > (specialty(t) ? 6 : 1.55)) {
        u.wait = 0;
        u.load = t.type;
        u.amount = harvest(u.kind);
        if (specialty(t)) {
          u.mine = t.index;
          u.amount =
            3 +
            (t.index === 2 && legacy(2, 1) ? 1 : 0) +
            equipBonus(u, "Tool") +
            (buff("tea") ? 3 : 0) +
            (u.kind === 3 ? 2 : 0) +
            (learned(2) ? 2 : 0) +
            (learned(7) && t.index === 2 ? 2 : 0);
        } else if (t.type === "food" && learned(3)) u.amount *= 3;
        else if (t.type === "wood" && learned(0))
          u.amount = Math.ceil(u.amount * 1.5);
        if (t.type === "wood") {
          u.amount = Math.min(u.amount, t.wood);
          t.wood -= u.amount;
          if (!t.wood) {
            t.fall = 0.001;
            seeds += legacy(0, 0) ? 2 : 1;
            if (hover === t) hover = null;
            say(
              resources[era()][1] +
                " depleted • " +
                (legacy(0, 0) ? "+2 seeds" : "+1 seed"),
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
    } else if (t.escort) {
      working = false;
    } else if (t.route) {
      t.index = (t.index + 1) % t.route.length;
      t.p = t.route[t.index];
    } else u.task = null;
  }
  if (u.shift != null && !walking && prod().mills[u.shift].active != null) {
    const mill = millSite(u.shift);
    u.g.rotation.y = Math.atan2(mill.p.x - u.p.x, mill.p.z - u.p.z);
    working = true;
  }
  u.body.position.y =
    0.07 +
    (walking ? 0.22 : 0.045) *
      Math.abs(Math.sin(time * (walking ? 11 : 3) + u.g.id));
  u.body.rotation.x = working
    ? 0.32 + 0.38 * Math.sin(time * 10)
    : walking
      ? 0.16
      : 0;
  u.arms.forEach((arm, i) => {
    arm.rotation.x = working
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
  if (k >= 2 && units.some((u) => u.kind === k))
    return say("Already recruited");
  if (units.length >= 20) return say("Tribe is full");
  if (cost([15, 25, 35, 35][k], 0)) {
    const origin = building || camp;
    let u = spawn(k, origin.p.x, origin.p.z + 1.6);
    order(
      { p: origin.rally || origin.p.clone().add(point(rand() * 3 - 1.5, 4)) },
      [u],
    );
    say(["Worker", "Guard", ...heroes[stage]][k] + " recruited");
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
  if (!seeds) return say("Deplete a deposit for a seed");
  if (
    p.length() < 4.7 ||
    p.length() > 22 ||
    [...nodes, ...sites].some((n) => dist(p, n.p) < (n.name ? 2.8 : 1.8))
  )
    return say("Choose clear grass outside camp");
  seeds--;
  addTree(p, 1.15, 0);
  cancelMode();
  say("Seed planted • Matures in 20 seconds");
}
function forest(dt) {
  for (let i = nodes.length - 1; i >= 0; i--) {
    const n = nodes[i];
    if (n.type !== "wood") continue;
    n.growth = Math.min(1, n.growth + dt / 20);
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

    if (!clearPlot(p)) return say("Choose open ground 5–11 steps from camp");
    if (!cost(0, facility == null ? 40 : facilities[facility][2])) return;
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
  model.visible = false;
  if (!restoring) order(site);
  menu();
  say("Workers assigned • Right-click the site to add builders");
}
function workOn(site, dt) {
  site.progress = Math.min(
    1,
    site.progress + (dt * (learned(6) ? 1.35 : 1)) / 12,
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
  if (planet || won) return;
  if (pending()) return say("Complete construction before evolving");
  if (!learned(9)) return openPanel("Skills");
  if (!cost(60, 50)) return;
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
  if (legacy(1, 1)) addStock("insight", 6);
  run.log.push({ time: run.elapsed, skills: run.learned });
  run.age++;
  run.port = 0;
  run.done = [];
  run.learned = [];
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
      u.task = null;
      u.p.copy(point(Math.sin(i) * 3, Math.cos(i) * 3));
    });
    say("Lyra • Establish a new colony");
  } else {
    stage++;
    world(true);
    units.forEach((u) => {
      if (u.kind >= 2) u.kind = 1;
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
function select(next, site = null) {
  cancelMode();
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
    u.task = { route, index: 0, p: route[0] };
  });
  say("Scouting the coastline • Stop to end patrol");
}
function convert(from, to) {
  const candidates = sel.filter((u) => u.kind === from && !u.down);
  if (!candidates.length) return say("Resting units must recover first");
  if (to === 1 && !cost(10 * candidates.length, 0)) return;
  for (let u of candidates) {
    u.kind = to;
    u.shift = null;
    u.task = null;
    dress(u);
  }
  menu();
}
function describe(icon, title, label, fallback, paid, locked) {
  const k = ["Worker", "Guard", ...heroes[stage]].indexOf(title);
  const priceFor = {
    Worker: [15],
    Guard: [25],
    Training: [0, 30],
    Baskets: [0, 25],
    Build: [0, 40],
    Arm: [sel.filter((u) => !u.kind && !u.down).length * 10],
    Plant: [0, 0, 1],
    Evolve: [60, 50],
    Launch: [60, 50],
  };
  const [f = 0, w = 0, s = 0] = k > 1 ? [35] : priceFor[title] || [];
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
    ][k];
    text = [
      "Collect supplies, construct buildings and plant seeds. Arm a worker to turn them into a guard.",
      "Protect builders and battle guardians. Disarm to return to gathering.",
      "Your strongest fighter. Send this champion to lead the hunt. Becomes a guard next age.",
      `Carries ${harvest(3)} per trip, ${harvest(3) - harvest(0)} more than a worker. Can also fight. Becomes a guard next age.`,
    ][k];
    stats = [
      ["Health", 100],
      ["Damage/s", damage(k)],
    ];
    if (k === 0 || k === 3) stats.push(["Per trip", harvest(k)]);
    if (units.length >= 20) status = "Tribe full";
  } else {
    text =
      {
        Baskets:
          "All gatherers carry 4 more supplies per trip. Lasts through evolution.",
        Training:
          "Increases damage for every tribe member by 25%, including future recruits.",
        Build: `Place the ${houses[era()]} on clear ground 5–11 steps from camp. One worker takes 12 seconds. More builders finish faster.`,
        Plant: `Use a seed to grow a new deposit outside camp. Yields 48 ${resources[era()][1]} after 20 seconds.`,
        Gather: `Choose ${fallback}. Gatherers deliver supplies to camp and repeat automatically.`,
        Arm: "Spend 10 per available worker to train guards. Disarm for free to return to work.",
        Assist:
          "Send selected workers to the construction site. Progress pauses when all workers leave.",
        Explore: "Patrol the coast until given another order.",
        Rally:
          "Choose where new recruits assemble. You can also right-click the ground with this building selected.",
        Evolve: `Enter the age of ${ages[stage + 1]}. Buildings transform and stockpiles convert one-for-one. Heroes become guards.`,
        Launch:
          "Found a new colony on Lyra. Your tribe, stockpiles and upgrades travel with you. Production buildings travel with your colony.",
      }[title] || fallback;
    if (title === "Evolve" || title === "Launch") {
      category = "Age advancement";
      if (tech <= stage) status = "Build " + houses[stage];
      else if (!learned(9)) status = "Research " + chapter().final;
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
    ? `<span>${locked ? label : "Cost &nbsp; " + label}</span><strong class="${status && !locked ? "missing" : ""}">${locked ? "Complete" : status || "Available"}</strong>`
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
    (stage + 1) +
    "</small>" +
    ages[stage];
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
    b.disabled = !fn;
    b.onclick = () => {
      if (paused) return;
      cancelMode();
      fn();
      if (mode) b.classList.add("active");
    };
    if (panel === shop) {
      const description = document.createElement("span");
      description.textContent = tip;
      b.insertBefore(description, b.lastChild);
    }
    panel.append(b);
  }
  function target(name, msg) {
    return () => {
      mode = name;
      say(msg);
    };
  }
  function recruit(k) {
    const taken = k >= 2 && units.some((u) => u.kind === k);
    purchase(
      unit(k),
      ["Worker", "Guard", ...heroes[stage]][k],
      taken ? "Joined" : price([15, 25, 35, 35][k]),
      [
        "Train a worker",
        "Train a guard",
        "Recruit a champion",
        "Recruit a master gatherer",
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
    purchase(facilities[i][4], "Manage", "Industry", millStatus(i), () => {
      selectedMill = i;
      openPanel("Industry");
    });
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
      purchase(
        "gather",
        "Baskets",
        baskets ? "Learned" : price(25, "wood"),
        "Carry 4 more per trip",
        baskets
          ? null
          : () => {
              if (cost(0, 25)) {
                baskets = true;
                menu();
                say("All gatherers carry 4 more per trip");
              }
            },
      );
    } else if (building === lodge) {
      recruit(1);
      purchase(
        "training",
        "Training",
        training ? "Learned" : price(30, "wood"),
        "Increase attack by 25%",
        training
          ? null
          : () => {
              if (cost(0, 30)) {
                training = true;
                menu();
                say("Tribe attack increased by 25%");
              }
            },
      );
    } else if (building.name === houses[era()] && tech > era()) {
      recruit(2);
      recruit(3);
    } else {
      recruit(0);
      recruit(1);
    }
    action(
      "flag",
      "Rally",
      "Set point",
      "Set destination for new units",
      target("Rally", "Choose a rally point on land"),
    );
    if (
      !planet &&
      (building === camp || (building.name === houses[era()] && tech > era()))
    ) {
      purchase(
        stage === 3 ? "compass" : "unit" + (stage + 1) + "0",
        stage === 3 ? "Launch" : "Evolve",
        price(60) + " " + price(50, "wood"),
        "Advance your tribe",
        advance,
      );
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
  else if (workers.length && tech > era())
    purchase("house0", "Industry", "Build", "Production buildings", () =>
      openPanel("Industry"),
    );
  else if (workers.length)
    purchase(
      "house" + (stage + planet),
      "Build",
      tech > stage + planet ? "Built" : price(40, "wood"),
      houses[stage + planet],
      tech > stage + planet
        ? null
        : target(
            "Build",
            "Place the " + houses[stage + planet] + " on open ground near camp",
          ),
    );
  if (workers.length && (tech || seeds))
    purchase(
      "seed",
      "Plant",
      price(1, "seed"),
      "Grow " + resources[era()][1],
      () =>
        seeds
          ? target("Plant", "Choose clear grass")()
          : say("Deplete a deposit for seeds"),
    );
  action("compass", "Explore", "Patrol", "Scout the island perimeter", explore);
  if (workers.length && tech > 0)
    purchase(
      unit(1),
      "Arm",
      price(workers.filter((u) => !u.down).length * 10),
      "Turn selected workers into guards",
      () => convert(0, 1),
    );
  if (guards.length && !workers.length)
    action(unit(0), "Disarm", "Free", "Return guards to work", () =>
      convert(1, 0),
    );
  if (boss.hp && sel.some((u) => u.kind))
    action("training", "Attack", "Hunt", "Attack " + enemy(), () =>
      boss.hp ? order(boss) : say("No guardian here"),
    );
  action("stop", "Stop", "Halt", "End orders after delivering cargo", () => {
    for (let u of sel) {
      u.task = null;
      u.shift = null;
    }
  });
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
      jobs.find(
        (j) =>
          j.traveler && !j.done && near({ p: j.traveler.position }, 0.8, 0.9),
      ) ||
      field.find((n) => n.type && near(n, 1.25, 0.86)) ||
      units.find((u) => near(u, 0.9, 0.95)) ||
      field.find((n) => n.type && near(n, 0.55, 1.35)) ||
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
canvas.onpointercancel = () => {
  orbit = drag = null;
  $("#box").style.display = "none";
};
canvas.oncontextmenu = (e) => e.preventDefault();
canvas.onpointerdown = (e) => {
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
canvas.onpointermove = (e) => {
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
    e.pointerType !== "touch"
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
  adjust(0, 0, Math.pow(1.12, Math.sign(e.deltaY)));
  camera();
};
map.onclick = (e) => {
  let r = map.getBoundingClientRect();
  center
    .copy(
      point(
        ((e.clientX - r.left) / r.width) * 50 - 25,
        ((e.clientY - r.top) / r.height) * 50 - 25,
      ),
    )
    .clampLength(0, 23);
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
$("dialog button").onclick = () => $("dialog").close();
bindTip($("#help"), () => ({
  title: "Field guide",
  category: "Controls",
  text: "Review commands, camera controls and construction rules.",
}));
bindTip($("#pause"), () => ({
  title: paused ? "Resume" : "Pause",
  category: "Game • P",
  text: "Toggle simulation time.",
}));
$("#help").onclick = () => {
  if (!paused) pause();
  $("dialog").showModal();
};
$("dialog").onclose = () => {
  if (paused) pause();
};
onkeydown = (e) => {
  let k = e.key.toLowerCase();
  if (atlas.open) return;
  if (!paused && !transition.active && ["m", "j", "t"].includes(k))
    return openPanel({ m: "Globe", j: "Journal", t: "Skills" }[k]);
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
    else select([]);
  }
  if (k === "q") select([...units]);
  if (k === "i")
    select(
      units.filter((u) => !u.kind && !u.task && !u.down && u.shift == null),
    );
  if (k === "c") select([], camp);
  if (k === "g") $('#actions [data-command="Gather"]')?.click();
  if (k === " ") {
    e.preventDefault();
    resetView();
  }
  if (k === "p") pause();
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
    " for buildings and upgrades. Plant seeds to replenish building resources.",
  stats: [
    [resources[era()][0], food],
    [resources[era()][1], wood],
    ["Seeds", seeds],
  ],
}));
function hud() {
  html(
    "#stock",
    `<b>${picture("food", "Fruit")} ${food}</b><b>${picture("wood", "Wood")} ${wood}</b><b>${picture("seed", "Seeds")} ${seeds}</b><b>${picture("unit" + stage + "0", "Population")} ${units.length}/20</b>`,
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
              : u.task === boss
                ? "In combat"
                : u.task?.type
                  ? "Gathering " + u.task.type
                  : u.task?.route
                    ? "Exploring"
                    : u.task
                      ? "Moving"
                      : "Awaiting orders";
  html("#portrait", picture(portrait));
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
            ? ["Worker", "Guard", ...heroes[stage]][sel[0].kind]
            : sel.length + " units"),
  );
  html(
    "#quest",
    `<small>${place()[0]} · ${run.done.length}/5</small>${objective()}`,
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
    const title = n + " " + run.stores[i] + (staff ? " · " + staff + "/3" : "");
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
      enemy() +
        " • " +
        Math.ceil(boss.hp) +
        (warning.visible ? " • Retreat!" : " HP"),
    );
  for (const t of jobs) {
    if (t.done || !tech) continue;
    const paid = locationData().paid[t.index];
    const status = !paid
      ? amountText(t.fee)
      : mission() === "defend" && !guardNear(t)
        ? "Guard needed"
        : Math.floor(t.progress * 100) + "%";
    if (t.traveler)
      mark(
        { p: t.traveler.position },
        2,
        units.some((u) => u.task?.escort === t)
          ? "Escorting"
          : "Click to escort",
      );
    else mark(t, 2.55, t.label + " · " + status);
  }
  if (hover?.type === "deposit")
    mark(
      hover,
      2.5,
      chapter().goods[hover.index] +
        " · " +
        units.filter((u) => u.task === hover).length +
        "/3",
    );
  if (hover?.type === "ship") mark(hover, 3, chapter().craft + " · Globe");
  if (["food", "wood"].includes(hover?.type))
    mark(
      hover,
      hover.type === "wood" ? 3.6 : 1.6,
      hover.type === "wood"
        ? hover.growth < 1
          ? "Growing " + Math.floor(hover.growth * 100) + "%"
          : resources[era()][1] + " • " + hover.wood
        : "Gather " + resources[era()][0],
    );
  units.forEach((u) => {
    u.ring.visible = sel.includes(u);
    if (u.hp < 99) mark(u, 2.3, u.down ? "Resting" : "HP " + Math.ceil(u.hp));
  });
  $("#marks").innerHTML = marks;
  ctx.fillStyle = planet ? "#4e377a" : "#167d8d";
  ctx.fillRect(0, 0, 180, 180);
  function dot(p, c, r) {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(90 + p.x * 3.5, 90 + p.z * 3.5, r, 0, tau);
    ctx.fill();
  }
  dot(new V(), "#edcd82", 85);
  dot(
    new V(),
    ["#96bb59", "#be8a45", "#68ab78", "#576ed1", "#b988c8"][era()],
    80,
  );
  nodes.forEach((n) => dot(n.p, n.type === "wood" ? "#36774a" : "#fc9930", 3));
  for (const n of field) {
    if (specialty(n)) dot(n.p, colors[n.index], 6);
    if (n.type === "job") dot(n.p, n.done ? "#40ab54" : "#ffffa3", 6);
  }
  if (boss.hp) dot(boss.p, "#c62826", 5);
  dot(new V(), "#72492a", 6);
  units.forEach((u) => dot(u.p, "white", 2.5));
  ctx.strokeStyle = "white";
  ctx.save();
  ctx.translate(90 + center.x * 3.5, 90 + center.z * 3.5);
  ctx.rotate(-yaw);
  let w = cam.right * 3.5,
    h = ((cam.top - cam.bottom) * 1.75) / Math.sin(pitch);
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
  if (paused || transition.active) return;
  if (won) return openPanel("Journal");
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
    selectedMill = 1;
    return openPanel("Industry");
  }
  if (!complete()) return openPanel("Journal");
  if (run.done.length < 5) return openPanel("Globe");
  if (!learned(9)) return openPanel("Skills");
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
ready = true;
let last = performance.now();
function frame(now) {
  let dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  if (atlas.open) {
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
  if (!paused) {
    time += dt;
    for (let u of units)
      for (let v of units) {
        if (u === v) continue;
        let gap = dist(u.p, v.p);
        if (u.task?.type && !u.load) continue;
        if (gap < 1.15 && gap > 0.001)
          u.p.addScaledVector(
            u.p.clone().sub(v.p),
            (Math.min(dt * 2, 0.15) * (1.15 - gap)) / gap,
          );
      }
    units.forEach((u) => step(u, dt));
    forest(dt);
    fieldTick(dt);
    manufacture(dt);
    if (run.elapsed - lastSave > 12) saveGame();
    flames.forEach((m, i) => {
      m.scale.y = 0.62 + 0.25 * Math.sin(time * 11 + i * 4);
      m.rotation.z = 0.22 * Math.cos(time * 9 + i);
    });
    boss.g.rotation.y = 0.27 * Math.sin(time);
    boss.g.scale.y = 1 + 0.04 * Math.sin(time * 4);
  }
  if (pointer && !orbit) updateHover(pointer);
  hud();
  renderer.render(scene, cam);
  outline(
    renderer,
    scene,
    cam,
    hover?.traveler?.visible ? hover.traveler : hover?.g,
  );
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
