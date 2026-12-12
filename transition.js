import * as T from "three";
import { character, group, tau } from "./art";

const veil = document.createElement("div");
veil.id = "ascension";
veil.hidden = true;
veil.innerHTML =
  '<div class="burst"></div><section aria-live="polite"><small></small><h1></h1><p></p></section><button>Skip</button>';
document.body.append(veil);
const stageScene = new T.Scene(),
  lens = new T.PerspectiveCamera(36, 1, 0.1, 60);
const key = new T.DirectionalLight(0xffefd5, 3);
key.position.set(-3, 5, 5);
const rim = new T.PointLight(0x55ffff, 10, 8);
rim.position.set(0, 1, -1);
stageScene.add(key, rim, new T.HemisphereLight(0xedfaff, 0x82a3cd, 1.65));
const avatar = group(stageScene),
  rings = [],
  stars = [];
const gem = new T.OctahedronGeometry(0.044);
const amber = new T.MeshBasicMaterial({ color: 0xffdd8d });
const mint = new T.MeshBasicMaterial({ color: 0x68ffef });
for (let i = 0; i < 180; i++) {
  let m = new T.Mesh(gem, i % 2 ? amber : mint);
  stars.push(m);
  stageScene.add(m);
}
for (let i = 0; i < 4; i++) {
  let m = new T.Mesh(
    new T.TorusGeometry(1.25, 0.013, 5, 96),
    i % 2 ? amber : mint,
  );
  rings.push(m);
  stageScene.add(m);
}
let audio;
function chime() {
  if (!window.AudioContext || !navigator.userActivation?.hasBeenActive) return;
  audio ??= new AudioContext();
  audio.resume();
  for (const [i, f] of [
    261.63, 392, 523.25, 659.25, 784, 1046.5, 1308.13,
  ].entries()) {
    const osc = audio.createOscillator(),
      gain = audio.createGain(),
      at = audio.currentTime + [0, 0.41, 0.77, 1.06, 1.29, 1.87, 2.04][i];
    osc.frequency.value = f;
    osc.connect(gain);
    gain.connect(audio.destination);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(0.046, at + 0.045);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 1.55);
    osc.start(at);
    osc.stop(at + 1.6);
  }
}
const smooth = T.MathUtils.smoothstep;
export const transition = {
  active: false,
  start(renderer, stage, resources, title, commit) {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    Object.assign(this, {
      active: true,
      renderer,
      stage,
      resources,
      title,
      commit,
      still,
      startTime: performance.now(),
      changed: false,
    });
    stageScene.background = new T.Color(
      [0x102a30, 0x322137, 0x112440, 0x190f37][stage],
    );
    avatar.clear();
    this.figure = character(avatar, stage, 0);
    veil.querySelector("small").textContent =
      stage === 3 ? "Interstellar voyage" : "Evolution";
    veil.querySelector("h1").textContent =
      stage === 3 ? "Beyond Earth" : "A new age stirs";
    veil.querySelector("p").textContent = "";
    veil.hidden = false;
    document.body.classList.add("evolving");
    document.activeElement?.blur();
    if (!still) chime();
    this.frame(this.startTime);
  },
  change() {
    if (this.changed) return;
    this.changed = true;
    this.commit();
    avatar.clear();
    this.figure = character(avatar, Math.min(3, this.stage + 1), 0);
    const [food, wood, land] = this.resources;
    veil.querySelector("small").textContent =
      this.stage === 3 ? "Colony founded" : land;
    veil.querySelector("h1").textContent = this.title;
    veil.querySelector("p").textContent = food + "   ◆   " + wood;
  },
  skip() {
    if (!this.active) return;
    this.change();
    this.active = false;
    veil.hidden = true;
    document.body.classList.remove("evolving");
  },
  frame(now) {
    const t = (now - this.startTime) / 1000;
    if (this.still || t >= 1.85) this.change();
    if (t >= (this.still ? 1.4 : 4.35)) {
      this.skip();
      return;
    }
    const phase = this.still ? 3.3 : t;
    const surge = smooth(phase, 0, 1.86) - smooth(phase, 1.86, 3.2);
    const flash = this.still ? 0 : smooth(t, 1.5, 1.85) - smooth(t, 1.95, 2.52);
    veil.querySelector(".burst").style.opacity = flash;
    const spin = this.still ? 0 : smooth(t, 0, 2.8);
    const angle = -0.53 + spin * (tau + 0.81);
    const range =
      (6.6 + 0.46 * this.stage - surge * 1.12) *
      Math.max(1, (0.76 * innerHeight) / innerWidth);
    lens.aspect = innerWidth / innerHeight;
    lens.updateProjectionMatrix();
    lens.position.set(
      Math.sin(angle) * range,
      2.05 + surge,
      Math.cos(angle) * range,
    );
    lens.lookAt(0, 0.69, 0);
    avatar.position.y = 0.23 + surge * 0.59 + 0.06 * Math.sin(phase * 4);
    avatar.scale.setScalar(this.changed ? 0.93 : 1);
    this.figure.arms.forEach(
      (a, i) => (a.rotation.z = (i ? 1 : -1) * (0.24 + surge * 1.15)),
    );
    rim.intensity = 12 + surge * 68;
    key.intensity = 3 + flash * 32;
    stars.forEach((m, i) => {
      let a = i * 2.4 + phase * 0.38,
        r = 0.83 + (i % 21) * 0.17 + smooth(phase, 1.85, 2.65) * 1.13;
      m.position.set(
        r * Math.cos(a),
        ((i * 0.487 + phase * (0.68 + (i % 3) * 0.13)) % 6) - 1.55,
        r * Math.sin(a),
      );
      m.scale.set(0.5, 1 + surge * 3, 0.5);
    });
    rings.forEach((m, i) => {
      m.rotation.set(
        Math.PI / 2 + Math.sin(phase * 1.6 + i) * (0.12 + i * 0.18),
        0.2 * i,
        phase,
      );
      m.position.y = 0.17 + i * (0.23 + surge * 0.41);
      m.scale.setScalar(1.18 + i * 0.15 - surge * 0.44);
    });
    this.renderer.render(stageScene, lens);
  },
};
veil.querySelector("button").onclick = () => transition.skip();
