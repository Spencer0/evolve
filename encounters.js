import { group, part, scene, tau } from "./art";
import { Vector3 } from "three";
const species = [
  "Reef snapper",
  "Tundra wolf",
  "Crawler",
  "Arc drone",
  "Bloom stalker",
];
export const specialists = [
  "Pathfinder",
  "Storm caller",
  "Mechanist",
  "Phase dancer",
  "Spore keeper",
];
export const talents = [
  "Marks targets at long range",
  "Casts chain lightning",
  "Repairs camp while nearby",
  "Evades half of each hit",
  "Heals the entire squad nearby",
];
export const names =
  "Kiri Tavi Rook Lumi Puck Rio Fern Sage Nyx Ember Ash Finn Gale Kit Moss Leaf Jun Reed Rowan Wren Dawn Iris Clover Cove Maple Robin Basil Opal Jet Cedar Brook Bay Solace Gem Sun Echo Teal Lark Breeze Cedar".split(
    " ",
  );
export const traits = [
  "Swift • +12% speed",
  "Hardy • −12% injury",
  "Bold • +12% damage",
  "Deft • +20% gathering",
];
export const hero = (u) => u.kind === 2 || u.kind === 3;
export const level = (u) => Math.min(8, 1 + Math.floor((u.xp || 0) / 4));
export const fighter = (u) => u.kind > 0 && u.kind !== 5;
export const range = (u, a) =>
  u.kind === 4 ? 8 : u.kind === 6 ? [9, 6, 4, 3, 6][a] : u.kind === 3 ? 5 : 2.5;
export const roles = (a, h) => [
  "Worker",
  "Guard",
  ...h,
  "Ranger",
  "Mender",
  specialists[a],
];
// Food cost per recruit. Heroes are a major investment.
export const prices = [60, 110, 300, 300, 200, 220, 320];
export const dropNames = [
  "Sunstone",
  "Tide heart",
  "Frost rose",
  "Mirror fang",
  "Winter star",
  "Ash pearl",
  "Cinder crown",
  "North star",
  "Halo",
  "Moon bloom",
  "Twin dawn",
  "First light",
];
export function badge(u) {
  if (u.kind === 1)
    part(u.body, 0x4484ea, -0.46, 0.7, 0.34, 0.32, 0.42, 0.1, 4);
  if (u.kind === 4)
    for (const j of [-1, 1])
      part(u.body, 0x37b6a1, j * 0.3, 1.86, 0, 0.115, 0.38, 0.1, 4).rotation.z =
        -j * 0.6;
  if (u.kind === 5) {
    for (let j = 0; j < 8; j++)
      part(
        u.body,
        0xb8ff92,
        0.42 * Math.cos((j * tau) / 8),
        2,
        0.42 * Math.sin((j * tau) / 8),
        0.11,
      );
    part(u.body, 0xfffaf1, 0, 0.69, -0.3, 0.45, 0.53, 0.17);
  }
  if (u.kind === 6)
    for (let j of [-1, 1])
      part(
        u.body,
        0xf79955,
        j * 0.48,
        0.94,
        -0.25,
        0.31,
        0.72,
        0.15,
        4,
      ).rotation.z = -j * 0.57;
}
function critter(a, elite) {
  let g = group(scene),
    body = group(g),
    c = [0xca4157, 0x566490, 0x84463a, 0x6e3fa6, 0xb53495][a];
  part(body, c, 0, 0.68, 0, 0.64, 0.46, 0.75, a === 2 ? 3 : 0);
  part(body, 0x352733, 0, 0.87, 0.43, 0.52, 0.36, 0.42);
  for (let s of [-1, 1]) {
    part(body, 0xffcd47, s * 0.19, 0.95, 0.8, 0.115, 0.075, 0.085);
    part(body, c, s * 0.4, 1.16, 0.28, 0.22, a === 1 ? 0.45 : 0.26, 0.23, 2);
    for (let j of [-1, 1])
      part(
        body,
        c,
        0.58 * s,
        0.38,
        j * 0.38,
        0.22,
        0.4,
        0.19,
        a >= 3 ? 4 : 0,
      ).rotation.z = s * 0.38;
    if (a === 0) part(body, 0xed6743, s * 0.74, 0.76, 0.65, 0.34);
    if (a >= 3) part(body, 0x6efffd, s * 0.83, 1, 0, 0.65, 0.18, 0.35, 4);
  }
  if (elite) {
    g.scale.setScalar(1.6);
    part(body, 0xffc455, 0, 1.67, 0, 0.34, 0.47, 0.34, 4);
  }
  return { g, body };
}
const d = (a, b) => a.p.distanceTo(b.p);
const nearest = (list, origin, r) => {
  let best;
  for (let x of list) {
    let gap = d(x, origin);
    if (gap <= r) {
      r = gap;
      best = x;
    }
  }
  return best;
};
export function encounter(env) {
  let mobs = [],
    shots = [],
    flashes = [],
    zones = [],
    engaged = false,
    shake = 0;
  const { point, ring, say, sound, add, hit, move, drop } = env;
  const core = { p: point(0, 0) };
  const active = () => mobs.filter((x) => x.hp > 0);
  function spawn(p, raid = false, elite = false) {
    const a = env.age;
    const m = {
      ...critter(a, elite),
      type: "foe",
      label: elite ? "Wild sovereign" : species[a],
      raid,
      elite,
      home: p.clone(),
      cool: 1,
      max: Math.round((elite ? 390 : 54) * (a + 1) * env.factor),
    };
    m.hp = m.max;
    m.p = m.g.position;
    m.p.copy(p);
    mobs.push(m);
    return m;
  }
  function wave(target, count = 2) {
    for (let i = 0; i < count; i++) {
      let v =
        target.p.length() > 1
          ? target.p.clone().normalize().multiplyScalar(-7).add(target.p)
          : point(
              Math.cos(i + env.run.elapsed) * 19,
              Math.sin(i + env.run.elapsed) * 19,
            );
      v.x += i * 0.9;
      let m = spawn(v, true);
      m.guard = target === core || target === env.boss ? null : target;
    }
    say(
      target === core
        ? "Raid approaching • Protect the camp"
        : "Ambush • Send an escort",
    );
    sound("alarm");
  }
  function reset() {
    for (let x of [...shots, ...mobs, ...zones, ...flashes])
      x.g.removeFromParent();
    shots = [];
    mobs = [];
    flashes = [];
    zones = [];
    engaged = false;
    shake = 0;
    let data = env.data;
    data.integrity ??= 350;
    data.nextRaid ??= 110;
    if (data.hostiles) {
      for (let s of data.hostiles) {
        const m = spawn(point(s.x, s.z), s.raid, s.elite);
        m.hp = s.hp;
        m.guard = env.jobs[s.job];
      }
    } else if (env.run.port && !env.secured) {
      const n = env.deposits.at(-1);
      spawn(n.p.clone().add(point(2, 1)));
      spawn(point(-17, 5));
    }
  }
  function pack() {
    env.data.hostiles = active().map((m) => ({
      x: m.p.x,
      z: m.p.z,
      hp: m.hp,
      raid: m.raid,
      elite: m.elite,
      job: m.guard?.index,
    }));
  }
  function flash(p, amount, color = 0xffdf95) {
    let g = part(scene, color, p.x, 1.7, p.z, 0.32, 0.5, 0.32, 4);
    flashes.push({ g, t: 0.44, amount, p: g.position });
  }
  function shot(from, to, amount, ally) {
    const g = part(
      scene,
      ally ? 0x80ffec : 0xff572a,
      from.p.x,
      1.1,
      from.p.z,
      0.16,
      0.16,
      0.25,
      4,
    );
    shots.push({
      g,
      source: from,
      start: from.p.clone(),
      to,
      end: to.p.clone(),
      amount,
      ally,
      t: 0,
    });
  }
  function take(m, amount, u) {
    if (m.hp <= 0) return;
    m.hp = Math.max(0, m.hp - amount);
    flash(m.p, Math.ceil(amount));
    m.blink = 0.18;
    if (u?.gear?.Weapon === "sap") u.hp = Math.min(100, u.hp + amount * 0.18);
    if (m.hp) return;
    m.g.visible = false;
    sound("win");
    env.run.kills = (env.run.kills || 0) + 1;
    for (const v of env.units)
      if (hero(v) && !v.down && d(v, m) < 14)
        v.xp = (v.xp || 0) + (m === env.boss ? 5 : 1);
    if (m === env.boss) {
      drop();
      return;
    }
    add("food", m.elite ? 100 : 15);
    add("a", m.elite ? 24 : 4);
    if (m.elite) {
      env.data.elite = true;
      add("sap", 1);
      say("Sovereign defeated • Bloodleaf earned");
    }
  }
  function shock(p, r, amount) {
    for (let u of env.units)
      if (!u.down && u.p.distanceTo(p) <= r) {
        hit(u, amount);
        u.p
          .addScaledVector(u.p.clone().sub(p).normalize(), 0.65)
          .clampLength(0, 23);
        shake = 0.2;
      }
    sound("hit");
  }
  function zone(p, r, amount, label) {
    const g = ring(scene, 1, 0xff4426);
    g.scale.setScalar(r);
    g.position.copy(p);
    g.position.y = 0.18;
    zones.push({ g, p: p.clone(), r, amount, label, t: 2 });
  }
  function guardian(dt, alive) {
    const b = env.boss;
    if (!b.hp || !env.jobs.every((t) => t.done)) return;
    const target = nearest(alive, b, 9);
    if (!target) {
      if (engaged) {
        b.quiet = (b.quiet || 0) + dt;
        if (b.quiet > 6) b.hp = Math.min(b.max, b.hp + dt * b.max * 0.025);
      }
      return;
    }
    b.quiet = 0;
    engaged = true;
    const phase = b.hp / b.max <= 0.33 ? 3 : b.hp / b.max <= 0.66 ? 2 : 1;
    if (b.phase !== phase) {
      if (phase > 1) wave(b, phase - 1);
      b.phase = phase;
      say(env.enemy + " • Phase " + phase);
      sound("alarm");
    }
    b.g.rotation.y = Math.atan2(target.p.x - b.p.x, target.p.z - b.p.z);
    b.cool = (b.cool ?? 2) - dt;
    if (b.cool <= 0) {
      b.cool = 6.8 - phase * 0.85;
      const pattern = ((b.turn || 0) + env.age + env.run.port) % 3;
      b.turn = (b.turn || 0) + 1;
      const damage = (24 + env.age * 3 + phase * 4) * env.factor;
      if (pattern === 0) zone(b.p, 4.5, damage, "Shockwave");
      if (pattern === 1) {
        for (let i = -1; i <= 1; i++)
          zone(target.p.clone().add(point(i * 2.7, 0)), 1.55, damage, "Rift");
      }
      if (pattern === 2)
        for (let u of alive.filter((u) => d(u, b) < 10).slice(0, phase + 2))
          shot(b, u, damage * 0.8, false);
      b.swing = 0.68;
    }
    b.swing = Math.max(0, (b.swing || 0) - dt);
    b.g.rotation.x = Math.sin(b.swing * 5) * 0.35;
  }
  function tick(dt) {
    const a = env.age,
      data = env.data;
    const alive = env.units.filter((u) => !u.down);
    if (!alive.length) {
      env.fail("The whole party fell");
      return;
    }
    const storm = env.weather;
    if (env.run.port && !env.secured) {
      data.nextRaid -= dt;
      if (data.nextRaid <= 0) {
        wave(core, env.run.challenge ? 4 : 2);
        data.nextRaid = env.run.challenge ? 62 : 135;
      }
      if (
        storm &&
        a === 3 &&
        !env.run.learned.includes(5) &&
        Math.floor(env.run.elapsed / 10) !==
          Math.floor((env.run.elapsed - dt) / 10)
      ) {
        const u = alive.find((u) => u.p.length() > 10);
        if (u) zone(u.p, 2, 16, "Plasma");
      }
    }
    guardian(dt, alive);
    const hostiles = active();
    for (let m of hostiles) {
      m.cool -= dt;
      const prey = nearest(alive, m, m.raid ? 8 : 4);
      const goal = prey || m.guard || core;
      const destination =
        prey || m.raid
          ? goal.p
          : m.home
              .clone()
              .add(
                point(
                  Math.sin(env.run.elapsed * 0.52) * 2,
                  Math.cos(env.run.elapsed * 0.41) * 2,
                ),
              );
      let delta = destination.clone().sub(m.p);
      if ((!prey && !m.raid) || delta.length() > (a >= 3 && prey ? 4 : 1.7)) {
        move(m, destination, dt * (m.raid ? 1.8 : 1.16));
      } else if (m.cool <= 0) {
        m.cool = m.elite ? 1 : 1.65;
        if (prey) {
          const amount = (m.elite ? 25 : 11) * env.factor;
          if (a >= 3) shot(m, prey, amount, false);
          else hit(prey, amount);
        } else if (!m.guard) {
          data.integrity = Math.max(0, data.integrity - 18 * env.factor);
          if (data.integrity <= 0) return env.fail("The camp was overrun");
        }
      }
      m.g.rotation.y = Math.atan2(delta.x, delta.z);
      m.body.position.y =
        (a >= 3 ? 0.55 : 0) +
        0.12 * Math.abs(Math.sin(env.run.elapsed * 7 + m.g.id));
      m.body.rotation.x = m.cool > 1.36 ? -0.52 : 0;
      m.blink = Math.max(0, (m.blink || 0) - dt);
      m.body.rotation.z = m.blink * 2;
    }
    for (let u of alive) {
      if (u.down) continue;
      u.strike = Math.max(0, (u.strike || 0) - dt);
      u.special = Math.max(0, (u.special || 0) - dt);
      u.blink = Math.max(0, (u.blink || 0) - dt);
      if (u.kind === 6 && a === 2 && u.p.length() < 6)
        data.integrity = Math.min(350, data.integrity + dt * 7);
      if (u.kind === 5 || (u.kind === 6 && a === 4)) {
        for (let v of alive)
          if (!v.down && d(u, v) < 6 && v.hp < 100)
            v.hp = Math.min(
              100,
              v.hp +
                dt *
                  (u.kind === 5
                    ? a === 3 && env.run.learned.includes(4)
                      ? 12
                      : 6
                    : 3),
            );
      }
      if (u.strike || u.kind === 5) continue;
      const reach = range(u, a);
      let m = u.task === env.boss || u.task?.type === "foe" ? u.task : null;
      if (!m || m.hp <= 0 || d(u, m) > reach + 0.72) {
        m =
          fighter(u) && u.stance !== "passive"
            ? nearest(active(), u, reach + 0.45)
            : null;
      }
      if (!m || m.hp <= 0) continue;
      u.strike = 0.94;
      u.g.rotation.y = Math.atan2(m.p.x - u.p.x, m.p.z - u.p.z);
      const amount = env.damage(u) * 0.94;
      if (reach > 3) shot(u, m, amount, true);
      else take(m, amount, u);
      if (u.gear?.Weapon === "wave" || (u.kind === 6 && a === 1))
        for (let other of active())
          if (other !== m && d(other, m) < 4) take(other, amount * 0.46, u);
      sound("hit");
    }
    for (let s of shots) {
      s.t = Math.min(1, s.t + dt * 1.35);
      s.g.position.lerpVectors(s.start, s.ally ? s.to.p : s.end, s.t);
      s.g.position.y = 1.1 + Math.sin(s.t * Math.PI) * 1.25;
      if (s.t === 1) {
        if (s.ally) take(s.to, s.amount, s.source);
        else shock(s.end, 1.28, s.amount);
        s.g.removeFromParent();
      }
    }
    shots = shots.filter((s) => s.t < 1);
    for (let z of zones) {
      z.t -= dt;
      z.g.position.y = 0.21 + 0.05 * Math.sin(z.t * 13);
      if (z.t <= 0) {
        shock(z.p, z.r, z.amount);
        z.g.removeFromParent();
      }
    }
    zones = zones.filter((z) => z.t > 0);
    for (let f of flashes) {
      f.t -= dt;
      f.p.y += dt * 2.5;
      f.g.scale.multiplyScalar(1 - dt * 3);
      if (f.t <= 0) f.g.removeFromParent();
    }
    flashes = flashes.filter((f) => f.t > 0);
    shake = Math.max(0, shake - dt);
    if (env.secured)
      for (let m of active())
        if (m.raid && !m.elite && !m.guard) m.raid = false;
    if (!active().some((m) => m.raid))
      data.integrity = Math.min(350, data.integrity + dt * 1.3);
  }
  return {
    reset,
    tick,
    pack,
    spawn,
    wave,
    flash,
    active,
    get zones() {
      return zones;
    },
    get flashes() {
      return flashes;
    },
    get shake() {
      return shake;
    },
    get battle() {
      return (engaged && env.boss.hp > 0) || active().some((m) => m.raid);
    },
    get core() {
      return core;
    },
  };
}
