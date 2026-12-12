import * as T from "three";
import { group, part, scene, tau } from "./art";
const v = (x, z) => new T.Vector3(x, 0, z);
export function geography(age, port) {
  const seed = age * 5 + port;
  const coast = (a) =>
    port
      ? 24 +
        Math.sin(a * 3 + seed) * 2.2 +
        Math.cos(a * 5 - seed) * 1.6 +
        (seed % 4) * 0.7
      : 24 + Math.sin(a * 4) * 0.8;
  function at(i, site) {
    const a =
      i * 2.094 +
      port * 0.87 +
      age * 0.44 +
      (site ? 1.52 : 0.51) +
      Math.sin(seed + i * 4) * 0.19;
    const r = site
      ? 17 + Math.cos(seed + i * 3) * 2
      : 13.8 + Math.sin(i + seed * 2) * 1.1;
    return v(Math.cos(a) * r, Math.sin(a) * r);
  }
  const spots = Array.from({ length: 3 }, (_, i) => at(i, false));
  const goals = port
    ? Array.from({ length: 3 }, (_, i) => at(i, true))
    : [v(0, 22)];
  const keep = [...spots, ...goals, v(0, -16)];
  const cliffs = [],
    stream = [];
  if (port) {
    for (let i = 0; i < 4; i++) {
      const a = seed * 0.97 + i * 1.55;
      for (let j = 0; j < 6; j++) {
        const x = (15 + i) * Math.cos(a) + j * Math.sin(a),
          z = (15 + i) * Math.sin(a) - j * Math.cos(a);
        const p = v(x, z);
        if (keep.every((q) => q.distanceTo(p) > 3.9)) cliffs.push(p);
      }
    }
    for (let j = -18; j <= 18; j++) {
      const p = v(
        (port % 2 ? 1 : -1) * (12.1 + Math.sin(seed + j * 0.26) * 1.2),
        j,
      );
      if (p.length() < 22 && keep.every((q) => q.distanceTo(p) > 2.8))
        stream.push(p);
    }
  }
  const crossing = (p) => Math.abs(p.z) < 2 || Math.abs(Math.abs(p.z) - 10) < 2;
  const walls = [...cliffs, ...stream.filter((p) => !crossing(p))];
  function draw(g) {
    for (let p of cliffs) {
      const h = 1.3 + 0.6 * Math.sin(p.z + p.x);
      part(g, age > 2 ? 0x45396c : 0x686966, p.x, h * 0.5, p.z, 1, h, 1);
      part(
        g,
        age === 1 ? 0xffffff : 0xb1ac85,
        p.x,
        h * 1.28,
        p.z,
        0.8,
        h * 0.32,
        0.85,
      );
    }
    for (let p of stream) {
      part(
        g,
        age === 1 ? 0x99dffa : 0x42afd1,
        p.x,
        0.04,
        p.z,
        0.97,
        0.021,
        0.76,
        1,
      );
      if (crossing(p))
        for (let j of [-0.24, 0.24])
          part(g, 0xc2884f, p.x, 0.087, p.z + j, 1.15, 0.035, 0.21, 3);
    }
  }
  return { seed, coast, draw, walls, goals, spots, keep };
}

// A shared reverse breadth-first field for each requested destination.
export function navigatorFor(geo, obstacles) {
  const N = 73,
    mid = 36,
    s = 2 / 3;
  const idx = (p) =>
    Math.round(p.x / s) + mid + N * (Math.round(p.z / s) + mid);
  const pos = (i) => v(((i % N) - mid) * s, (Math.floor(i / N) - mid) * s);
  const blocked = new Uint8Array(N * N),
    cache = new Map();
  for (let i = 0; i < N * N; i++) {
    const p = pos(i);
    if (p.length() > Math.min(23.9, geo.coast(Math.atan2(p.z, p.x)) - 0.25))
      blocked[i] = 1;
  }
  for (let [p, r] of [...obstacles, ...geo.walls.map((p) => [p, 0.94])]) {
    const center = idx(p);
    for (let a = -4; a <= 4; a++)
      for (let b = -4; b <= 4; b++) {
        const j = center + a * N + b;
        if (pos(j).distanceTo(p) < r) blocked[j] = 1;
      }
  }
  function field(end) {
    const id = idx(end);
    if (cache.has(id)) return cache.get(id);
    let best = Infinity,
      goal = id;
    for (let a = -4; a <= 4; a++)
      for (let b = -4; b <= 4; b++) {
        const j = id + a * N + b;
        if (blocked[j] !== 0) continue;
        let gap = pos(j).distanceToSquared(end);
        if (gap < best) {
          best = gap;
          goal = j;
        }
      }
    const path = new Int16Array(N * N).fill(-1),
      queue = [goal];
    path[goal] = 0;
    for (let h = 0; h < queue.length; h++) {
      let j = queue[h];
      for (let step of [1, -1, N, -N, N + 1, N - 1, 1 - N, -1 - N]) {
        let i = j + step;
        if (blocked[i] === 0 && path[i] === -1) {
          path[i] = path[j] + 1;
          queue.push(i);
        }
      }
    }
    if (cache.size > 125) cache.clear();
    cache.set(id, path);
    return path;
  }
  return function move(u, end, step) {
    const p = u.p,
      here = idx(p),
      gap = p.distanceTo(end);
    let next = end;
    if (gap > 1 && end.length() < 24.3) {
      const path = field(end);
      let best = Infinity;
      for (let delta of [1, -1, N, -N, N + 1, N - 1, 1 - N, -1 - N]) {
        const i = here + delta;
        if (!(path[i] >= 0)) continue;
        const q = pos(i),
          score = path[i] + q.distanceTo(end) * 0.2 + q.distanceTo(p) * 0.55;
        if (score < best) {
          best = score;
          next = q;
        }
      }
      if (path[here] === 0 || (path[here] < 0 && best === Infinity)) next = end;
    }
    const dir = next.clone().sub(p);
    if (dir.lengthSq() > 0)
      p.addScaledVector(dir, Math.min(1, step / dir.length()));
  };
}

export function atmosphere() {
  const ocean = new T.Mesh(
    new T.PlaneGeometry(190, 190, 84, 84),
    new T.MeshStandardMaterial({
      color: 0x20adc2,
      flatShading: true,
      roughness: 0.46,
    }),
  );
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.y = -0.59;
  scene.add(ocean);
  const flock = group(scene);
  for (let i = 0; i < 6; i++) {
    let g = group(flock);
    for (let j of [-1, 1])
      part(
        g,
        i % 2 ? 0xfff4bf : 0x2f4152,
        0.25 * j,
        0,
        0,
        0.35,
        0.045,
        0.14,
        4,
      );
  }
  let foam = group(scene);
  const mist = document.createElement("canvas");
  // Cover even the widest headland. The minimap and world share this mask.
  const span = 64,
    scale = 4;
  mist.width = mist.height = span * scale;
  const c = mist.getContext("2d");
  const texture = new T.CanvasTexture(mist);
  // Project onto the island, including tree canopies, at any camera angle.
  function shade(mesh) {
    mesh.material.onBeforeCompile = (shader) => {
      shader.uniforms.exploration = { value: texture };
      shader.vertexShader =
        `varying vec2 explorationUV;
` +
        shader.vertexShader.replace(
          "#include <project_vertex>",
          `
        #include <project_vertex>
        vec2 ground = (modelMatrix * vec4(transformed, 1.0)).xz;
        explorationUV = vec2(0.5) + ground * vec2(1.0, -1.0) / ${span}.0;
      `,
        );
      shader.fragmentShader =
        `varying vec2 explorationUV;
uniform sampler2D exploration;
` +
        shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
        float shadeAmount = texture2D(exploration, explorationUV).a;
        float luminanceFog = dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722));
        vec3 haze = vec3(0.018, 0.043, 0.075) + vec3(0.06, 0.12, 0.16) * luminanceFog;
        outgoingLight = mix(outgoingLight, haze, shadeAmount);
        #include <opaque_fragment>
      `,
        );
    };
    return mesh;
  }
  function drawMist(ctx, pixelsPerUnit) {
    const size = span * pixelsPerUnit;
    ctx.drawImage(
      mist,
      (ctx.canvas.width - size) / 2,
      (ctx.canvas.height - size) / 2,
      size,
      size,
    );
  }
  const motes = new T.BufferGeometry();
  const drops = new Float32Array(240 * 3);
  motes.setAttribute("position", new T.BufferAttribute(drops, 3));
  const rain = new T.Points(
    motes,
    new T.PointsMaterial({
      size: 0.16,
      color: 0xddeeff,
      transparent: true,
      opacity: 0.76,
    }),
  );
  rain.frustumCulled = false;
  scene.add(rain);
  const sparks = [];
  function burst(p, color, n = 5) {
    if (sparks.length > 70) return;
    for (let i = 0; i < n; i++) {
      const g = part(scene, color, p.x, p.y + 1, p.z, 0.09, 0.16, 0.09, 4);
      sparks.push({
        g,
        dir: new T.Vector3(
          Math.random() * 3 - 1.5,
          1 + Math.random() * 3,
          Math.random() * 3 - 1.5,
        ),
        t: 0.7,
      });
    }
  }
  function reveal(data, p, r) {
    data.seen ??= [];
    if (
      data.seen.some(
        ([x, z, q]) => Math.hypot(x - p.x, z - p.z) < 1.6 && q >= r,
      )
    )
      return;
    data.seen.push([p.x, p.z, r]);
    cut(p.x, p.z, r);
  }
  function cut(x, z, r) {
    const cx = mist.width / 2 + x * scale,
      cy = mist.height / 2 + z * scale,
      radius = r * scale;
    c.globalCompositeOperation = "destination-out";
    const grad = c.createRadialGradient(cx, cy, radius * 0.65, cx, cy, radius);
    grad.addColorStop(0, "#000");
    grad.addColorStop(1, "#0000");
    c.fillStyle = grad;
    c.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    texture.needsUpdate = true;
  }
  function reset(geo, data, a) {
    rain.material.color.setHex(
      [0x91daff, 0xffffff, 0xc3f5ff, 0xff8bd5, 0xb3f5ff][a],
    );
    rain.material.size = a === 1 ? 0.21 : 0.14;
    for (let f of sparks) f.g.removeFromParent();
    sparks.length = 0;
    foam.clear();
    for (let i = 0; i < 100; i++) {
      let angle = (i * tau) / 100,
        r = geo.coast(angle) + 1.62;
      part(
        foam,
        0xd3ffff,
        Math.cos(angle) * r,
        -0.36,
        Math.sin(angle) * r,
        0.14,
        0.06,
        0.62,
        4,
      ).rotation.y = -angle;
    }
    ocean.material.color.setHex(
      [0x199eb6, 0x2b7887, 0x397db1, 0x42438c, 0x5942a2][a],
    );
    const base = c.createImageData(mist.width, mist.height);
    for (let j = 0; j < mist.height; j++) {
      const z = (j + 0.5 - mist.height / 2) / scale;
      for (let i = 0; i < mist.width; i++) {
        const x = (i + 0.5 - mist.width / 2) / scale;
        const inland = geo.coast(Math.atan2(z, x)) - Math.hypot(x, z);
        const fade = T.MathUtils.smoothstep(inland, -1.45, 2.1);
        const k = (j * mist.width + i) * 4;
        base.data[k] = 21;
        base.data[k + 1] = 36;
        base.data[k + 2] = 55;
        base.data[k + 3] = 245 * fade;
      }
    }
    c.putImageData(base, 0, 0);
    for (let [x, z, r] of data.seen || []) cut(x, z, r);
    reveal(data, v(0, 0), 12);
    texture.needsUpdate = true;
  }
  function draw(time, dt, sun, weather, quality, motion) {
    const attr = ocean.geometry.attributes.position;
    const t = motion ? time : 0;
    rain.visible = weather && motion && quality !== "Low";
    if (rain.visible) {
      for (let i = 0; i < 240; i++) {
        drops[i * 3] = Math.sin(i * 66) * 23 + Math.cos(time + i);
        drops[i * 3 + 1] = 10 - ((time * 5 + i * 0.31) % 10);
        drops[i * 3 + 2] = Math.sin(i * 16.9) * 23;
      }
      motes.attributes.position.needsUpdate = true;
    }
    if (quality !== "Low") {
      for (let i = 0; i < attr.count; i++)
        attr.setZ(
          i,
          0.09 * Math.sin(attr.getX(i) * 0.85 + t * 2) +
            0.055 * Math.sin(attr.getY(i) * 1.65 + t),
        );
      attr.needsUpdate = true;
    }
    foam.scale.setScalar(1 + 0.009 * Math.sin(t * 2));
    sun.intensity = (weather ? 1.57 : 2.22) + 0.54 * Math.sin(time / 35);
    sun.color.setHex(
      weather ? 0xadc9ff : Math.sin(time / 35) < -0.45 ? 0xffbe99 : 0xffedcc,
    );
    flock.visible = motion && quality !== "Low";
    flock.children.forEach((g, i) => {
      let a = t * 0.11 + i * 0.18;
      g.position.set(
        Math.sin(a) * (15 + i * 2),
        5 + Math.cos(t + i),
        Math.cos(a) * (19 + i),
      );
      g.rotation.y = a + 1.57;
      g.children.forEach(
        (m, j) => (m.rotation.z = (j ? 1 : -1) * Math.sin(t * 7 + i) * 0.6),
      );
    });
    for (let i = sparks.length - 1; i >= 0; i--) {
      const f = sparks[i];
      f.dir.y -= dt * 8;
      f.g.position.addScaledVector(f.dir, dt);
      f.t -= dt;
      if (f.t <= 0) {
        f.g.removeFromParent();
        sparks.splice(i, 1);
      }
    }
  }
  return { burst, reset, reveal, draw, drawMist, shade };
}
