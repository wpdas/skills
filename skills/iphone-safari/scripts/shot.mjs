#!/usr/bin/env node
// Photographs a web page in Safari of an iOS simulator and measures elements of it, with the room the on-screen
// keyboard takes when asked. macOS with Xcode only; no dependencies. `--help` lists the options.
import { execFile, spawn } from 'node:child_process';
import { createServer } from 'node:net';
import path from 'node:path';
import { parseArgs, promisify } from 'node:util';

const HELP = `usage: shot.mjs <url> [options]

  --wait <css>       wait for this element before the picture
  --click <css>      press this element first (by script); repeat it to press several, in order
  --measure <css>    print where this element is, in CSS pixels; repeat it for several
  --keyboard         as if the keyboard were open: the page is told so, and a gray one is painted
  --covered <px>     how much of the page the keyboard and its bar take (344)
  --bar <px>         how much of that is the see-through bar above the keyboard (100)
  --theme <t>        light or dark, put back at the end
  --device <name>    a simulator, as "iPhone 17"; one that is on, or the first iPhone, when left out
  --out <file>       the picture (iphone.png)`;

const fail = message => { console.error(message); process.exit(1); };
let parsed;
try {
  parsed = parseArgs({
    allowPositionals: true,
    options: {
      wait: { type: 'string' },
      click: { type: 'string', multiple: true, default: [] },
      measure: { type: 'string', multiple: true, default: [] },
      keyboard: { type: 'boolean', default: false },
      covered: { type: 'string', default: '344' },
      bar: { type: 'string', default: '100' },
      theme: { type: 'string' },
      device: { type: 'string' },
      out: { type: 'string', default: 'iphone.png' },
      help: { type: 'boolean', default: false },
    },
  });
} catch (error) { fail(`${error.message}\n\n${HELP}`); }
const { values: options, positionals: [url] } = parsed;
if (options.help) { console.log(HELP); process.exit(0); }
if (!url || !/^https?:\/\//.test(url)) fail(`An http(s) address is needed.\n\n${HELP}`);
const covered = Number(options.covered), bar = Number(options.bar);
if (!(covered > 0) || !(bar >= 0) || bar > covered) fail('--covered and --bar are pixels, and the bar is part of what is covered.');
if (options.theme && !['light', 'dark'].includes(options.theme)) fail('--theme is light or dark.');
if (process.platform !== 'darwin' && !process.env.IPHONE_SAFARI_ANY_OS) fail('The iOS simulator only exists on macOS with Xcode.');

const exec = promisify(execFile);
const simctl = async (...args) => (await exec('xcrun', ['simctl', ...args])).stdout.trim();
const sleep = ms => new Promise(done => setTimeout(done, ms));

async function pickDevice() {
  let list;
  try { list = JSON.parse(await simctl('list', 'devices', 'available', '--json')).devices; }
  catch { fail('No simulator: install Xcode and an iOS runtime (Xcode > Settings > Components).'); }
  const all = Object.entries(list)
    .flatMap(([runtime, devices]) => devices.map(device => ({ ...device, ios: runtime.split('iOS-')[1]?.replaceAll('-', '.') })))
    .filter(device => device.ios)
    .sort((a, b) => b.ios.localeCompare(a.ios, 'en', { numeric: true }));
  const phones = all.filter(device => device.name.startsWith('iPhone'));
  const found = options.device
    ? all.find(device => device.name === options.device)
    : phones.find(device => device.state === 'Booted') ?? phones[0];
  if (!found) fail(`No simulator ${options.device ?? 'of an iPhone'}. There are: ${all.map(device => device.name).join(', ') || 'none'}.`);
  return found;
}

const freePort = () => new Promise((done, reject) => {
  const server = createServer().once('error', reject).listen(0, '127.0.0.1', () => {
    const { port } = server.address();
    server.close(() => done(port));
  });
});

const device = await pickDevice();
const wasOn = device.state === 'Booted';
let port, driver, session, themeBefore, isClean = false;

async function call(method, route, body) {
  const response = await fetch(`http://127.0.0.1:${port}${route}`, {
    method,
    headers: { 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(45_000),
  });
  const { value } = await response.json();
  if (value?.error) throw new Error(`${value.error}: ${value.message}`);
  return value;
}
const run = (script, ...args) => call('POST', `/session/${session}/execute/sync`, { script, args });

async function waitFor(css) {
  for (let attempt = 0; attempt < 50; attempt++) {
    if (await run('return !!document.querySelector(arguments[0])', css)) return;
    await sleep(300);
  }
  throw new Error(`"${css}" never showed at ${url}.`);
}

// A session left behind makes the next one fail ("already paired"), so everything is put back however this ends.
async function clean() {
  if (isClean) return;
  isClean = true;
  if (session) await call('DELETE', `/session/${session}`).catch(() => {});
  driver?.kill();
  if (themeBefore) await simctl('ui', device.udid, 'appearance', themeBefore).catch(() => {});
  if (!wasOn) await simctl('shutdown', device.udid).catch(() => {});
}
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.once(signal, () => clean().finally(() => process.exit(130)));

// What the page learns of the keyboard is visualViewport, so that is what changes. The painted one goes in the top layer,
// over a <dialog> too.
const KEYBOARD = `
  const [covered, bar] = arguments;
  const inSight = visualViewport.height - covered;
  Object.defineProperty(visualViewport, 'height', { configurable: true, get: () => inSight });
  visualViewport.dispatchEvent(new Event('resize'));
  const keyboard = document.createElement('div');
  keyboard.style.cssText = 'all:initial;position:fixed;inset:' + (inSight + bar) + 'px 0 -200px;width:auto;height:auto;' +
    'z-index:2147483647;background:#4a4950;border-radius:27px 27px 0 0;overflow:visible';
  if (bar >= 58) {
    const pill = document.createElement('div');
    pill.style.cssText = 'position:absolute;left:16px;right:16px;top:-58px;height:47px;border-radius:24px;background:#1c1c1ee6';
    keyboard.append(pill);
  }
  document.body.append(keyboard);
  if (keyboard.showPopover) { keyboard.popover = 'manual'; keyboard.showPopover(); }`;

const MEASURE = `
  const at = css => {
    const element = document.querySelector(css);
    if (!element) return null;
    const { top, bottom, left, right } = element.getBoundingClientRect();
    return { top, bottom, left, right };
  };
  return {
    innerWidth, innerHeight, inSight: visualViewport.height,
    sideways: document.documentElement.scrollWidth > innerWidth,
    elements: Object.fromEntries(arguments[0].map(css => [css, at(css)])),
  };`;

try {
  if (!wasOn) await simctl('boot', device.udid);
  await simctl('bootstatus', device.udid, '-b');
  if (options.theme) {
    themeBefore = await simctl('ui', device.udid, 'appearance');
    await simctl('ui', device.udid, 'appearance', options.theme);
  }
  port = await freePort();
  driver = spawn('safaridriver', ['-p', String(port)], { stdio: 'ignore' });
  driver.once('error', () => {});
  for (let attempt = 0; ; attempt++) {
    try { await call('GET', '/status'); break; } catch (error) {
      if (attempt === 25) throw new Error(`safaridriver did not start (${error.message}).`);
      await sleep(200);
    }
  }
  session = (await call('POST', '/session', {
    capabilities: {
      alwaysMatch: { browserName: 'Safari', platformName: 'iOS', 'safari:useSimulator': true, 'safari:deviceUDID': device.udid },
    },
  })).sessionId;
  await call('POST', `/session/${session}/url`, { url });
  for (const css of options.click) {
    await waitFor(css);
    // A tap of the driver lasts long enough to open the menu of a picture or the magnifier of a field.
    await run('document.querySelector(arguments[0]).click()', css);
    await sleep(500);
  }
  if (options.wait) await waitFor(options.wait);
  await sleep(1200);
  if (options.keyboard) {
    await run(KEYBOARD, covered, bar);
    await sleep(800);
  }
  const measured = await run(MEASURE, options.measure);
  const picture = path.resolve(options.out); // simctl refuses a path that is not whole
  await simctl('io', device.udid, 'screenshot', picture);
  console.log(JSON.stringify({ picture, device: device.name, ios: device.ios, ...measured }, null, 2));
} catch (error) {
  console.error(error.message);
  if (/session/i.test(error.message)) console.error('See "When Safari refuses" in SKILL.md.');
  process.exitCode = 1;
} finally {
  await clean();
}
