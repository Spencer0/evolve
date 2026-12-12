const card = document.createElement("aside");
card.id = "lore";
card.role = "tooltip";
card.hidden = true;
document.body.append(card);
let active, render, timer;
export function hideTip() {
  clearTimeout(timer);
  active?.removeAttribute("aria-describedby");
  active = null;
  card.hidden = true;
}
export function refreshTip() {
  if (!active) return;
  if (!active.isConnected) return hideTip();
  const {
    title,
    category,
    icon = "",
    text,
    stats = [],
    footer = "",
  } = render();
  const content = `<div class="crest">${icon}<div><small>${category}</small><strong>${title}</strong></div></div><p>${text}</p>${stats.length ? `<div class="traits">${stats.map(([label, value]) => `<div><em>${value}</em>${label}</div>`).join("")}</div>` : ""}${footer ? `<div class="terms">${footer}</div>` : ""}`;
  if (card.innerHTML !== content) card.innerHTML = content;
  const r = active.getBoundingClientRect(),
    w = card.offsetWidth,
    h = card.offsetHeight;
  const top = active.closest("footer")?.getBoundingClientRect().top ?? r.top;
  card.style.left =
    Math.max(6, Math.min(innerWidth - w - 6, r.left + (r.width - w) / 2)) +
    "px";
  card.style.top =
    Math.max(
      6,
      Math.min(
        innerHeight - h - 6,
        top > h + 16 ? top - h - 12 : r.bottom + 10,
      ),
    ) + "px";
}
export function tip(el, describe) {
  function show() {
    hideTip();
    active = el;
    render = describe;
    card.hidden = false;
    el.setAttribute("aria-describedby", card.id);
    refreshTip();
  }
  let held = false,
    pressedAt;
  el.addEventListener("pointerenter", (e) => {
    if (e.pointerType !== "touch") show();
  });
  el.addEventListener("pointerleave", (e) => {
    if (e.pointerType !== "touch" && active === el) hideTip();
  });
  el.addEventListener("focus", () => {
    if (el.matches(":focus-visible")) show();
  });
  el.addEventListener("blur", () => {
    if (active === el) hideTip();
  });
  el.addEventListener("pointerdown", (e) => {
    held = false;
    pressedAt = e.timeStamp;
    if (e.pointerType === "touch")
      timer = setTimeout(() => {
        held = true;
        show();
      }, 420);
  });
  el.addEventListener("pointerup", (e) => {
    // GPU stalls can delay timers until after the release event.
    if (e.pointerType === "touch" && e.timeStamp - pressedAt >= 420) {
      held = true;
      show();
    }
  });
  el.addEventListener("contextmenu", (e) => e.preventDefault());
  el.addEventListener(
    "click",
    (e) => {
      if (held && e.detail !== 0) {
        e.stopImmediatePropagation();
        e.preventDefault();
        held = false;
      } else hideTip();
    },
    true,
  );
}
document.addEventListener("pointerdown", hideTip, true);
for (const name of ["pointerup", "pointercancel"])
  document.addEventListener(name, () => clearTimeout(timer), true);
window.addEventListener("blur", hideTip);
window.addEventListener(
  "keydown",
  (e) => {
    if (e.key === "Escape" && active) {
      hideTip();
      e.stopImmediatePropagation();
    }
  },
  true,
);
