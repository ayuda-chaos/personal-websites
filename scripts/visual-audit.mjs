// Local visual audit for the WebGL portfolio. Uses Brave's DevTools protocol so
// the canvas keeps painting even when an interactive browser tab is occluded.
import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";

const browserPath = "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser";
const out = process.argv[2] || "/private/tmp/aayush-visual-audit";
const baseUrl = process.argv[3] || "http://localhost:3001";
const statesOnly = process.argv.includes("--states-only");
const earlyEnter = process.argv.includes("--early-enter");
const gateOnly = process.argv.includes("--gate-only");
const desktopOnly = process.argv.includes("--desktop-only");
const perfOnly = process.argv.includes("--perf-only");
const port = 9300 + Math.floor(Math.random() * 400);
const profile = `${out}/brave-profile-${port}`;
await mkdir(out, { recursive: true });

const brave = spawn(browserPath, [
  "--headless=new", `--remote-debugging-port=${port}`,
  "--remote-debugging-address=127.0.0.1",
  `--user-data-dir=${profile}`, "--no-first-run", "--no-default-browser-check",
  "--enable-unsafe-swiftshader", "--disable-dev-shm-usage",
  "--window-size=1440,900", "about:blank",
], { stdio: "ignore" });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let page;
for (let i = 0; i < 100; i++) {
  try {
    const tabs = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    page = tabs.find((tab) => tab.type === "page");
    if (page) break;
  } catch {}
  await sleep(100);
}
if (!page) throw new Error("Brave DevTools did not start");

const ws = new WebSocket(page.webSocketDebuggerUrl);
await Promise.race([new Promise((resolve, reject) => {
  ws.onopen = resolve;
  ws.onerror = reject;
}), new Promise((_, reject) => setTimeout(() => reject(new Error("DevTools WebSocket timed out")), 5000))]);
let id = 0;
const pending = new Map();
const errors = [];
ws.onmessage = (event) => {
  const message = JSON.parse(event.data);
  if (message.id) {
    const item = pending.get(message.id);
    if (!item) return;
    pending.delete(message.id);
    if (message.error) item.reject(new Error(JSON.stringify(message.error)));
    else item.resolve(message.result);
  } else if (message.method === "Runtime.exceptionThrown") {
    errors.push(message.params.exceptionDetails.text);
  }
};
function send(method, params = {}) {
  const requestId = ++id;
  ws.send(JSON.stringify({ id: requestId, method, params }));
  return new Promise((resolve, reject) => {
    pending.set(requestId, { resolve, reject });
    setTimeout(() => {
      if (!pending.has(requestId)) return;
      pending.delete(requestId);
      reject(new Error(`${method} timed out`));
    }, 10_000);
  });
}
function fire(method, params = {}) {
  ws.send(JSON.stringify({ id: ++id, method, params }));
}
async function evaluate(expression) {
  const result = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
  return result.result.value;
}
async function waitForApp({ gate = false } = {}) {
  for (let i = 0; i < 40; i++) {
    try {
      const ready = await evaluate(`(() =>
        document.readyState === 'complete' &&
        document.fonts.status === 'loaded' &&
        !!document.querySelector('main') &&
        ${gate ? "!!document.querySelector('.gate-enter') && !!document.querySelector('.world-fade canvas')" : "true"}
      )()`);
      if (ready) return;
    } catch {}
    await sleep(500);
  }
  throw new Error(`App did not become ready${gate ? " at the gate" : ""}`);
}
async function waitForHydratedGate() {
  for (let i = 0; i < 80; i++) {
    try {
      const ready = await evaluate(`(() => {
        const button = document.querySelector('.gate-enter');
        return document.readyState === 'complete' && !!button &&
          Object.keys(button).some((key) => key.startsWith('__reactProps'));
      })()`);
      if (ready) return;
    } catch {}
    await sleep(250);
  }
  throw new Error("The server-rendered gate did not hydrate");
}
async function shot(label) {
  const result = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
  await writeFile(`${out}/${label}.png`, Buffer.from(result.data, "base64"));
}
// a real pointer click at the element's center — refuses to click through an
// overlay (elementFromPoint must resolve inside the target)
async function pointerClick(selector) {
 const point = await evaluate(`(() => {const e=document.querySelector(${JSON.stringify(selector)});if(!e)throw new Error('Missing '+${JSON.stringify(selector)});e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect();const x=r.left+r.width/2,y=r.top+r.height/2;const hit=document.elementFromPoint(x,y);if(!hit||!e.contains(hit))throw new Error('Obscured '+${JSON.stringify(selector)});return {x,y};})()`);
 await send('Input.dispatchMouseEvent',{type:'mouseMoved',...point});
 await send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...point});
 await send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...point});
}
async function report(label) {
  const state = await evaluate(`(() => ({
    title: document.title,
    width: innerWidth, height: innerHeight,
    scrollWidth: document.documentElement.scrollWidth,
    url: location.href,
    ready: document.readyState,
    webgl: !!document.createElement('canvas').getContext('webgl2'),
    gate: !!document.querySelector('.gate-shell'),
    gateButton: document.querySelector('.gate-enter')?.textContent?.trim(),
    gate3d: document.documentElement.classList.contains('gate-3d'),
    effectsReady: document.documentElement.classList.contains('world-effects-ready'),
    canvas: !!document.querySelector('.world-fade canvas'),
    canvasWidth: document.querySelector('.world-fade canvas')?.width,
    headings: [...document.querySelectorAll('main h1, main h2, main h3')].map(e => ({text:e.textContent?.trim().slice(0,100), size:getComputedStyle(e).fontSize, font:getComputedStyle(e).fontFamily, rect: (() => {const r=e.getBoundingClientRect(); return [Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)]})()})),
    outside: [...document.querySelectorAll('main a, main button, nav a, nav button')].filter(e => {const r=e.getBoundingClientRect(); return r.width && (r.right > innerWidth+2 || r.left < -2)}).map(e=>e.textContent?.trim().slice(0,50)),
  }))()`);
  console.log(JSON.stringify({ label, ...state }));
}
try {
  await send("Page.enable");
  await send("Runtime.enable");
  if (earlyEnter) {
    await send("Network.enable");
    await send("Network.setCacheDisabled", { cacheDisabled: true });
    await send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 220,
      downloadThroughput: 96_000,
      uploadThroughput: 48_000,
      connectionType: "cellular4g",
    });
  }
  for (const [mode, width, height, mobile] of (desktopOnly ? [
    ["desktop", 1440, 900, false],
  ] : statesOnly ? [
    ["mobile", 390, 844, true],
  ] : [
    ["desktop", 1440, 900, false],
    ["mobile", 390, 844, true],
  ])) {
    await send("Emulation.setDeviceMetricsOverride", {
      width, height, deviceScaleFactor: 1, mobile,
    });
    await send("Emulation.setTouchEmulationEnabled", { enabled: mobile, maxTouchPoints: 1 });
    fire("Page.navigate", { url: `${baseUrl}/?intro` });
    if (earlyEnter) await waitForHydratedGate();
    else await waitForApp({ gate: true });
    await sleep(800);
    await report(`${mode}-gate`);
    await shot(`${mode}-gate`);
    if (perfOnly) await sleep(250);
    const gateEnter = await evaluate("!!document.querySelector('.gate-enter')");
    if (gateEnter) {
      const gateStartedAt = Date.now();
      const frameProbe = perfOnly ? send("Runtime.evaluate", {
        expression: `new Promise((resolve) => {
          const samples = [];
          const longFrames = [];
          let gateDismissedAt = null;
          let previous = performance.now();
          const started = previous;
          const frame = (now) => {
            const interval = now - previous;
            samples.push(interval);
            if (interval > 32) longFrames.push({ atMs: now - started, intervalMs: interval });
            if (gateDismissedAt === null && !document.querySelector('.gate-shell')) {
              gateDismissedAt = now - started;
            }
            previous = now;
            if (now - started < 1500) requestAnimationFrame(frame);
            else {
              const sorted = [...samples].sort((a, b) => a - b);
              const percentile = (n) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * n))];
              resolve({
                frames: samples.length,
                averageMs: samples.reduce((sum, value) => sum + value, 0) / samples.length,
                p95Ms: percentile(0.95),
                p99Ms: percentile(0.99),
                over32ms: samples.filter((value) => value > 32).length,
                longFrames,
                gateDismissedAt,
              });
            }
          };
          requestAnimationFrame(frame);
        })`,
        returnByValue: true,
        awaitPromise: true,
      }) : null;
      await evaluate("document.querySelector('.gate-enter').click()");
      if (!perfOnly) {
        await sleep(140);
        await shot(`${mode}-door-start`);
        await sleep(260);
        await shot(`${mode}-door-opening`);
      }
      if (frameProbe) {
        const frameResult = await frameProbe;
        console.log(JSON.stringify({ label: `${mode}-gate-duration`, ms: frameResult.result.value.gateDismissedAt }));
        console.log(JSON.stringify({ label: `${mode}-gate-frames`, ...frameResult.result.value }));
      } else {
        for (let i = 0; i < 40; i++) {
          if (!(await evaluate("!!document.querySelector('.gate-shell')"))) break;
          await sleep(50);
        }
        console.log(JSON.stringify({ label: `${mode}-gate-duration`, ms: Date.now() - gateStartedAt }));
      }
      await sleep(350);
    }
    await evaluate('document.fonts.ready.then(()=>true)');
    await report(`${mode}-home`);
    await shot(`${mode}-home`);
    if (gateOnly) continue;
    if (earlyEnter) continue;
    if (statesOnly) {
      if (await evaluate("!!document.querySelector('.nav-menu-button')")) {
        await evaluate("document.querySelector('.nav-menu-button').click()");
      }
      await sleep(700);
      await evaluate('document.fonts.ready.then(()=>true)');
      await report(`${mode}-menu`);
      await shot(`${mode}-menu`);
      if (await evaluate("!!document.querySelector('.nav-menu-button')")) {
        await evaluate("document.querySelector('.nav-menu-button').click()");
      }
      await evaluate("window.dispatchEvent(new CustomEvent('house-knock'))");
      await sleep(1200);
      await evaluate('document.fonts.ready.then(()=>true)');
      await report(`${mode}-foyer`);
      await shot(`${mode}-foyer`);
      if (await evaluate("!!document.querySelector('.foyer-leave')")) {
        await pointerClick('.foyer-leave');
      }
      await sleep(500);
      if (await evaluate("!!document.querySelector('.companion-launch')")) {
        await pointerClick('.companion-launch');
      }
      await sleep(900);
      await evaluate('document.fonts.ready.then(()=>true)');
      await report(`${mode}-companion`);
      await shot(`${mode}-companion`);
      // close the console with a real Escape, then open the booking desk
      for (const type of ["keyDown", "keyUp"]) {
        await send("Input.dispatchKeyEvent", {
          type, key: "Escape", code: "Escape", windowsVirtualKeyCode: 27,
        });
      }
      await evaluate("location.hash = '#links'");
      await sleep(1700);
      if (await evaluate("!!document.querySelector('.desk-act')")) {
        await pointerClick('.desk-act');
      }
      await sleep(1000);
      await evaluate('document.fonts.ready.then(()=>true)');
      await report(`${mode}-booking-open`);
      await shot(`${mode}-booking-open`);
      continue;
    }
    for (const room of ["about", "journey", "mind", "writing", "thoughts", "work", "links"]) {
      await evaluate(`location.hash = '#${room}'`);
      await sleep(1700);
      await evaluate('document.fonts.ready.then(()=>true)');
      await report(`${mode}-${room}`);
      await shot(`${mode}-${room}`);
    }
    fire("Page.navigate", { url: `${baseUrl}/essay` });
    await waitForApp();
    await sleep(800);
    await report(`${mode}-essay`);
    await shot(`${mode}-essay`);
  }
  await writeFile(`${out}/errors.json`, JSON.stringify(errors, null, 2));
} finally {
  ws.close();
  brave.kill();
}
