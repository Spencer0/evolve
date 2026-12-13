document.querySelector("#begin").click();
// Runs inside the dev module via tests/play.cjs. Only normal game orders,
// purchases and travel are used. Turn off rendering and advance in 0.2s ticks.
const said = [];
const announce = say;
say = (m, ...rest) => {
  said.push(m);
  if (said.length > 4) said.shift();
  return announce(m, ...rest);
};
function check(ok, msg) {
  if (!ok)
    throw new Error(
      msg +
        " at " +
        place()[0] +
        " " +
        JSON.stringify(bags()) +
        " " +
        run.elapsed +
        " said: " +
        said.join(" | "),
    );
}
function tickFor(seconds) {
  for (let i = 0; i < Math.ceil(seconds * 5); i++) {
    check(!run.defeat, "Lost • " + run.defeat);
    simulate(0.2);
  }
}
function until(test, msg, timeout = 360) {
  const start = run.elapsed;
  while (!test()) {
    tickFor(1);
    if (run.elapsed - start >= timeout)
      console.log(
        JSON.stringify(
          units.map((u) => [
            u.kind,
            u.p.x.toFixed(2),
            u.p.z.toFixed(2),
            u.task?.type,
            u.load,
            u.shift,
          ]),
        ),
        JSON.stringify(jobs.map((t) => t.progress)),
      );
    check(run.elapsed - start < timeout, msg);
  }
}
const workers = () => units.filter((u) => u.kind === 0);
function assign(res, team) {
  if (!team.length) return;
  const source =
    res === 0 || res === 1
      ? nodes
          .filter(
            (n) =>
              n.type === (res ? "wood" : "food") && !n.fall && !(n.growth < 1),
          )
          .sort((a, b) => a.p.length() - b.p.length())[0]
      : field.find((n) => specialty(n) && n.index === res - 2);
  if (!source && res === 1) {
    // Island stripped: replant with seeds/survey tokens and wait for growth.
    for (let j = 0; j < 400 && seeds; j++) {
      const a = j * 2.4;
      const r = 11 + (j % 10);
      replant(point(Math.sin(a) * r, Math.cos(a) * r));
    }
    const growing = () =>
      nodes.some((n) => n.type === "wood" && !n.fall && !(n.growth < 1));
    if (!growing()) until(growing, "regrowth", 200);
    return assign(res, team);
  }
  check(source, "resource " + res);
  order(source, team);
}
function supply(fee) {
  if (!shortfall(fee)) return;
  const send = () => {
    const short = [0, 1, 2, 3, 4].filter((i) => fee[i] > bags()[i]);
    const team = workers().filter(
      (u) =>
        u.shift == null &&
        !u.load &&
        !(u.task && short.some((r) => r === (u.task.type === "wood" ? 1 : u.task.type === "food" ? 0 : u.task.index + 2))),
    );
    short.forEach((r, k) =>
      assign(r, team.filter((_, j) => j % short.length === k)),
    );
  };
  check(workers().some((u) => u.shift == null), "Insufficient workforce");
  send();
  until(() => {
    send();
    return !shortfall(fee);
  }, "supply " + fee, 900);
}
function learn(i) {
  if (learned(i)) return;
  let n = skills(era())[i];
  if (insightCost(i) && stock("insight") < insightCost(i)) {
    supply([120, 80, 0, 0, 0]);
    prod().mills[1].limit = insightCost(i);
    prod().mills[1].repeat = 4;
    if (!assigned(1).length) assignShift(1);
    until(() => stock("insight") >= insightCost(i), "produce insight");
  }
  supply(n.fee);
  research(i);
  if (i === 9) {
    check(!learned(9) && run.researchWork === 0, "Research must take time");
    const balance = bags().join();
    research(9);
    check(bags().join() === balance, "Duplicate charge");
    tickFor(10);
    check(run.researchWork > 0 && !learned(9), "Research must progress");
  } else check(learned(i), "Research " + n.name);
}
function organize() {
  const team = workers().filter((u) => u.shift == null);
  assign(2, team.slice(0, 3));
  assign(3, team.slice(3, 6));
  if (run.port) assign(4, team.slice(6, 9));
  assign(1, team.slice(9, 11));
  assign(0, team.slice(11, 13));
}
function develop() {
  check(travelLock(1), "ship required");
  supply([0, houseCost(), 0, 0, 0]);
  let slot;
  for (let j = 0; j < 150; j++) {
    let p = point(Math.sin(j) * 7, Math.cos(j) * 7);
    if ([...nodes, ...sites].every((n) => dist(p, n.p) > 2.8)) {
      slot = p;
      break;
    }
  }
  check(slot, "building plot");
  select(workers());
  build(slot);
  until(() => tech > era(), "building");
  if (!era()) {
    assign(0, workers());
    assign(1, workers());
    for (let i = 0; i < 2; i++) {
      until(() => wood >= housingPrice(), "housing");
      select([], camp);
      document.querySelector('[data-command="Housing"]').click();
    }
    assign(0, workers());
    check(population() >= 18, "Housing limit");
    const recruit = (k, msg) => {
      const n = units.length;
      until(() => food >= prices[k], msg);
      hire(k);
      check(units.length > n, "hire " + k);
    };
    while (units.length < 13) recruit(0, "worker cost");
    assign(0, workers());
    while (units.length < 18)
      recruit(units.length === 17 ? 5 : units.length === 16 ? 4 : 1, "guard cost");
  }
  if (!era()) {
    supply([0, facilities[1][2], 0, 0, 0]);
    select(workers().slice(0, 3));
    build(point(0, -6), false, 1);
    until(() => hasMill(1), "research hall");
  }
  if (era()) {
    openPanel("Skills");
    document
      .querySelector('[data-age="' + (era() - 1) + '"][data-choice="2"]')
      .click();
    atlas.close();
  } else {
    supply([0, basketPrice(), 0, 0, 0]);
    select([], camp);
    document.querySelector('[data-command="Baskets"]').click();
  }
  supply([0, millRankPrice(), 0, 0, 0]);
  showHall();
  document.querySelector("#millRank").click();
  atlas.close();
  check(hallRank() === era() + 1, "Upgrade Research hall");
  organize();
  learn(6);
}
function runMission() {
  const total = () =>
    [0, 1, 2, 3, 4].map((k) => jobs.reduce((n, t) => n + t.fee[k], 0));
  if (["grid", "light"].includes(mission())) supply(total());
  if (mission() === "sync") {
    supply(total());
    for (let i = 0; i < 3; i++)
      order(jobs[i], workers().slice(3 * i, 3 * i + 3));
    until(() => jobs.every((j) => j.done), "synchronize");
  } else
    for (const t of [...jobs].sort((a, b) => a.index - b.index)) {
      supply(t.fee);
      let crew = workers()
        .filter((u) => u.shift == null)
        .slice(-3);
      if (run.port)
        order(
          { p: t.p, attackMove: true },
          units.filter((u) => u.kind > 0),
        );
      order(t, crew);
      until(() => {
        if (!t.done && t.progress < 1 && !crew.some((u) => u.task === t))
          order(t, crew);
        return t.progress === 1;
      }, "work " + t.label);
      if (!t.done) {
        for (let i = 0; i < 38 && !t.done; i++) {
          if (t.traveler) order(t, crew);
          tickFor(2);
        }
      }
      check(t.done, "escort");
    }
  if (boss.hp) {
    let fighters = units.filter((u) => u.kind > 0);
    order({ p: point(0, 2) }, fighters);
    tickFor(20);
    for (let i = 0; i < 12 && boss.hp; i++) {
      until(() => fighters.every((u) => !u.down), "recover");
      order(boss, fighters);
      tickFor(22);
    }
    check(!boss.hp, "battle");
  }
  check(complete(), "port");
}
for (let epoch = 0; epoch < 5; epoch++) {
  develop();
  runMission();
  for (let i = 1; i <= 4; i++) {
    if (i === 3) learn(7);
    if (i === 4) {
      learn(9);
      check(!canAdvance(), "Last port still required");
    }
    check(!travelLock(i), "travel " + travelLock(i));
    travel(i);
    organize();
    tickFor(3);
    if (i === 1) {
      learn(0);
      learn(1);
      learn(3);
      learn(4);
      learn(2);
    }
    if (i === 2) learn(5);
    runMission();
    console.log("Cleared", place()[0], Math.round(run.elapsed));
  }
  check(run.done.length === 5, "all landings");
  until(() => learned(9), "Complete chapter project");
  check(canAdvance(), "All evolution requirements met");
  if (!planet) {
    supply([...evolveCost(), 0, 0, 0]);
    advance();
    check(transition.active, "evolution");
    transition.skip();
  }
}
check(won, "Victory");
console.log("Campaign complete", timeLabel(run.elapsed));
window.result = run.elapsed;
