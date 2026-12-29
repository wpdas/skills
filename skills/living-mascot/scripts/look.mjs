#!/usr/bin/env node
// Looks at a mascot with Chrome: every mood and angle on one sheet beside the reference pictures, a still picture with no
// background, or where it is in each frame as a page opens. No dependencies.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const HELP = `usage:
  look.mjs <folder> [--ref front.png]... [--out sheet.png]   every mood, angle and size, with the references above
  look.mjs <folder> --still still.png [--side 640] [--mood happy]   one picture, with no background
  look.mjs <folder> --serve [--port 4173]                    the live page, for the user to try, until it is stopped
  look.mjs --trace <url> [--selector "button canvas"] [--width 1280 --height 800]
                                                             where the mascot is in each frame of the first 4 seconds
<folder> has demo.html, mascot.js, mascot.css and shader.js (copied from templates/). Needs Node.js 22 or newer, and Chrome,
Chromium or Edge; CHROME_PATH says where when it is not found.`;

const fail = message => { console.error(message); process.exit(1); };
const args = process.argv.slice(2);
if (!args.length || args.includes('--help') || args.includes('-h')) { console.log(HELP); process.exit(args.length ? 0 : 1); }
const flags = ['serve'];
const values = ['ref', 'out', 'still', 'side', 'mood', 'port', 'trace', 'selector', 'width', 'height'];
const given = { ref: [] };
for (let i = 0; i < args.length; i++) {
  const name = args[i].startsWith('--') ? args[i].slice(2) : null;
  if (name === null) { if (given.folder) fail(`Two folders were given.\n\n${HELP}`); given.folder = args[i]; }
  else if (flags.includes(name)) given[name] = true;
  else if (!values.includes(name)) fail(`Unknown option --${name}.\n\n${HELP}`);
  else if (args[i + 1] === undefined || args[i + 1].startsWith('--')) fail(`--${name} needs a value.`);
  else if (name === 'ref') given.ref.push(args[++i]);
  else given[name] = args[++i];
}
const number = (name, or) => {
  const value = Number(given[name] ?? or);
  if (!Number.isInteger(value) || value < 1 || value > 65535) fail(`--${name} has to be a whole number.`);
  return value;
};
if (given.trace ? !/^https?:\/\//.test(given.trace) : !given.folder) fail(HELP);
if (!given.trace && !fs.existsSync(path.join(given.folder, 'demo.html'))) fail(`${given.folder} has no demo.html: copy the templates into it first.`);
for (const file of given.ref) if (!fs.existsSync(file)) fail(`${file} does not exist.`);

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml' };
/** Modules do not load from file://, so the folder is served, to this machine only. */
function serve(folder, port = 0) {
  const root = path.resolve(folder);
  const server = http.createServer((request, response) => {
    const { pathname } = new URL(request.url, 'http://localhost');
    const reference = /^\/__ref\/(\d+)$/.exec(pathname);
    let file = null;
    try { file = reference ? given.ref[Number(reference[1])] : path.join(root, decodeURIComponent(pathname === '/' ? '/demo.html' : pathname)); } catch { /* a bad address */ }
    const inside = reference || (file && (file === root || file.startsWith(root + path.sep)));
    if (!file || !inside || !fs.existsSync(file) || !fs.statSync(file).isFile()) return response.writeHead(404).end();
    response.writeHead(200, { 'content-type': TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    fs.createReadStream(file).pipe(response);
  });
  return new Promise((resolve, reject) => server.once('error', reject).listen(port, '127.0.0.1', () => resolve(server)));
}
const addressOf = server => `http://127.0.0.1:${server.address().port}`;

if (given.serve) {
  const server = await serve(given.folder, number('port', 4173)).catch(error => fail(`It cannot be served: ${error.message}`));
  console.log(`${addressOf(server)}/`);
} else {
  const windows = [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean)
    .flatMap(root => ['Google/Chrome/Application/chrome.exe', 'Microsoft/Edge/Application/msedge.exe'].map(file => path.join(root, file)));
  const onPath = (process.env.PATH ?? '').split(path.delimiter)
    .flatMap(folder => ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'].map(name => path.join(folder, name)));
  const chrome = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    ...onPath, ...windows,
  ].find(file => file && fs.existsSync(file));
  if (!chrome) fail('Chrome was not found. Set CHROME_PATH to its executable.');
  if (typeof WebSocket === 'undefined') fail('Node.js 22 or newer is needed.');

  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'mascot-')); // apart from the Chrome the person has open
  const browser = spawn(chrome, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--hide-scrollbars', '--no-first-run',
    ...(process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader']), 'about:blank'], { stdio: 'ignore' });
  let server;
  const close = () => {
    server?.close();
    browser.kill();
    try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* the system clears it */ }
  };
  process.once('exit', close);
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

  const portFile = path.join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 100 && !(fs.existsSync(portFile) && fs.readFileSync(portFile, 'utf8').includes('\n')); i++) await sleep(100);
  if (!fs.existsSync(portFile)) fail('Chrome did not start.');
  const debug = `http://127.0.0.1:${fs.readFileSync(portFile, 'utf8').split('\n')[0]}`;
  const page = (await (await fetch(`${debug}/json`)).json()).find(target => target.type === 'page');
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  const waiting = new Map();
  let last = 0;
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.id) { waiting.get(message.id)?.(message); waiting.delete(message.id); }
    else if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') console.error(...message.params.args.map(arg => arg.value ?? arg.description));
    else if (message.method === 'Runtime.exceptionThrown') console.error(message.params.exceptionDetails.exception?.description ?? 'an error in the page');
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    waiting.set(++last, message => (message.error ? reject(new Error(message.error.message)) : resolve(message.result)));
    socket.send(JSON.stringify({ id: last, method, params }));
  });
  const evaluate = async expression => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result.value;
  const until = async (expression, ms = 30_000) => {
    for (const end = Date.now() + ms; Date.now() < end; await sleep(100)) { const value = await evaluate(expression); if (value) return value; }
    fail('The page did not finish. Open it with --serve and look at its console.');
  };
  const screen = (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await send('Runtime.enable');
  await send('Page.enable');

  if (given.trace) {
    await screen(number('width', 1280), number('height', 800));
    // With the shader built at once, as Safari may do, a mascot placed too late is seen where it should not be.
    await send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => {
      const get = WebGL2RenderingContext.prototype.getExtension;
      WebGL2RenderingContext.prototype.getExtension = function (name) { return name === 'KHR_parallel_shader_compile' ? null : get.call(this, name); };
      const seen = [], from = performance.now();
      const look = () => {
        const now = performance.now(), element = document.querySelector(${JSON.stringify(given.selector ?? 'button canvas')});
        const box = element?.getBoundingClientRect(), shown = element && getComputedStyle(element).visibility !== 'hidden';
        const place = box ? [Math.round(box.x), Math.round(box.y), Math.round(box.width)] : null, before = seen.at(-1);
        // Breathing moves it a few pixels: only what is more than that is written down.
        if (!before || before.shown !== !!shown || !before.place !== !place || (place && place.some((value, i) => Math.abs(value - before.place[i]) > 12))) seen.push({ ms: Math.round(now - from), place, shown: !!shown });
        if (now - from < 4000) requestAnimationFrame(look); else window.traced = JSON.stringify(seen);
      };
      requestAnimationFrame(look);
    })()` });
    await send('Page.navigate', { url: given.trace });
    const seen = JSON.parse(await until('window.traced'));
    for (const { ms, place, shown } of seen) console.log(`${String(ms).padStart(5)} ms  ${place ? `x ${place[0]}, y ${place[1]}, ${place[2]} px wide${shown ? '' : ', hidden'}` : 'not there'}`);
    const places = seen.filter(({ place, shown }) => place && shown).length;
    console.log(places === 0 ? 'It was never seen: check --selector.' : places === 1 ? 'It was born in its place.' : `It was seen in ${places} places as the page opened: it should be in one.`);
    if (places !== 1) process.exitCode = 1;
  } else {
    server = await serve(given.folder);
    const query = new URLSearchParams(given.still ? { still: number('side', 640), mood: given.mood ?? 'attentive' } : { sheet: '' });
    if (!given.still) given.ref.forEach((_, index) => query.append('ref', `/__ref/${index}`));
    await screen(1100, 800);
    await send('Page.navigate', { url: `${addressOf(server)}/demo.html?${query}` });
    const done = await until('window.done');
    if (done.startsWith('error')) fail(done);
    const out = path.resolve(given.still ?? given.out ?? 'sheet.png');
    if (given.still) fs.writeFileSync(out, Buffer.from(done.split(',')[1], 'base64'));
    else {
      const height = await evaluate('Math.ceil(document.body.getBoundingClientRect().height)');
      await screen(1100, height);
      fs.writeFileSync(out, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
    }
    console.log(out);
  }
  socket.close();
  process.exit();
}
