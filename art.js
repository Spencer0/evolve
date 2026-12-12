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
  new T.IcosahedronGeometry(1, 3),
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
    new T.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      side: T.DoubleSide,
    }),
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
// A creased palm blade with a raised midrib and a drooping tip.
function palmBlade() {
  let vertices = [],
    indices = [];
  for (let j = 0; j <= 10; j++) {
    const t = j / 10,
      width =
        0.255 * Math.sin(Math.PI * t) ** 0.65 * (j === 7 || j === 9 ? 0.64 : 1);
    for (let i = -1; i <= 1; i++) {
      vertices.push(
        i * width,
        1.48 * t - 1.61 * t * t - Math.abs(i) * width * 0.54,
        t * 1.23 - Math.abs(i) * width * 0.24,
      );
      let k = j * 3 + i + 1;
      if (j && i > -1) indices.push(k - 4, k - 1, k, k - 4, k, k - 3);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.setAttribute(
    "uv",
    new T.BufferAttribute(new Float32Array((vertices.length / 3) * 2), 2),
  );
  return geo;
}
const blade = palmBlade();
function fronds(g, y, r, n) {
  for (let i = 0; i < n; i++) {
    let p = group(g, 0, y, 0);
    p.rotation.y = (i * tau) / n + y;
    let c = (
      alien ? [0x8336bd, 0xee63bb, 0x575bdb] : [0x229449, 0x79bf27, 0x37ac39]
    )[i % 3];
    if (y > 1) {
      let leaf = part(p, c, 0, 0, 0, r);
      leaf.geometry = blade;
      leaf.rotation.z = 0.14 * Math.sin(i * 7);
      continue;
    }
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
export function plant(g, type, s = 1, era = 0) {
  if (era) {
    g.scale.setScalar(s);
    if (type === "wood") {
      if (era === 1) {
        part(g, 0x583526, 0, 1.27, 0, 0.33, 1.27, 0.33, 1);
        for (let j = 0; j < 7; j++)
          part(
            g,
            [0xd85d20, 0xffb934, 0xf38517][j % 3],
            Math.cos(j * 2) * 0.71,
            2.38 + j * 0.19,
            Math.sin(j * 2) * 0.71,
            0.99,
            0.9,
            1,
          );
      } else if (era === 2) {
        for (let j = 0; j < 7; j++) {
          let a = (j * tau) / 7;
          part(
            g,
            j % 2 ? 0x50697e : 0x8395a0,
            0.66 * Math.cos(a),
            0.7,
            0.66 * Math.sin(a),
            0.76,
            0.64,
            0.77,
          );
          part(
            g,
            j % 2 ? 0xd27a38 : 0xffb16a,
            0.57 * Math.cos(a),
            1.26,
            0.57 * Math.sin(a),
            0.49,
            0.99,
            0.52,
            4,
          ).rotation.z = 0.39 * Math.cos(a);
        }
      } else {
        for (let j = 0; j < 6; j++) {
          let a = (j * tau) / 6,
            c = era === 3 ? [0x38efec, 0x406ee7] : [0xff76dc, 0x9234ed];
          part(
            g,
            c[j % 2],
            0.61 * Math.cos(a),
            1.12,
            0.61 * Math.sin(a),
            0.48,
            1.37,
            0.48,
            4,
          ).rotation.z = -0.4 * Math.cos(a);
        }
        part(
          g,
          era === 3 ? 0x8bfff2 : 0xffbcf7,
          0,
          1.7,
          0,
          0.71,
          1.97,
          0.71,
          4,
        );
      }
    } else {
      for (let j = 0; j < 10; j++) {
        const x = 0.68 * Math.sin(j * 2),
          z = 0.68 * Math.cos(j * 2),
          y = 0.56 + (j % 4) * 0.15;
        if (era === 1) {
          part(g, 0x4a8646, x, 0.33, z, 0.47, 0.47, 0.48);
          part(g, 0x6349d8, x, y, z, 0.34);
        } else if (era === 2) {
          part(g, 0xd89623, x, 0.43, z, 0.07, 0.48, 0.07, 1);
          part(g, 0xffcf40, x, y + 0.28, z, 0.19, 0.47, 0.19);
        } else {
          part(g, 0x483668, x, 0.38, z, 0.15, 0.46, 0.15, 1);
          part(g, era === 3 ? 0xe971ff : 0x46ffca, x, y, z, 0.36, 0.24, 0.36);
        }
      }
    }
    return;
  }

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
export function island(other, era = 0, port = 0, geo) {
  let [water, grass, light, shade, path] = [
    [0x29baca, 0x98cb44, 0xaad74a, 0x80bd44, 0xe3be69],
    [0x15858b, 0xb29c45, 0xd9a541, 0x989236, 0xe5924f],
    [0x427ba6, 0x68ab78, 0x8fb67b, 0x549362, 0xc5b499],
    [0x162764, 0x455ba0, 0x576ed1, 0x464389, 0x7b95d6],
    [0x433687, 0xae86cd, 0xbd94db, 0x8757ad, 0xe5b2e1],
  ][era];

  if (port) {
    let tint = [0, 0x6ba4c5, 0xd98d51, 0x4e788a, 0xb7616b, 0x6a58bb][port];
    const hue = (c) => new T.Color(c).lerp(new T.Color(tint), 0.32).getHex();
    grass = hue(grass);
    shade = hue(shade);
    light = hue(light);
    path = hue(path);
    if (era === 1 && port >= 2) {
      grass = 0xe0f4fb;
      light = 0xf2ffff;
      shade = 0xb6dbec;
      path = 0x9cc3d1;
    }
  }
  alien = other;
  let g = group(scene);
  scene.background = new T.Color(water);
  if (port) {
    // Mainland beyond the local command area, sloping away to the harbor.
    for (let j = -5; j <= 5; j++) {
      let a = j * 0.37 + port * 0.46;
      part(
        g,
        shade,
        Math.sin(a) * 29,
        -1.06,
        Math.cos(a) * 29,
        16,
        0.87,
        16,
        1,
      );
      for (let i = 0; i < 5; i++) {
        let b = a + i * 0.061;
        let r = 32 + Math.sin(i * j + port) * 4;
        part(
          g,
          era >= 3 ? 0x694391 : 0x5b6d66,
          Math.sin(b) * r,
          1,
          Math.cos(b) * r,
          4,
          3 + i,
          4,
          2,
        );
        part(
          g,
          era >= 3 ? 0x64eabc : 0xdceddd,
          Math.sin(b) * r,
          3 + i * 0.72,
          Math.cos(b) * r,
          1.63,
          1.35 + i * 0.33,
          1.63,
          2,
        );
      }
    }
  }
  geo.draw(g);
  function shape(mesh) {
    const p = mesh.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const ratio = geo.coast(Math.atan2(p.getZ(i), p.getX(i))) / 24;
      p.setX(i, p.getX(i) * ratio);
      p.setZ(i, p.getZ(i) * ratio);
    }
  }
  for (let [r, y, c] of [
    [29, -0.55, other ? 0x744ab3 : 0x60e4df],
    [26, -0.4, 0xffdf91],
    [24, -0.25, other ? 0xb087cf : 0x97c840],
  ]) {
    let m = part(g, c, 0, y - 0.8, 0, r, 0.8, r, 1);
    m.geometry = new T.CylinderGeometry(1, 1.04, 2, 64);
    shape(m);
  }
  let ground = part(g, grass, 0, -0.21, 0, 23.8, 0.2, 23.8, 1);
  ground.geometry = new T.CylinderGeometry(1, 1, 2, 64);
  shape(ground);
  for (let i = 0; i < 900; i++) {
    let a = rand() * tau,
      r = Math.sqrt(rand()) * 33,
      x = Math.sin(a) * r,
      z = Math.cos(a) * r;
    if (r > 25.9) {
      part(g, 0xbaffff, x, -0.52, z, 0.1 + rand(), 0.02, 0.08, 4);
      continue;
    }
    if (r > geo.coast(Math.atan2(z, x)) - 1) continue;
    part(
      g,
      rand() < 0.5 ? light : shade,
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
          [0x609e31, 0xb1561a, 0x38835a, 0x52e7d6, 0x694988][era],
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
      let a = (i * tau) / 5 + 0.36 + era * 0.42,
        r = j * 0.61;
      part(
        g,
        path,
        Math.sin(a) * r + Math.sin(j * 0.38),
        0.019,
        Math.cos(a) * r,
        1.15 + rand() * 0.35,
        0.015,
        1.16,
        1,
      );
    }
  part(g, path, 0, 0.027, 0, 4.8, 0.022, 4.4, 1);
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
export function hut(g, k, era = 0) {
  if (era) {
    const trim = [0xf4b440, 0x38c697, 0xcb573c, 0x497bea, 0xb461d4, 0xe8dbbe][
      k % 6
    ];
    if (era === 1) {
      part(g, 0x804628, 0, 0.82, 0, 1.28, 0.82, 1.28, 1);
      for (let j = 0; j < 12; j++) {
        let p = group(g);
        p.rotation.y = (j * tau) / 12;
        part(p, 0xab7451, 0, 0.88, 1.23, 0.15, 0.91, 0.15, 1);
        part(p, 0xf6e0a2, 0, 1.91, 1.23, 0.19, 0.36, 0.19, 2);
      }
      for (let j = 0; j < 3; j++)
        part(
          g,
          j === 1 ? trim : 0x624738,
          0,
          1.7 + j * 0.53,
          0,
          1.75 - j * 0.43,
          0.47,
          1.75 - j * 0.43,
          2,
        );
      part(g, dark, 0, 0.64, 1.28, 0.39, 0.65, 0.17, 3);
      part(g, trim, 0, 3.2, 0, 0.31, 0.51, 0.31, 4);
    } else if (era === 2) {
      part(g, 0xe2ca9d, 0, 0.93, 0, 1.17, 0.93, 1.12, 3);
      for (let i of [-1, 1]) {
        part(g, trim, i * 0.68, 2.23, 0, 0.92, 0.14, 1.46, 3).rotation.z =
          -i * 0.59;
        part(g, 0x4d7684, i * 0.77, 1, 1.13, 0.23, 0.28, 0.05, 3);
        part(g, bark, i * 1.13, 1, 1.13, 0.07, 1, 0.07, 3);
      }
      part(g, 0xb77348, 0, 2.13, 0, 0.63, 0.63, 1.11, 3).rotation.z = 0.785;
      part(g, 0x694238, 0, 0.72, 1.16, 0.33, 0.72, 0.06, 3);
      part(g, 0x8f6050, 0.78, 2.48, -0.55, 0.22, 0.72, 0.22, 3);
      part(g, 0x634337, 0.78, 3.19, -0.55, 0.28, 0.1, 0.28, 3);
    } else {
      let glow = era === 3 ? 0x47f9ef : 0xff6cd3;
      part(g, 0x31365c, 0, 0.97, 0, 1.14, 0.97, 1.14, 1);
      for (let j = 0; j < 3; j++) {
        part(g, 0xd7e7ff, 0, 0.3 + j * 0.75, 0, 1.38, 0.21, 1.38, 1);
        part(g, glow, 0, 0.54 + j * 0.75, 0, 1.34, 0.04, 1.34, 1);
      }
      part(g, trim, 0, 2.09, 0, 1.14, 0.64, 1.14);
      part(g, glow, 0, 3, 0, 0.29, 0.61, 0.29, 4);
      for (let i of [-1, 1])
        part(g, trim, i * 1.26, 0.95, 0, 0.24, 0.95, 0.32, 3);
    }
    return;
  }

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
  // Bundled thatch follows the pitch of each roof tier.
  for (let tier = 0; tier < 3; tier++) {
    let radius = 1.86 - tier * 0.38;
    for (let i = 0; i < 24; i++) {
      let bundle = group(g);
      bundle.rotation.y = ((i + tier * 0.5) * tau) / 24;
      let tint = [
        [0xffb434, 0xffce56],
        [0x3cc695, 0x76ea90],
        [0xff7435, 0xffac38],
        [0x8386ff, 0x64edff],
      ][k % 4][i % 2];
      part(
        bundle,
        tint,
        0,
        1.55 + tier * 0.35,
        radius - 0.31,
        radius * 0.134,
        0.085,
        0.53,
        0,
      ).rotation.x = 0.68;
    }
  }
  for (let i of [-1, 1]) {
    part(g, 0xe3a65e, i * 0.52, 0.67, 1.27, 0.082, 0.68, 0.08, 1);
    part(g, gold, i * 0.52, 1.08, 1.27, 0.109, 0.065, 0.11, 1);
  }
  part(g, bark, 0, 3, 0, 0.056, 0.82, 0.056, 1);
  part(g, 0xff442d, 0.45, 3.58, 0, 0.48, 0.24, 0.05, 3);
}
function rounded(g, c, x, y, z, w, h = w, d = w) {
  let m = part(g, c, x, y, z, w, h, d, 5);
  m.material = mats["smooth" + c] ??= new T.MeshStandardMaterial({
    color: c,
    roughness: 0.84,
  });
  return m;
}
export function character(g, stage, kind) {
  let fur = [0x73351f, 0x41303a, 0xb56541, 0x51d6c7][stage],
    skin = [0xffbb76, 0xcb946c, 0xffbd84, 0x86ffe6][stage],
    cloth = [0xe44927, 0x4694ff, gold, 0xf050bc][kind];
  let body = group(g),
    arms = [],
    legs = [];
  body.scale.setScalar((1 + stage * 0.1) * (kind >= 2 ? 1.21 : 1));
  rounded(body, stage >= 2 ? cloth : fur, 0, 0.63, 0, 0.37, 0.45, 0.32);
  rounded(body, stage < 2 ? skin : cloth, 0, 0.6, 0.19, 0.26, 0.32, 0.18);
  rounded(body, cloth, 0, 0.88, 0, 0.42, 0.135, 0.38);
  part(body, gold, 0, 0.81, 0.37, 0.104, 0.12, 0.055, 4);
  let head = group(body, 0, 1.34, 0);
  head.rotation.x = -0.26;
  if (stage === 1) head.scale.set(1.04, 0.94, 1.02);
  if (stage === 2) head.scale.set(0.72, 0.76, 0.78);
  if (stage === 3) head.scale.set(0.94, 1.11, 1);

  rounded(head, fur, 0, 0, 0, 0.585, 0.54, 0.515);
  for (let i of [-1, 1]) {
    if (stage === 1) {
      rounded(body, fur, i * 0.38, 0.78, -0.04, 0.24, 0.27, 0.27);
    }
    if (stage === 2) {
      rounded(head, skin, i * 0.53, -0.04, 0, 0.1, 0.158, 0.09);
      rounded(head, skin, 0, -0.05, 0.33, 0.46, 0.44, 0.218);
    } else if (stage < 2) {
      rounded(head, fur, i * 0.54, 0, 0, 0.215, 0.24, 0.145);
      rounded(head, skin, i * 0.56, 0.01, 0.085, 0.145, 0.155, 0.088);
    }
    rounded(head, skin, i * 0.178, 0.012, 0.354, 0.297, 0.33, 0.195);
    rounded(
      head,
      dark,
      i * 0.192,
      0.044,
      0.54,
      0.084,
      stage === 3 ? 0.17 : 0.115,
      0.057,
    );
    rounded(head, 0xfffafa, i * 0.192 - 0.02, 0.085, 0.59, 0.028);
    rounded(head, fur, i * 0.19, 0.214, 0.49, 0.097, 0.026, 0.024).rotation.z =
      i * 0.19;
    const arm = group(body, i * 0.32, 0.83, 0.07);
    rounded(arm, fur, i * 0.065, -0.24, 0, 0.123, 0.31, 0.134).rotation.z =
      i * 0.28;
    rounded(arm, skin, i * 0.14, -0.5, 0.04, 0.127, 0.14, 0.142);
    if (stage === 1) arm.scale.set(1.48, 1.26, 1.35);
    if (stage === 3)
      rounded(arm, 0x89fbf4, i * 0.09, -0.36, 0.03, 0.153, 0.04, 0.16);
    arms.push(arm);
    let leg = group(body, i * 0.18, 0.32, 0);
    rounded(leg, fur, 0, -0.09, 0, 0.143, 0.22, 0.15);
    rounded(leg, skin, 0, -0.19, 0.08, 0.147, 0.105, 0.194);
    legs.push(leg);
  }
  if (stage === 2) {
    body.scale.y *= 1.21;
    part(body, 0x343641, 0, 0.48, 0, 0.38, 0.075, 0.35, 1);
    part(head, 0x69422c, 0, -0.33, 0.3, 0.37, 0.25, 0.25);
    for (let l of legs) l.scale.y = 1.28;
  }
  if (stage === 2) {
    rounded(head, skin, 0, -0.08, 0.55, 0.065, 0.06, 0.043);
    rounded(head, dark, 0, -0.19, 0.539, 0.066, 0.015, 0.012);
  } else {
    rounded(head, skin, 0, -0.143, 0.468, 0.31, 0.195, 0.158);
    rounded(head, dark, 0, -0.088, 0.621, 0.069, 0.044, 0.033);
  }
  for (let i = -1; i <= 1; i++)
    rounded(
      head,
      fur,
      i * 0.12,
      0.455,
      0,
      0.12,
      0.17 + (i === 0 ? 0.08 : 0),
      0.14,
    ).rotation.z = -0.45;
  if (!stage) {
    let tail = part(body, fur, 0, 0, 0, 1);
    tail.geometry = new T.TubeGeometry(
      new T.CatmullRomCurve3(
        [
          [0, 0.4, -0.15],
          [0, 0.43, -0.64],
          [0.35, 0.71, -0.89],
          [0.2, 1.04, -0.99],
          [-0.07, 0.97, -1],
        ].map((a) => new V(...a)),
      ),
      22,
      0.072,
      8,
    );
  }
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
  return { body, legs, arms };
}
export function mammoth(g) {
  rounded(g, 0x633832, 0, 1.55, 0, 1.6, 1.52, 1.88);
  rounded(g, bark, 0, 1.91, 1.38, 1.25, 1.2, 1);
  for (let i of [-1, 1]) {
    for (let j of [-1, 1])
      part(g, 0x512b2a, i * 0.86, 0.64, j, 0.44, 0.65, 0.45, 1);
    rounded(g, 0x532d25, i * 1.17, 2, 1, 0.63, 0.89, 0.39);
    part(g, dark, i * 0.52, 2.13, 2.18, 0.13);
    rounded(g, 0xffffff, i * 0.5, 2.17, 2.29, 0.044);
    let tusk = part(g, 0xfff2c7, 0, 0, 0, 1);
    tusk.geometry = new T.TubeGeometry(
      new T.CatmullRomCurve3(
        [
          [0.58, 1.6, 2],
          [0.87, 1.27, 2.54],
          [1.12, 1.35, 3.1],
          [1.16, 1.88, 3.43],
        ].map(([x, y, z]) => new V(x * i, y, z)),
      ),
      18,
      0.16,
      10,
    );
    const pos = tusk.geometry.attributes.position;
    for (let j = 0; j < pos.count; j++) {
      let t = Math.floor(j / 11) / 18;
      let v = new V()
        .fromBufferAttribute(pos, j)
        .lerp(tusk.geometry.parameters.path.getPointAt(t), t * t);
      pos.setXYZ(j, v.x, v.y, v.z);
    }
    for (let j = 0; j < 6; j++)
      rounded(
        g,
        j % 2 ? bark : 0x6e3627,
        i * j * 0.17,
        2.77 - 0.017 * j * j,
        1.81,
        0.24,
        0.45,
        0.31,
      ).rotation.z = -i * 0.4;
  }
  for (let j = 0; j < 14; j++)
    rounded(
      g,
      bark,
      0,
      1.98 - j * 0.126 + Math.max(0, j - 9) * 0.21,
      2.23 + j * 0.092,
      0.36 - 0.013 * j,
    );
}
