import { group, part, tau, mammoth } from "./art";
import { colors } from "./campaign";
export function resourceModel(g, i, age) {
  const color = parseInt(colors[i].slice(1), 16);
  part(g, 0x4e4940, 0, 0.21, 0, 1.28, 0.45, 1.19);
  for (let j = 0; j < 6; j++) {
    let angle = (j * tau) / 6;
    const p = group(g, 0.62 * Math.cos(angle), 0.45, 0.62 * Math.sin(angle));
    p.rotation.y = -angle;
    if (i === 0) {
      part(p, color, 0, 0.32, 0, 0.56, 0.5, 0.45);
      part(p, 0xffefac, 0, 0.65, 0, 0.18, 0.22, 0.2, 4);
    } else if (i === 1) {
      part(p, 0x38775b, 0, 0.41, 0, 0.22, 0.49, 0.22, 1);
      part(p, color, 0, 0.91, 0, 0.35, 0.64, 0.36, 4).rotation.z = -0.37;
    } else {
      part(p, color, 0, 0.35, 0, 0.4, 0.45, 0.4, 4);
    }
  }
  if (i === 2) part(g, 0xe989ff, 0, 1.15, 0, 0.67, 1.4, 0.67, 4);
  if (age >= 2) part(g, 0x344956, 0, 0.26, 0, 1.33, 0.14, 1.33, 1);
}
export function vessel(g, age) {
  const color = [0xd66f35, 0xe7b531, 0x4b777a, 0x5657b8, 0x85257a][age];
  part(g, color, 0, 0.42, 0, 2.78, 0.67, 1.15);
  part(g, 0xe9b065, 0, 0.76, 0, 2.22, 0.13, 0.84, 3);
  if (age < 2) {
    part(g, 0x634027, 0, 2.15, 0, 0.096, 1.83, 0.096, 1);
    part(g, 0xffedb0, 0.55, 2.51, 0, 0.96, 1.36, 0.18, 2).rotation.z = 0.31;
    part(g, color, -0.65, 2.24, 0, 0.64, 1.04, 0.18, 2).rotation.z = -0.39;
    part(g, 0xed4425, 0.49, 3.89, 0, 0.53, 0.21, 0.06, 3);
  } else {
    part(g, 0x9eccec, 0, 1.19, 0, 1.34, 0.65, 0.83);
    for (let i of [-1, 1]) {
      part(g, color, i * 1.42, 1, 0, 0.33, 0.65, 0.5, 1);
      part(g, 0x61fffa, i * 1.42, 1.65, 0, 0.33, 0.14, 0.51, 1);
    }
  }
}
export function landmark(g, type, i) {
  let color = [0xeac277, 0x51dfdc, 0xec7d64][i];
  part(g, 0x5d5449, 0, 0.15, 0, 1.4, 0.21, 1.4, 1);
  if (type === "ship") {
    for (let j = -4; j <= 4; j++)
      part(g, 0xb87b47, j * 0.54, 0.3, 0, 0.25, 0.14, 1.35, 3);
    for (let i of [-1, 1])
      part(g, 0x674029, i * 2.18, 0.61, 1.21, 0.13, 0.67, 0.13, 1);
    return;
  }
  if (type === "rescue" || type === "defend") {
    part(g, 0xa0663e, 0, 0.84, 0, 0.88, 0.68, 0.89, 1);
    part(g, color, 0, 1.88, 0, 1.38, 0.77, 1.38, 2);
    part(g, 0x351f24, 0, 0.82, 0.91, 0.34, 0.55, 0.1, 3);
  } else if (type === "salvage" || type === "hunt") {
    part(g, 0x80422a, 0, 0.74, 0, 0.91, 0.52, 0.67, 3);
    for (let i of [-1, 1])
      part(g, 0xeeba5e, i * 0.64, 0.74, 0, 0.1, 0.57, 0.72, 3);
    part(g, color, 0, 1.52, 0, 0.43, 0.48, 0.42, 4);
  } else {
    part(g, 0x53566c, 0, 1, 0, 0.71, 1, 0.71, 2);
    for (let j = 0; j < 3; j++)
      part(
        g,
        color,
        0,
        0.66 + 0.44 * j,
        0,
        0.67 - j * 0.1,
        0.075,
        0.67 - j * 0.1,
        1,
      );
    part(g, 0x84fff4, 0, 2.22, 0, 0.42, 0.75, 0.42, 4);
  }
}
export function guardian(g, a, port) {
  if (a === 4) {
    const tone = [0, 0x78ffe3, 0, 0xffb650, 0xe439ac][port];
    const n = port === 1 ? 4 : port === 3 ? 7 : 12;
    part(g, 0x241344, 0, 1.9, 0, 1.44, port === 4 ? 2.3 : 1.35, 1.35);
    part(g, tone, 0, 2, 1.12, 0.68, 0.71, 0.51);
    part(g, 0x191529, 0, 2, 1.51, 0.18, 0.52, 0.22, 4);
    for (let j = 0; j < n; j++) {
      const root = group(g);
      root.rotation.y = (tau * j) / n;
      if (port === 3) {
        part(root, tone, 2.1, 2, 0, 0.23, 1, 0.51, 4).rotation.z = 1.57;
        part(root, 0xffe88c, 1.84, 2, 0, 0.15, 0.17, 0.86);
      } else {
        part(root, tone, 1.42, 0.91, 0, 0.41, 1.28, 0.39, 4).rotation.z = 0.74;
        part(
          root,
          0x392353,
          1.52,
          2.6,
          0,
          0.45,
          port === 4 ? 1.78 : 1,
          0.46,
          2,
        ).rotation.z = -0.48;
        if (port === 4) part(root, tone, 2.04, 3.98, 0, 0.22, 0.55, 0.22, 4);
      }
    }
    return;
  }
  if (a === 1) return mammoth(g);
  if (a === 0) {
    part(g, 0xe45326, 0, 1, 0, 1.63, 0.86, 1.43);
    for (let side of [-1, 1]) {
      for (let j = -1; j <= 1; j++)
        part(
          g,
          0xb54227,
          side * 1.49,
          0.56,
          j * 0.79,
          0.93,
          0.19,
          0.21,
        ).rotation.z = -side * 0.56;
      part(g, 0xff8040, side * 1.6, 1.38, 1.5, 0.76, 0.73, 0.55);
      part(g, 0xffb864, side * 1.96, 2, 1.51, 0.32, 0.59, 0.35, 2);
      part(g, 0xfff6d4, side * 0.56, 1.77, 0.74, 0.37);
      part(g, 0x29212c, side * 0.56, 1.8, 1, 0.19);
    }
  } else if (a === 2) {
    for (let i of [-1, 1]) {
      part(g, 0x3a3941, i * 1.02, 0.6, 0, 0.56, 0.58, 1.77, 3);
      for (let j = -1; j <= 1; j++)
        part(
          g,
          0x767987,
          i * 1.51,
          0.6,
          j * 1.16,
          0.48,
          0.19,
          0.48,
          1,
        ).rotation.z = 1.57;
      part(g, 0xffbb33, i * 1.23, 1.96, 0, 0.52, 0.9, 0.62, 3);
    }
    part(g, 0xb55529, 0, 1.48, 0, 1.1, 0.83, 1.24, 3);
    part(g, 0x3c4545, 0, 2.5, 0, 0.96, 0.36, 0.97, 1);
    part(g, 0xff4935, 0, 2.42, 0.97, 0.69, 0.17, 0.12, 3);
  } else {
    const c = a === 3 ? 0x71e6ff : 0xff5cd2;
    part(g, 0x351746, 0, 2, 0, 1.42, 1.82, 1.32, 4);
    part(g, c, 0, 2, 1.06, 0.6, 0.61, 0.42);
    for (let i = 0; i < 9; i++) {
      let p = group(g);
      p.rotation.y = (tau * i) / 9;
      part(
        p,
        c,
        1.81,
        1.54 + Math.sin(i * 4) * 0.48,
        0,
        0.37,
        1.24,
        0.51,
        4,
      ).rotation.z = -0.48;
      part(p, 0x443572, 1.55, 1, 0, 0.7, 0.42, 0.51, 4);
    }
  }
}
