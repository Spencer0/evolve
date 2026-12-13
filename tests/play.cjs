const { chromium } = require("playwright");
const fs = require("node:fs");
const assert = require("node:assert/strict");
const { existsSync } = fs;

(async () => {
  const { createServer } = await import("vite");
  const server = await createServer({
    logLevel: "error",
    server: { host: "127.0.0.1", port: 0, hmr: false },
  });
  await server.listen();
  const url = server.resolvedUrls.local[0];
  const browser = await chromium.launch({
    executablePath:
      process.env.CHROME_PATH ||
      (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 700, height: 500 },
    });
    page.on("pageerror", (e) => console.error(e));
    page.on("console", (m) => console.log(m.text()));
    await page.addInitScript(() => {
      window.requestAnimationFrame = () => {};
    });
    await page.route("**/main.js*", async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body:
          (await response.text()) +
          "\n" +
          fs.readFileSync(__dirname + "/campaign.js", "utf8"),
      });
    });
    await page.goto(url, { timeout: 900000 });
    if (!(await page.evaluate(() => window.result)))
      throw Error("Campaign did not reach victory");
    await page.close();
    await checkColony(browser, url);
    await checkVoyage(browser, url);
    await checkExpedition(browser, url);
  } finally {
    await browser.close();
    await server.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

// A seeded test fixture exercises the actual menus and persistence.
async function checkColony(b, url) {
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
  p.on("pageerror", (e) => console.log("ERROR", e.message));
  p.on("response", (r) => {
    if (r.status() >= 400) console.log(r.status(), r.url());
  });
  await p.addInitScript(() => (window.requestAnimationFrame = () => {}));
  await p.route("**/main.js*", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body:
        (await response.text()) +
        `
 window.pass=seconds=>{for(let i=0;i<seconds*10;i++){time+=.1;units.forEach(u=>step(u,.1));forest(.1);fieldTick(.1);manufacture(.1)}hud()}
 window.construct=(x,z)=>{build(point(x,z));pass(30);console.log(JSON.stringify(sites.map(t=>[t.name,t.progress])))}
 window.state=()=>({gear:units[0].gear,buffs:prod().buffs,mills:prod().mills,inv:inv(),tech,mode,sel:sel.length,sites:sites.map(t=>t.name),pos:units.map(u=>u.shift)})
 window.start=()=>{food=900;wood=900;run.stores=[140,140,0];construct(0,6)}
 window.chapterSetup=()=>{
   food=wood=900;run.stores=[150,150,150];run.done=[0,1,2,5]
   run.learned=[0,1,3,4,6,7]
   const locked=!!travelLock(3)
   run.learned.push(2)
   const one=!travelLock(3)&&!!travelLock(4)
   run.learned.push(5)
   const two=!travelLock(4)
   run.done.push(3)
   select([],camp)
   return [locked,one,two]
 }
 window.project=()=>({work:run.researchWork, learned:learned(9), ready:canAdvance()})
 window.lastPort=()=>{run.done.push(4);select([],camp)}
 window.store=saveGame
 hud()
 `,
    });
  });
  await p.goto(url);
  await p.locator("#begin").click();
  assert(await p.locator("#navigation [data-page=Industry]").isHidden());
  assert(await p.locator("#navigation [data-page=Gear]").isHidden());
  await p.evaluate(() => start());
  assert(await p.locator("#navigation [data-page=Industry]").isVisible());
  assert(await p.locator("#navigation [data-page=Gear]").isHidden());
  const click = async (sel) => p.locator(sel).first().click({ timeout: 12000 });
  for (let [mill, x, z] of [
    [0, 0, -6],
    [2, 4.8, 2.5],
    [1, -4, 6],
  ]) {
    await click("#navigation [data-page=Industry]");
    await click('[data-mill="' + mill + '"]');
    await click("#plan");
    await p.evaluate(([x, z]) => construct(x, z), [x, z]);
  }

  await click("#navigation [data-page=Industry]");
  await click('[data-mill="0"]');
  await click('[data-make="0"]');
  await click('[data-mill="1"]');
  await click('[data-auto="4"]');
  await click('[data-mill="2"]');
  await click('[data-make="8"]');

  await click("#closeAtlas");
  await p.evaluate(() => pass(45));

  await click("#navigation [data-page=Industry]");
  await click('[data-eat="stew"]');
  await click("#atlas [data-page=Gear]");
  await click('[data-unit="0"]');
  await click('[data-fit="fang"]');

  await p.evaluate(() => store());
  await p.reload();
  await p.locator("#begin").click();
  const data = await p.evaluate(() => state());
  assert.equal(data.gear.Weapon, "fang");
  assert.equal(data.sites.length, 4);
  assert(data.buffs.stew > 0);
  assert.equal(data.inv.insight, 6);
  assert.equal(data.mills[1].active, null);
  assert.equal(data.mills[1].repeat, 4);
  assert(data.pos.includes(1));
  await click("#navigation [data-page=Gear]");
  await click('[data-unit="0"]');
  await click('[data-clear="Weapon"]');
  assert.equal((await p.evaluate(() => state())).inv.fang, 1);
  console.log(
    "Progressive menus, save, stock targets, meals and equipment passed",
  );
  await click("#closeAtlas");
  assert.deepEqual(await p.evaluate(() => chapterSetup()), [true, true, true]);
  const evolve = p.locator('[data-command="Evolve"]');
  const final = p.locator('[data-node="9"]');
  assert.equal(await evolve.count(), 0);
  await click('[data-command="Progress"]');
  assert(await final.isDisabled());
  await click("#hallShortcut");
  await click("#millRank");
  await click("#atlas [data-page=Skills]");
  assert(await final.isDisabled(), "Missing tribe upgrade");
  await click("#closeAtlas");
  await click('[data-command="Baskets"]');
  await click('[data-command="Progress"]');
  await click('[data-node="9"]');
  await p.evaluate(() => pass(12));
  const partial = await p.evaluate(() => project());
  assert(partial.work > 0 && !partial.learned);
  await click("#navigation [data-page=Skills]");
  await click("#staffProject");
  await click("#less");
  await click("#closeAtlas");
  await p.evaluate(() => {
    pass(30);
    store();
  });
  await p.reload();
  await click("#begin");
  assert.deepEqual(
    await p.evaluate(() => project()),
    partial,
    "Unstaffed progress and save",
  );
  await click("#navigation [data-page=Skills]");
  await click("#staffProject");
  await click("#more");
  await click("#closeAtlas");
  await p.evaluate(() => pass(95));
  assert.deepEqual(
    await p.evaluate(() => project()),
    { work: null, learned: true, ready: false },
    "Optional port cannot replace a main port",
  );
  await p.evaluate(() => lastPort());
  assert(await evolve.isVisible());
  console.log(
    "Mastery gates, hall and tribe upgrades, project staffing, save and evolution passed",
  );
  await p.close();
}

async function checkVoyage(b, url) {
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  p.on("pageerror", (e) => console.log("ERROR", e.message));
  await p.addInitScript(() => {
    const raf = window.requestAnimationFrame;
    window.requestAnimationFrame = (f) => (f.name === "frame" ? null : raf(f));
  });
  await p.route("**/main.js*", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body:
        (await response.text()) +
        `
 window.testShip=()=>{
 food=300;wood=300;run.stores=[90,90,0]
 build(point(0,6));workOn(pending(),12)
 page="Skills";research(6);order(jobs[0])
 for(let i=0;i<400;i++){for(let u of units)step(u,.1);fieldTick(.1)}
 hud()
 }
 window.arrived=()=>{hud();renderer.render(scene,cam);return place()[0]}
 hud()
 `,
    });
  });
  await p.goto(url);
  await p.locator("#begin").click();
  const click = (sel) => p.locator(sel).first().click({ timeout: 12000 });
  await click("#navigation [data-page=Globe]");
  await click('[data-id="1"]');
  assert(await p.locator("#go").isDisabled());
  await click("#closeAtlas");
  await p.evaluate(() => testShip());
  await click("#navigation [data-page=Globe]");
  await click('[data-id="1"]');
  await click("#go");
  await p.locator("#atlas").waitFor({ state: "hidden", timeout: 11000 });
  assert.equal(await p.evaluate(() => arrived()), "Shellwater");
  console.log("Boat gate and travel passed");
}

async function checkExpedition(browser, url) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript(() => (window.requestAnimationFrame = () => {}));
  await p.route("**/main.js*", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body:
        (await response.text()) +
        `
    window.qa={
      // Compare the actual framebuffer before/after scouting. The old fog
      // plane tinted open water inside its four corners.
      fog(){
        zoom=56;camera()
        const gl=renderer.getContext()
        function sample(){
          renderer.render(scene,cam)
          return [[-24,-24],[24,-24],[-24,24],[24,24],[-16,6],[16,-6]].map(([x,z])=>{
            const pos=project(point(x,z))
            const rgba=new Uint8Array(4)
            gl.readPixels(Math.floor(pos.x),innerHeight-1-Math.floor(pos.y),1,1,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
            return Array.from(rgba)
          })
        }
        const start=sample(), explored={seen:[]}
        air.reveal(explored,point(-16,6),6.8)
        const trail=sample()
        air.reveal({},point(0,0),80)
        const clear=sample()
        air.reset(geo,locationData(),era())
        const restored=sample()
        resetView()
        return {start,trail,clear,restored}
      },
      selected:()=>sel.length,
      pause:()=>paused,
      save(){
        order(nodes.find(n=>n.type==="wood"),units.slice(0,2))
        units[0].queue.push({p:point(4,4)})
        saveGame()
      },
      resumed:()=>[units[0].task?.type,units[0].queue.length,units[0].queue[0]?.p.x],
      lost(){units.forEach(u=>hurt(u,999));fieldTick(.1)},
      restored:()=>!run.defeat&&units.every(u=>!u.down&&u.hp===100),
      raid(){
        run.done=[0];travel(5)
        let optional=jobs.length===0&&!complete()&&requiredPorts()===1
        locationData().nextRaid=.1;fieldTick(.2)
        return [optional,battle.active().filter(m=>m.raid).length]
      },
      boss(){
        travel(3);jobs.forEach(t=>t.done=true)
        const guard=spawn(1,0,-13.6)
        order(boss,[guard])
        simulate(.1)
        const full=guard.hp===100
        boss.hp=boss.max*.31
        simulate(.1)
        return [full,boss.phase,battle.active().filter(m=>m.raid).length]
      },
      plan(){
       run.age=1;stage=1
       return planRecipe(11).orders
      }
    }
   `,
    });
  });
  await p.goto(url);
  const click = (s) => p.locator(s).click({ timeout: 10000 });
  await click("#begin");
  const { start, trail, clear, restored } = await p.evaluate(() => qa.fog());
  assert.deepEqual(
    start.slice(0, 4),
    clear.slice(0, 4),
    "Fog reached open water",
  );
  assert.notDeepEqual(start[4], clear[4], "Missing fog on land");
  assert.deepEqual(trail[4], clear[4], "Scout did not reveal its own position");
  assert.deepEqual(trail[5], start[5], "Scout revealed the opposite shore");
  assert.deepEqual(restored, start, "Fog changed after reloading the island");
  console.log("Rendered shoreline fog and scout trail passed");
  await p.keyboard.press("Control+1");
  await p.keyboard.press("Escape");
  await p.keyboard.press("1");
  assert.equal(await p.evaluate(() => qa.selected()), 4);
  await click("#pause");
  await click("#help");
  await p.keyboard.press("Escape");
  assert(await p.evaluate(() => qa.pause()));
  assert.equal(await p.evaluate(() => qa.selected()), 4);
  assert(await p.locator("#lore").isHidden());
  await p.keyboard.press("j");
  assert(await p.locator("#atlas").isVisible());
  await p.keyboard.press("Escape");
  await click("#pause");
  await p.evaluate(() => qa.save());
  await p.reload();
  await click("#begin");
  assert.deepEqual(await p.evaluate(() => qa.resumed()), ["wood", 1, 4]);
  await p.evaluate(() => qa.lost());
  await click("#resume");
  assert(await p.evaluate(() => qa.restored()));
  assert.deepEqual(await p.evaluate(() => qa.raid()), [true, 2]);
  assert.deepEqual(await p.evaluate(() => qa.boss()), [true, 3, 2]);
  assert.deepEqual(await p.evaluate(() => qa.plan()), [8, 19, 11]);
  assert.deepEqual(errors, []);
  console.log(
    "Groups, help, pause, order restoration, retry, optional port, raid, phases and recipe dependencies passed",
  );
  await p.close();
}
