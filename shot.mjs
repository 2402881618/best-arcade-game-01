// Screenshot driver for Starlight Salvage: launches the cached headless
// Chromium, opens the game over CDP, and captures JPEG screenshots.
// Usage: node shot.mjs <url> <out.jpg> [waitMs] [keyEventsJson]
// keyEventsJson: e.g. [["keydown","KeyW",500],["keyup","KeyW",0]]
import { execFile } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const CHROME = `${process.env.HOME}/.cache/ms-playwright/chromium-1248/chrome-linux64/chrome`;
const [,, url, out, waitMs = '1500', keysJson = '[]'] = process.argv;
const keys = JSON.parse(keysJson);

const port = 9333;
const child = execFile(CHROME, [
  '--headless=new', '--no-sandbox', '--disable-gpu',
  `--remote-debugging-port=${port}`,
  '--window-size=1280,800', '--hide-scrollbars',
  'about:blank',
], () => {});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getWsUrl() {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      const targets = await res.json();
      const page = targets.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch { /* not up yet */ }
    await sleep(250);
  }
  throw new Error('devtools did not come up');
}

const ws = new WebSocket(await getWsUrl());
let id = 0;
const pending = new Map();
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const mid = ++id;
  pending.set(mid, { resolve, reject });
  ws.send(JSON.stringify({ id: mid, method, params }));
});
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id).resolve(msg.result);
    pending.delete(msg.id);
  }
};
await new Promise((r) => { ws.onopen = r; });

await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url });
await sleep(Number(waitMs));

// Optional live key play: dispatch key events with delays.
for (const [type, code, delay] of keys) {
  const keyMap = { KeyW: 'w', KeyA: 'a', KeyS: 's', KeyD: 'd', Space: ' ', Enter: 'Enter', KeyR: 'r', KeyP: 'p' };
  await send('Input.dispatchKeyEvent', {
    type: type === 'keydown' ? 'keyDown' : 'keyUp',
    code, key: keyMap[code] ?? code, windowsVirtualKeyCode: code === 'Space' ? 32 : 0,
  });
  if (delay) await sleep(Number(delay));
}
await sleep(300);

// Report any console errors and the game state.
const evalRes = await send('Runtime.evaluate', {
  expression: `(() => { const g = window.__game; if (!g) return 'no __game'; const w = g.world; return JSON.stringify({ phase: w.phase, score: w.score, wave: w.wave, lives: w.lives, cores: w.cores.length, asteroids: w.asteroids.length, combo: w.combo }); })()`,
  returnByValue: true,
});
console.log('state:', evalRes?.result?.value);

const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 85 });
writeFileSync(out, Buffer.from(shot.data, 'base64'));
console.log('wrote', out);
child.kill();
process.exit(0);
