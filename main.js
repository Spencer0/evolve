import { tip as bindTip, hideTip, refreshTip } from "./tips";
import { transition } from "./transition";
import { outline } from "./outline";
import "./style.css";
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
  mammoth,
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
const era = () => stage + planet;
const resources = [
  ["Fruit", "Wood", "Sunleaf Jungle"],
  ["Berries", "Hardwood", "Amber Highlands"],
  ["Grain", "Copper", "River Plains"],
  ["Spores", "Prism", "Prism Coast"],
  ["Nectar", "Aether", "Lyra"],
];
const harvest = (k) => (k === 3 ? 14 : 6) + (baskets ? 4 : 0) + stage * 2;
const damage = (k) => [3, 17, 32, 20][k] * (training ? 1.25 : 1) * (stage + 1);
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
}
function world(transform = false) {
  const previous = transform ? nodes : null;
  const oldBoss = boss;

  hover = null;
  for (let n of [...nodes, camp, lodge]) n.g?.removeFromParent();
  terrain?.removeFromParent();
  fire?.removeFromParent();
  boss?.g.removeFromParent();
  sites.forEach((s) => s.g.removeFromParent());
  nodes = [];
  if (!transform) sites = [];
  flames = [];
  let land = island(planet, era());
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
  if (transform) {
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
      node(x, z, i % 6 ? "wood" : "food", 0.8 + rand() * 0.66);
    }
  }
  for (let i = 0; i < 65; i++) {
    let a = rand() * tau,
      r = 14 + rand() * 10;
    part(land, 0x879394, r * Math.sin(a), 0, r * Math.cos(a), 1, rand() * 2, 1);
  }
  for (const home of structures()) {
    let g = group(scene);
    if (home === lodge) g.scale.setScalar(0.74);
    hut(
      g,
      home === camp ? 0 : home === lodge ? 1 : houses.indexOf(home.name) + 1,
      era(),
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
  mammoth(g);
  boss = {
    g,
    p: g.position,
    hp: planet ? 600 : 320,
    max: planet ? 600 : 320,
    type: "boss",
  };
  if (transform) {
    boss.hp = oldBoss.hp;
    boss.g.visible = boss.hp > 0;
    for (let u of units) {
      const t = u.task;
      if (t === oldBoss) u.task = boss;
      else if (t?.type)
        u.task = nodes.find((n) => dist(t.p, n.p) < 0.001) || null;
    }
  }
  center.set(0, 0, 0);
  camera();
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
  if (t.type === "site") group = group.filter((u) => !u.kind && !u.down);
  else if (t.type && t !== boss) group = group.filter(canGather);
  if (t.type === "wood" && (t.growth < 1 || t.fall))
    return say("Wait for growth to finish");
  if (!group.length) {
    say("Select a worker to gather or a unit to command");
    return;
  }
  group.forEach((u, i) => {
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
  if (u.down) {
    u.hp += dt * 12;
    if (u.hp >= 100) {
      u.down = false;
      u.hp = 100;
      u.g.rotation.z = 0;
    }
    return;
  }
  if (u.p.length() < 5) u.hp = Math.min(100, u.hp + dt * 6);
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
      stop = u.load ? 2.2 : t?.type ? 0.45 : 0.08;
    if (d > stop) {
      walking = true;
      let dir = target.clone().sub(u.p).normalize();
      u.g.rotation.y = Math.atan2(dir.x, dir.z);
      u.p.addScaledVector(
        dir,
        Math.min(d - stop + 0.01, dt * (3.1 + stage * 0.42)),
      );
    } else if (u.load) {
      if (u.load === "wood") wood += u.amount;
      else food += u.amount;
      let tag = document.createElement("span"),
        pos = project(u.p, 2);
      tag.className = "gain";
      tag.style.left = pos.x + "px";
      tag.style.top = pos.y + "px";
      tag.innerHTML = "+" + u.amount + picture(u.load, u.load);
      $("#gains").append(tag);
      setTimeout(() => tag.remove(), 1000);
      u.load = null;
      u.cargo.removeFromParent();
    } else if (t === boss) {
      working = true;
      boss.hp = Math.max(0, boss.hp - dt * damage(u.kind));
      u.hp -= dt * [22, 10, 7, 8][u.kind];
      if (u.hp <= 0) {
        u.down = true;
        u.g.rotation.z = 1.5;
        u.task = null;
        u.p.copy(point(rand() * 4 - 2, 3));
      }
      if (!boss.hp) {
        boss.g.visible = false;
        food += 50;
        say("Mammoth defeated • +50 " + resources[era()][0]);
      }
    } else if (t.type === "site") {
      working = true;
      workOn(t, dt);
    } else if (t.type) {
      working = true;
      u.wait += dt;
      if (u.wait > 1.55) {
        u.wait = 0;
        u.load = t.type;
        u.amount = harvest(u.kind);
        if (t.type === "wood") {
          u.amount = Math.min(u.amount, t.wood);
          t.wood -= u.amount;
          if (!t.wood) {
            t.fall = 0.001;
            seeds++;
            if (hover === t) hover = null;
            say(resources[era()][1] + " depleted • +1 seed");
          }
        }
        u.cargo = part(
          u.g,
          t.type === "food" ? 0xff4115 : 0x99512c,
          0,
          1,
          -0.55,
          0.34,
          0.42,
          0.34,
        );
      }
    } else if (t.route) {
      t.index = (t.index + 1) % t.route.length;
      t.p = t.route[t.index];
    } else u.task = null;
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
  if (k >= 2 && tech <= stage)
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
function build(p) {
  if (pending() || tech > stage + planet) return;
  if (!sel.some((u) => !u.kind && !u.down))
    return say("Select an available worker");
  if (planet && boss.hp) return say("Defeat the guardian first");
  if (
    p.length() < 4.7 ||
    p.length() > 11 ||
    [...nodes, ...sites].some((n) => dist(n.p, p) < 2.65)
  )
    return say("Choose open ground 5–11 steps from camp");
  if (!cost(0, 40)) return;
  let g = group(scene, p.x, 0, p.z);
  let model = group(g),
    scaffold = group(g);
  hut(model, stage + planet + 1, era());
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
    name: houses[stage + planet],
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
  order(site);
  menu();
  say("Workers assigned • Right-click the site to add builders");
}
function workOn(site, dt) {
  site.progress = Math.min(1, site.progress + dt / 12);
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
  tech++;
  for (let u of units) if (u.task === site) u.task = null;
  menu();
  say(site.name + " complete • Select it to recruit");
  if (planet) {
    won = true;
    say("Beacon online • Two worlds united!");
  }
}
function advance() {
  if (won) return say("Both colonies are thriving");
  if (tech <= stage)
    return say("Build the " + houses[stage + planet] + " first");
  if ((stage === 1 || planet) && boss.hp) {
    center.copy(boss.p);
    camera();
    return say("Defeat the mammoth first");
  }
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
  if (stage === 3) {
    planet = 1;
    building = camp;
    camp.rally = lodge.rally = null;
    world();
    units.forEach((u, i) => {
      u.task = null;
      u.p.copy(point(Math.sin(i) * 3, Math.cos(i) * 3));
    });
    say("Welcome to Lyra • Defeat its guardian and build a beacon");
  } else {
    stage++;
    world(true);
    units.forEach((u) => {
      if (u.kind >= 2) u.kind = 1;
      dress(u);
    });
    say("Welcome to the age of " + ages[stage]);
  }
  resetView();
  menu();
  hud();
}
function cancelMode() {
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
      "Protect the tribe and hunt the mammoth. Disarm to return to gathering.",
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
          "Found a new colony on Lyra. Your tribe, stockpiles and upgrades travel with you. Buildings stay on Earth.",
      }[title] || fallback;
    if (title === "Evolve" || title === "Launch") {
      category = "Age advancement";
      if (tech <= stage) status = "Build " + houses[stage];
      else if (stage === 1 && boss.hp) status = "Defeat mammoth";
    }
    if (title === "Build" && planet && boss.hp) status = "Defeat guardian";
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
    } else if (building === sites.at(-1) && tech > stage) {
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
      (building === camp || (building === sites.at(-1) && tech > stage))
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
  if (workers.length)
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
  if (workers.length)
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
  if (sel.some((u) => u.kind))
    action("training", "Attack", "Hunt", "Hunt the mammoth", () =>
      boss.hp ? order(boss) : say("Mammoth defeated"),
    );
  action("stop", "Stop", "Halt", "End orders after delivering cargo", () => {
    for (let u of sel) u.task = null;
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
      units.find((u) => near(u, 0.9, 0.95)) ||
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
  if (mode === "Build") return build(p);
  if (mode === "Gather" && (!t?.type || t === boss))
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
    "<small>◆ &nbsp; " +
      (won ? "VICTORY" : "NEXT GOAL") +
      "</small>" +
      (won
        ? "Two worlds united"
        : planet && boss.hp
          ? "Defeat the guardian to the north"
          : pending()
            ? "Finish " +
              pending().name +
              " • " +
              Math.floor(pending().progress * 100) +
              "%"
            : tech <= stage + planet
              ? "Build a " +
                houses[stage + planet] +
                " • " +
                Math.min(wood, 40) +
                "/40 " +
                resources[era()][1]
              : stage === 1 && boss.hp
                ? "Hunt the northern mammoth"
                : stage === 3
                  ? "Camp • Launch to Lyra"
                  : "Camp • Evolve into " + ages[stage + 1]),
  );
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
    mark(hover, hover === lodge ? 3 : 4, hover.name);
  if (boss.hp) mark(boss, 3.6, "Mammoth • " + Math.ceil(boss.hp) + " HP");
  if (hover?.type && hover !== boss && hover !== site)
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
let last = performance.now();
function frame(now) {
  let dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  if (transition.active) {
    transition.frame(now);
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
  outline(renderer, scene, cam, hover?.g);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
