// Original Web Audio score. The same motifs slow down in menus and pick up
// a bass pulse when the party is engaged.
export const settings = {
  volume: 0.38,
  quality: "Balanced",
  still: matchMedia("(prefers-reduced-motion: reduce)").matches,
  large: false,
  contrast: false,
  edge: false,
  guide: true,
  bindings: {},
};
try {
  Object.assign(settings, JSON.parse(localStorage.getItem("wild-options")));
} catch {}
let ctx,
  bus,
  beat = 0,
  age = 0,
  state = "menu",
  next = 0;
export function applySettings() {
  if (bus) bus.gain.value = settings.volume;
  document.body.classList.toggle("large", settings.large);
  document.body.classList.toggle("contrast", settings.contrast);
  document.body.classList.toggle("still", settings.still);
  try {
    localStorage.setItem("wild-options", JSON.stringify(settings));
  } catch {}
}
const songs = [
  [0, 7, 12, 14, 16, 12, 7, 4, 9, 12, 7, 2, 4, 7, 2, 0],
  [0, 3, 7, 10, 7, 3, 2, -2, 0, 7, 12, 10, 5, 3, 2, 0],
  [0, 4, 7, 9, 11, 7, 4, 7, 5, 9, 12, 7, 4, 2, 7, 0],
  [0, 7, 14, 19, 16, 9, 4, 11, 2, 9, 16, 14, 7, 11, 4, 0],
  [0, 5, 10, 12, 17, 15, 10, 5, 3, 10, 12, 19, 15, 12, 5, 3],
];
function tone(f, t, volume, wave = "sine", delay = 0, end = f) {
  if (!ctx || !settings.volume) return;
  let o = ctx.createOscillator(),
    g = ctx.createGain(),
    start = ctx.currentTime + delay;
  o.type = wave;
  o.frequency.setValueAtTime(f, start);
  o.frequency.exponentialRampToValueAtTime(end, start + t);
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(volume, start + 0.018);
  g.gain.exponentialRampToValueAtTime(0.0001, start + t);
  o.connect(g);
  g.connect(bus);
  o.start(start);
  o.stop(start + t + 0.01);
}
let wind, gust;
function ambience() {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  noise.loop = true;
  wind = ctx.createBiquadFilter();
  wind.type = "lowpass";
  gust = ctx.createGain();
  gust.gain.value = 0;
  noise.connect(wind);
  wind.connect(gust);
  gust.connect(bus);
  noise.start();
}
function score() {
  if (document.hidden || ctx.currentTime < next) return;
  wind.frequency.setTargetAtTime(
    [640, 1260, 310, 810, 510][age],
    ctx.currentTime,
    0.8,
  );
  gust.gain.setTargetAtTime(
    0.045 + 0.025 * Math.sin(ctx.currentTime * 0.5),
    ctx.currentTime,
    0.8,
  );
  const combat = state === "battle",
    menu = state === "menu",
    base = [196, 146.83, 174.61, 220, 164.81][age];
  next =
    ctx.currentTime +
    (menu ? 0.66 : combat ? 0.23 : [0.42, 0.56, 0.36, 0.43, 0.51][age]);
  const f = base * 2 ** (songs[age][beat % 16] / 12);
  tone(f, menu ? 1.9 : 1, 0.055, age === 2 ? "triangle" : "sine");
  if (beat % 4 === 0) tone(base / 2, 2, 0.095, "triangle");
  if (combat) tone(120, 0.21, 0.13, "sine", 0, 42);
  if (!menu && beat % 16 === 3)
    tone(
      [1640, 740, 510, 1220, 2300][age],
      0.39,
      0.028,
      "sine",
      0.2,
      age === 0 ? 2300 : 350,
    );
  beat++;
}
function enable() {
  if (!window.AudioContext || ctx) return;
  ctx = new AudioContext();
  bus = ctx.createGain();
  bus.connect(ctx.destination);
  applySettings();
  ambience();
  setInterval(score, 100);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) ctx.suspend();
    else ctx.resume();
  });
}
addEventListener("pointerdown", enable, { once: true });
addEventListener("keydown", enable, { once: true });
document.addEventListener("click", (e) => {
  if (e.target.closest("button")) sound("ui");
});
export function music(a, s) {
  age = a;
  state = s;
}
const last = {};
export function sound(id) {
  if (!ctx || !settings.volume || ctx.currentTime - (last[id] ?? -1) < 0.12)
    return;
  last[id] = ctx.currentTime;
  if (id === "evolve" || id === "win") {
    [0, 4, 7, 12, 16, 19]
      .slice(0, id === "win" ? 3 : 6)
      .forEach((p, i) =>
        tone(
          294 * 2 ** (p / 12),
          1.2,
          0.15,
          "sine",
          i * (id === "win" ? 0.1 : 0.31),
        ),
      );
    return;
  }
  if (id === "order" || id === "select") {
    const n = id === "order" ? 293 : 418;
    tone(n, 0.14, 0.1, "triangle", 0, n * 1.43);
    tone(n * 1.32, 0.19, 0.08, "triangle", 0.12, n * 0.82);
    return;
  }
  let [f, end, t] = {
    alarm: [490, 215, 0.65],
    gather: [730, 1230, 0.18],
    build: [185, 70, 0.16],
    hit: [149, 38, 0.19],
    ui: [680, 495, 0.09],
  }[id] || [490, 260, 0.1];
  tone(f, t, id === "ui" ? 0.038 : 0.12, "triangle", 0, end);
}
