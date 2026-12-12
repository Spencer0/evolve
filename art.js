import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
export const scene = new T.Scene(),
  V = T.Vector3,
  tau = Math.PI * 2;
let seed = 42;
export const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export function group(parent, x = 0, y = 0, z = 0) {
  let g = new T.Group();
  parent.add(g);
  g.position.set(x, y, z);
  return g;
}
const shapes = [
  new T.DodecahedronGeometry(),
  new T.CylinderGeometry(1, 1, 2, 10),
  new T.CylinderGeometry(0.07, 1, 2, 9),
  new T.BoxGeometry(2, 2, 2),
  new T.OctahedronGeometry(),
];
const mats = {};
export function part(g, c, x, y, z, w, h = w, d = w, k = 0) {
  let m = new T.Mesh(
    shapes[k],
    (mats[c] ??= new T.MeshStandardMaterial({
      color: c,
      flatShading: true,
      roughness: 1,
    })),
  );
  g.add(m);
  m.position.set(x, y, z);
  m.scale.set(w, h, d);
  m.castShadow = m.receiveShadow = true;
  return m;
}
export function bake(g) {
  g.updateMatrixWorld(true);
  let list = [];
  g.traverse((o) => {
    if (!o.isMesh) return;
    let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    geo.applyMatrix4(o.matrixWorld);
    let colors = new Float32Array(geo.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3)
      o.material.color.toArray(colors, i);
    geo.setAttribute("color", new T.BufferAttribute(colors, 3));
    list.push(geo);
  });
  let m = new T.Mesh(
    mergeGeometries(list),
    new T.MeshStandardMaterial({ vertexColors: true, flatShading: true }),
  );
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
  g.removeFromParent();
  return m;
}
let alien = false;
const bark = 0x955032,
  gold = 0xffbf32,
  dark = 0x321c26;
function fronds(g, y, r, n) {
  for (let i = 0; i < n; i++) {
    let p = group(g, 0, y, 0);
    p.rotation.y = (i * tau) / n + y;
    let c = (
      alien ? [0x8336bd, 0xee63bb, 0x575bdb] : [0x229449, 0x79bf27, 0x37ac39]
    )[i % 3];
    part(
      p,
      c,
      0,
      0.16 * r,
      0.38 * r,
      0.23 * r,
      0.12 * r,
      0.56 * r,
      4,
    ).rotation.x = -0.41;
    part(
      p,
      c,
      0,
      0.18 * r,
      0.83 * r,
      0.21 * r,
      0.085 * r,
      0.37 * r,
      4,
    ).rotation.x = 0.57;
  }
}
export function plant(g, type, s = 1) {
  g.scale.setScalar(s);
  if (type === "wood") {
    for (let i = 0; i < 5; i++)
      part(
        g,
        i % 2 ? bark : 0xba7040,
        0.03 * i,
        i * 0.49 + 0.24,
        0,
        0.3 - i * 0.024,
        0.28,
        0.3 - i * 0.024,
        1,
      );
    fronds(g, 2.3, 1.65, 8);
    fronds(g, 2.78, 1.1, 6);
    for (let i = -1; i < 2; i++) part(g, 0x854323, i * 0.23, 2.3, 0.28, 0.22);
  } else {
    fronds(g, 0.08, 1, 9);
    for (let i = 0; i < 8; i++) {
      let x = Math.sin(i * 3) * 0.56,
        z = Math.cos(i * 3) * 0.56,
        y = 0.55 + rand() * 0.45;
      part(g, alien ? 0x43fafa : 0xff4224, x, y, z, 0.29, 0.34, 0.29);
      part(g, 0x649717, x, y + 0.3, z, 0.15, 0.09, 0.14);
    }
  }
}
export function island(other) {
  alien = other;
  let g = group(scene);
  scene.background = new T.Color(other ? 0x433687 : 0x29baca);
  for (let [r, y, c] of [
    [29, -0.55, other ? 0x744ab3 : 0x60e4df],
    [26, -0.4, 0xffdf91],
    [24, -0.25, other ? 0xb087cf : 0x97c840],
  ]) {
    let m = part(g, c, 0, y - 0.8, 0, r, 0.8, r, 1);
    m.geometry = new T.CylinderGeometry(1, 1.04, 2, 64);
  }
  let ground = part(
    g,
    other ? 0xae86cd : 0x98cb44,
    0,
    -0.21,
    0,
    23.8,
    0.2,
    23.8,
    1,
  );
  ground.geometry = new T.CylinderGeometry(1, 1, 2, 64);
  for (let i = 0; i < 900; i++) {
    let a = rand() * tau,
      r = Math.sqrt(rand()) * 33,
      x = Math.sin(a) * r,
      z = Math.cos(a) * r;
    if (r > 25.9) {
      part(g, 0xbaffff, x, -0.52, z, 0.1 + rand(), 0.02, 0.08, 4);
      continue;
    }
    if (r > 23) continue;
    part(
      g,
      other ? 0xbd94db : rand() < 0.5 ? 0xaad74a : 0x80bd44,
      x,
      -0.03,
      z,
      0.5 + rand(),
      0.05,
      0.6,
      1,
    );
    if (r > 4.6 && rand() < 0.65) {
      for (let j = -1; j <= 1; j++)
        part(
          g,
          other ? 0x694988 : 0x609e31,
          x + j * 0.1,
          0.13,
          z,
          0.06,
          0.12 + rand() * 0.18,
          0.05,
          4,
        ).rotation.z = -j * 0.42;
      if (rand() < 0.22)
        part(g, rand() < 0.5 ? gold : 0xfff1bf, x, 0.33, z, 0.115);
    }
  }
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 21; j++) {
      let a = (i * tau) / 5 + 0.36,
        r = j * 0.61;
      part(
        g,
        other ? 0xe5b2e1 : 0xe3be69,
        Math.sin(a) * r + Math.sin(j * 0.38),
        0.019,
        Math.cos(a) * r,
        1.15 + rand() * 0.35,
        0.015,
        1.16,
        1,
      );
    }
  part(g, other ? 0xe5b2e1 : 0xe3be69, 0, 0.027, 0, 4.8, 0.022, 4.4, 1);
  for (let i = 0; i < 90; i++) {
    let a = rand() * tau,
      r = rand() * 4.7;
    part(
      g,
      0xffdc8b,
      r * Math.sin(a),
      0.05,
      r * Math.cos(a),
      0.07 + rand() * 0.16,
      0.015,
      0.09,
    );
  }
  return g;
}
export function hut(g, k) {
  part(g, bark, 0, 0.8, 0, 1.18, 0.8, 1.18, 1);
  for (let i = 0; i < 12; i++) {
    let p = group(g);
    p.rotation.y = (i * tau) / 12;
    part(p, 0xd98c47, 0, 0.76, 1.13, 0.09, 0.76, 0.09, 1);
  }
  part(g, dark, 0, 0.62, 1.14, 0.47, 0.62, 0.12, 3);
  for (let j = 0; j < 3; j++)
    part(
      g,
      [
        [0xe08222, gold, 0xffdf66],
        [0x117a73, 0x28bb92, 0x98de67],
        [0xb43d2f, 0xf26032, gold],
        [0x47468a, 0x898dfc, 0x59fff7],
      ][k % 4][j],
      0,
      2 + j * 0.35,
      0,
      1.86 - j * 0.38,
      0.73,
      1.86 - j * 0.38,
      2,
    );
  part(g, bark, 0, 3, 0, 0.056, 0.82, 0.056, 1);
  part(g, 0xff442d, 0.45, 3.58, 0, 0.48, 0.24, 0.05, 3);
}
export function character(g, stage, kind) {
  let fur = [0x73351f, 0x41303a, 0xb56541, 0x51d6c7][stage],
    skin = [0xffbb76, 0xcb946c, 0xffbd84, 0x86ffe6][stage],
    cloth = [0xe44927, 0x4694ff, gold, 0xf050bc][kind];
  let body = group(g),
    legs = [];
  body.scale.setScalar((1 + stage * 0.1) * (kind >= 2 ? 1.21 : 1));
  part(body, stage >= 2 ? cloth : fur, 0, 0.62, 0, 0.39, 0.49, 0.32);
  part(body, cloth, 0, 0.87, 0, 0.43, 0.11, 0.37, 1);
  part(body, fur, 0, 1.25, 0, 0.59, 0.58, 0.53);
  part(body, skin, 0, 1.21, 0.34, 0.51, 0.42, 0.24);
  for (let i of [-1, 1]) {
    part(body, fur, i * 0.54, 1.27, 0, 0.23, 0.24, 0.14);
    part(body, skin, i * 0.55, 1.28, 0.07, 0.15, 0.16, 0.13);
    part(
      body,
      dark,
      i * 0.19,
      1.32,
      0.53,
      0.075,
      stage === 3 ? 0.2 : 0.11,
      0.06,
    );
    part(body, 0xffffff, i * 0.19, 1.36, 0.58, 0.024);
    part(body, fur, i * 0.4, 0.59, 0.08, 0.13, 0.33, 0.14).rotation.z =
      i * 0.28;
    legs.push(part(body, fur, i * 0.19, 0.22, 0, 0.15, 0.24, 0.2));
  }
  part(body, dark, 0, 1.15, 0.59, 0.072, 0.045, 0.04);
  if (!stage)
    for (let j = 0; j < 9; j++)
      part(
        body,
        fur,
        0.44 * Math.sin(j * 0.43),
        0.44 + j * 0.095,
        -j * 0.113,
        0.097,
      );
  if (kind || stage >= 2) part(body, cloth, 0, 1.63, 0, 0.52, 0.105, 0.49, 1);
  if (kind >= 2)
    for (let i = -1; i <= 1; i++)
      part(
        body,
        kind === 2 ? gold : 0xff88ee,
        i * 0.19,
        1.89,
        0,
        0.12,
        0.28,
        0.12,
        4,
      );
  return { body, legs };
}
export function mammoth(g) {
  part(g, 0x633832, 0, 1.55, 0, 1.6, 1.52, 1.88);
  part(g, bark, 0, 1.91, 1.38, 1.25, 1.2, 1);
  for (let i of [-1, 1]) {
    for (let j of [-1, 1])
      part(g, 0x512b2a, i * 0.86, 0.64, j, 0.44, 0.65, 0.45, 1);
    part(g, 0x532d25, i * 1.17, 2, 1, 0.63, 0.89, 0.39);
    part(g, dark, i * 0.52, 2.13, 2.18, 0.13);
    part(g, 0xfff2c7, i * 0.75, 1.38, 2.57, 0.21, 1, 0.21, 2).rotation.x = 1.33;
  }
  for (let j = 0; j < 7; j++)
    part(g, bark, 0, 1.98 - j * 0.21, 2.23 + j * 0.12, 0.38 - 0.02 * j);
}
