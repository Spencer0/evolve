import { Vector3, IcosahedronGeometry } from "three";
import { chapters } from "./campaign";

const rad = Math.PI / 180;
function direction([, latitude, longitude]) {
  const a = latitude * rad,
    b = longitude * rad;
  return new Vector3(
    Math.cos(a) * Math.sin(b),
    Math.sin(a),
    Math.cos(a) * Math.cos(b),
  );
}
const geometry = new IcosahedronGeometry(1, 21);
const maps = [];
function continents(other) {
  const points = chapters
    .slice(other ? 4 : 0, other ? 5 : 4)
    .flatMap((c) => c.places.map(direction));
  const result = [],
    vertices = geometry.attributes.position;
  for (let i = 0; i < vertices.count; i += 3) {
    const face = [0, 1, 2].map((n) =>
      new Vector3().fromBufferAttribute(vertices, i + n),
    );
    const v = face[0].clone().add(face[1]).add(face[2]).normalize();
    const { x, y, z } = v;
    const noise =
      Math.sin(19 * x + 3 * y) * Math.cos(z * 22) +
      Math.sin(y * 38 + z * 12) * 0.55;
    let height =
      Math.sin(x * 7 + y * 4) +
      Math.cos(y * 8 - z * 5) +
      Math.sin(z * 9 + x * 6) * 0.76 +
      noise * 0.66 -
      0.55;
    points.forEach((p, n) => {
      const d = p.distanceTo(v);
      if (n === 0 && d < 0.42) height = 1.4 - d * 11;
      else if (n && d < 0.24)
        height = Math.max(height, 1.35 - d * 6 + noise * 0.14);
    });
    let tone =
      height < -0.6
        ? 0
        : height < 0
          ? 1
          : height < 0.23
            ? 2
            : height < 1.3
              ? 3
              : height < 1.85
                ? 4
                : 5;
    if (Math.abs(y) > 0.88 + noise * 0.04) tone = 6;
    result.push({
      v,
      face,
      color: (other
        ? [
            "#3c3387",
            "#6459bd",
            "#feadc9",
            "#ba5de1",
            "#853cb2",
            "#604486",
            "#ffdbff",
          ]
        : [
            "#146292",
            "#20a9bc",
            "#ffe296",
            "#8cc958",
            "#469755",
            "#957142",
            "#daf8ff",
          ])[tone],
    });
  }
  return result;
}
export function globe(canvas, a, port, completed, select) {
  const ctx = canvas.getContext("2d"),
    places = chapters[a].places;
  const terrain = (maps[+(a === 4)] ??= continents(a === 4));
  let lon = places[port][2],
    lat = places[port][1],
    drag,
    markers = [],
    flight;
  const size = 760,
    mid = size / 2,
    radius = 313;
  canvas.width = canvas.height = size;
  const project = (v) => {
    const u = v
      .clone()
      .applyAxisAngle(new Vector3(0, 1, 0), -lon * rad)
      .applyAxisAngle(new Vector3(1, 0, 0), lat * rad);
    return [mid + radius * u.x, mid - radius * u.y, u.z];
  };
  function draw() {
    ctx.clearRect(0, 0, size, size);
    let halo = ctx.createRadialGradient(mid, mid, 300, mid, mid, 362);
    halo.addColorStop(0, "#78faffb0");
    halo.addColorStop(1, "#4be8ff00");
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, size, size);
    ctx.beginPath();
    ctx.arc(mid, mid, radius, 0, Math.PI * 2);
    ctx.fillStyle = "#154870";
    ctx.fill();
    for (const tile of terrain) {
      if (project(tile.v)[2] < 0) continue;
      ctx.beginPath();
      for (const p of tile.face) {
        let [x, y] = project(p);
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.lineWidth = 1.25;
      ctx.strokeStyle = ctx.fillStyle = tile.color;
      ctx.stroke();
      ctx.fill();
    }
    ctx.save();
    ctx.beginPath();
    ctx.arc(mid, mid, radius, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = "#e0fff938";
    ctx.lineWidth = 1.35;
    for (let i = -180; i < 180; i += 30) {
      for (let meridian of [true, false]) {
        ctx.beginPath();
        for (let k = -180; k <= 180; k += 3) {
          const [x, y, z] = project(
            direction(meridian ? [0, k, i] : [0, i, k]),
          );
          if (z < 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }
    let shade = ctx.createRadialGradient(290, 246, 84, mid, mid, radius);
    shade.addColorStop(0, "#fff8ca12");
    shade.addColorStop(0.7, "#00163432");
    shade.addColorStop(0.95, "#0018299e");
    shade.addColorStop(1, "#9ffeff85");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, size, size);
    ctx.restore();
    markers = [];
    places.forEach((place, i) => {
      const [x, y, z] = project(direction(place));
      if (z < 0) return;
      markers.push({ x, y, i });
      ctx.beginPath();
      ctx.arc(x, y, 20, 0, Math.PI * 2);
      ctx.fillStyle =
        i === port ? "#f9b947" : completed.includes(i) ? "#136b54" : "#13212b";
      ctx.fill();
      ctx.strokeStyle = "#ffe5a1";
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.textAlign = "center";
      ctx.fillStyle = i === port ? "#28160d" : "white";
      ctx.font = "bold 24px Georgia";
      ctx.fillText(i + 1, x, y + 8);
    });
    if (flight) {
      const { to, t } = flight;
      const v = direction(places[port]),
        end = direction(places[to]);
      for (let i = 0; i <= 60; i++) {
        let [x, y, z] = project(
          v
            .clone()
            .lerp(end, i / 60)
            .normalize(),
        );
        if (z < 0) continue;
        ctx.fillStyle = i / 60 <= t ? "#fff49a" : "#ffffff70";
        ctx.fillRect(x - 3, y - 3, 6, 6);
      }
      ctx.save();
      ctx.translate(mid, mid);
      ctx.fillStyle = "#ffda72";
      ctx.strokeStyle = "#56302a";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-30, 5);
      ctx.lineTo(32, 5);
      ctx.lineTo(16, 19);
      ctx.lineTo(-17, 19);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 1);
      ctx.lineTo(0, -38);
      ctx.lineTo(24, 0);
      ctx.closePath();
      ctx.fillStyle = "#fff8d9";
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
  function focus(i) {
    lon = places[i][2];
    lat = places[i][1];
    draw();
  }
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, lon, lat };
  };
  canvas.onpointermove = (e) => {
    if (!drag || flight) return;
    lon = drag.lon - (e.clientX - drag.x) * 0.48;
    lat = Math.max(-85, Math.min(85, drag.lat + (e.clientY - drag.y) * 0.48));
    draw();
  };
  canvas.onpointercancel = () => (drag = null);
  canvas.onpointerup = (e) => {
    if (!drag || flight) return;
    let r = canvas.getBoundingClientRect();
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 7) {
      let m = markers.find(
        (m) =>
          Math.hypot(
            m.x - ((e.clientX - r.left) * size) / r.width,
            m.y - ((e.clientY - r.top) * size) / r.height,
          ) < 38,
      );
      if (m) select(m.i);
    }
    drag = null;
  };
  draw();
  return {
    focus,
    voyage(to, land) {
      const start = performance.now();
      function tick(now) {
        let t = Math.min(
          1,
          (now - start) /
            (matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 2400),
        );
        let v = direction(places[port])
          .lerp(direction(places[to]), t)
          .normalize();
        lon = Math.atan2(v.x, v.z) / rad;
        lat = Math.asin(v.y) / rad;
        flight = { to, t };
        draw();
        if (t === 1) land();
        else requestAnimationFrame(tick);
      }
      tick(start);
    },
  };
}
