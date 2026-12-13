// Fast checks while the game is iterating:
// 1. campaign bot: plays the full game on a game clock (no rendering).
// 2. smoke: the core click flow (unit -> Build -> facility, building menus).
// Run one with `node tests/play.cjs campaign` or `node tests/play.cjs smoke`.
const { chromium } = require("playwright");
const fs = require("node:fs");
const assert = require("node:assert/strict");

const only = process.argv[2];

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
      (fs.existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    if (only !== "smoke") await campaign(browser, url);
    if (only !== "campaign") await smoke(browser, url);
  } finally {
    await browser.close();
    await server.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

async function inject(page, extra) {
  await page.addInitScript(() => (window.requestAnimationFrame = () => {}));
  await page.route("**/main.js*", async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: (await response.text()) + "\n" + extra });
  });
}

async function campaign(browser, url) {
  const started = Date.now();
  const page = await browser.newPage({ viewport: { width: 700, height: 500 } });
  page.on("pageerror", (e) => console.error(e));
  page.on("console", (m) => console.log(m.text()));
  await inject(page, fs.readFileSync(__dirname + "/campaign.js", "utf8"));
  await page.goto(url, { timeout: 300000 });
  if (!(await page.evaluate(() => window.result)))
    throw Error("Campaign did not reach victory");
  console.log("Campaign bot passed in", ((Date.now() - started) / 1000).toFixed(1) + "s");
  await page.close();
}

async function smoke(browser, url) {
  const p = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await inject(
    p,
    `window.qa={
      crew:()=>select(units.filter(u=>!u.kind&&!u.down)),
      pick:i=>select([],i==null?camp:millSite(i)),
      rich:()=>{food=wood=4000;run.stores=[140,140,0];hud()},
      pass:s=>{for(let i=0;i<s*5;i++)simulate(.2);hud()},
      place:(x,z)=>build(point(x,z)),
      built:()=>sites.map(t=>[t.name,t.progress]),
      tech:()=>tech,
    }`,
  );
  await p.goto(url);
  await p.locator("#begin").click();
  const click = (sel) => p.locator(sel).first().click({ timeout: 8000 });
  const visible = (cmd) => p.locator(`[data-command="${cmd}"]`).first().isVisible();

  // No global dock: menus live on units and buildings.
  assert(await p.locator("#navigation [data-page=Industry]").isHidden());

  // Unit -> Build -> list -> Back.
  await p.evaluate(() => qa.crew());
  await click('[data-command="Build"]');
  assert(await visible("Cookhouse"), "build list shows facilities");
  await click('[data-command="Back"]');
  assert(!(await visible("Cookhouse")), "Back closes the build list");

  // Build the age house, then a Research hall, through the list.
  await p.evaluate(() => qa.rich());
  await p.evaluate(() => qa.crew());
  await click('[data-command="Build"]');
  await click('[data-command="Workshop"]');
  await p.evaluate(() => qa.place(0, 6));
  await p.evaluate(() => qa.pass(40));
  assert.equal(await p.evaluate(() => qa.tech()), 1, "Workshop built");

  await p.evaluate(() => qa.crew());
  await click('[data-command="Build"]');
  await click('[data-command="Research hall"]');
  await p.evaluate(() => qa.place(-4, 6));
  await p.evaluate(() => qa.pass(60));

  // Building menus disclose the management screens.
  await p.evaluate(() => qa.pick());
  assert(await visible("Voyage"), "camp offers Voyage");
  assert(await visible("Journal"), "camp offers Journal");
  await p.evaluate(() => qa.pick(1));
  assert(await visible("Skills"), "Research hall offers Skills");
  await click('[data-command="Production"]');
  assert(await p.locator("#atlas").isVisible(), "Production opens");

  assert.deepEqual(errors, []);
  console.log("Smoke flow passed");
  await p.close();
}
