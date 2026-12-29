#!/usr/bin/env node
// Makes the pictures of the App Store and Google Play: photographs the screens of the app, then puts each one in an HTML
// art and photographs that in the exact size of every slot. Needs playwright-core, installed near store.json, and the
// Chrome (or Edge) the machine has: no browser is downloaded.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

// Checked on the pages of Apple and Google on 2026-12-29 (references/stores.md). `safe` is x, y, width, height.
const SIZES = {
  iphone: { width: 1320, height: 2868, frame: 'iphone' },
  'iphone-medium': { width: 1206, height: 2622, frame: 'iphone' },
  ipad: { width: 2064, height: 2752, frame: 'tablet' },
  'apple-header': { width: 3840, height: 1646, frame: 'iphone', safe: [1097, 493, 1646, 661] },
  'apple-search': { width: 3840, height: 2560, frame: 'iphone', safe: [836, 765, 2168, 1030] },
  'play-phone': { width: 1080, height: 1920, frame: 'android', play: true },
  'play-tablet-7': { width: 1440, height: 2560, frame: 'tablet', play: true },
  'play-tablet-10': { width: 1800, height: 3200, frame: 'tablet', play: true },
  'play-feature': { width: 1024, height: 500, frame: 'none', play: true },
};
const DEVICES = {
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  tablet: { viewport: { width: 1032, height: 1376 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
};
const HELP = `usage:
  store.mjs shoot <store.json>    photographs the screens of the running app into shots/
  store.mjs render <store.json>   composes every art in every size, and sheet-<size>.png with each set side by side

store.json, paths relative to it:
  out        "store"               where the pictures go, one folder for each size
  template   "store-art.html"      the art; one of "arts" may have a "template" of its own
  sizes      ["iphone", ...]       any of: ${Object.keys(SIZES).join(', ')},
                                   or { "name", "width", "height", "frame", "play" }
  brand      { ... }               given to the template: colors, icon, font, name
  arts       [{ "name", "title", "sub", "shot", "offset", ... }]   "shot" is a name of shots/, or a list; "sizes" limits
                                   an art to some sizes; every field reaches the template as window.ART
  shoot      { "base": "http://localhost:3000",
               "screens": [{ "name", "path", "device": "phone" | "tablet", "scroll" }],
               "flow": "flow.mjs", "localStorage": {}, "hide": ["css selector"], "locale", "colorScheme" }
flow.mjs exports default async ({ shoot, contexts, base }) => {}: sign in, make the example data, and call
await shoot(name, path, { device, scroll, before: async page => {} }) between one state and the next.`;

const fail = message => { console.error(message); process.exit(1); };
const [command, file, ...rest] = process.argv.slice(2);
if (command === '--help' || command === '-h') { console.log(HELP); process.exit(0); }
if (!['shoot', 'render'].includes(command) || !file || rest.length) fail(HELP);
if (!fs.existsSync(file)) fail(`${file} does not exist.\n\n${HELP}`);

const root = path.dirname(path.resolve(file));
const at = (...parts) => path.resolve(root, ...parts);
let config;
try { config = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (error) { fail(`${file} is not JSON: ${error.message}`); }
const shots = at('shots');

async function open() {
  let playwright;
  try { playwright = createRequire(at('store.json'))('playwright-core'); } catch { fail(`playwright-core is missing: npm install -D playwright-core, in ${root} or above it.`); }
  const where = process.env.CHROME_PATH ? [{ executablePath: process.env.CHROME_PATH }] : [{ channel: 'chrome' }, { channel: 'msedge' }];
  let last;
  for (const option of where) try { return await playwright.chromium.launch(option); } catch (error) { last = error; }
  fail(`Chrome was not found. Set CHROME_PATH to its executable. ${last.message.split('\n')[0]}`);
}

/** What a page could not load. A font or a picture that fails leaves an art that looks almost right. */
function watch(page) {
  const problems = [];
  page.on('requestfailed', request => problems.push(`did not load: ${request.url()}`));
  page.on('response', response => { if (response.status() >= 400) problems.push(`answered ${response.status()}: ${response.url()}`); });
  page.on('pageerror', error => problems.push(`error in the page: ${error.message}`));
  return problems;
}
const settled = page => page.evaluate(async () => {
  await document.fonts.ready;
  await Promise.all([...document.images].map(image => image.decode().catch(() => {})));
});

async function shootScreens() {
  const { base, screens = [], flow, hide = [], localStorage: stored = {}, locale, colorScheme = 'light' } = config.shoot ?? {};
  if (!base) fail('"shoot" in store.json needs "base", the address of the running app.');
  if (!screens.length && !flow) fail('"shoot" needs "screens" or "flow".');
  fs.mkdirSync(shots, { recursive: true });
  const browser = await open();
  try {
    const contexts = {};
    for (const [name, device] of Object.entries(DEVICES)) {
      contexts[name] = await browser.newContext({ ...device, colorScheme, ...(locale && { locale }), reducedMotion: 'reduce' });
      await contexts[name].addInitScript(items => {
        try { for (const [key, value] of Object.entries(items)) localStorage.setItem(key, value); } catch { /* a page with no storage */ }
      }, stored);
    }
    const shoot = async (name, route, { device = 'phone', scroll = 0, before } = {}) => {
      if (!contexts[device]) throw new Error(`"${device}" is not a device: ${Object.keys(DEVICES).join(', ')}.`);
      const page = await contexts[device].newPage();
      const problems = watch(page);
      await page.goto(new URL(route, base).href, { waitUntil: 'load', timeout: 30_000 });
      await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {}); // a page with a socket never rests
      if (hide.length) await page.addStyleTag({ content: `${hide.join(',')}{display:none!important}` });
      if (before) await before(page);
      if (scroll) await page.evaluate(top => window.scrollTo({ top, behavior: 'instant' }), scroll);
      await settled(page);
      await page.waitForTimeout(600); // what comes in with an animation
      await page.screenshot({ path: path.join(shots, `${name}.png`) });
      const ended = new URL(page.url()).pathname;
      if (ended !== new URL(route, base).pathname) problems.push(`the app led to ${ended}: is it signed in?`);
      await page.close();
      console.log(`shots/${name}.png  ${route}${problems.map(problem => `\n  ${problem}`).join('')}`);
    };
    for (const { name, path: route, ...options } of screens) await shoot(name, route, options);
    if (flow) await (await import(pathToFileURL(at(flow)))).default({ shoot, contexts, base });
  } finally { await browser.close(); }
}

async function render() {
  const { arts = [], out = 'store', template = 'store-art.html', brand = {} } = config;
  if (!arts.length) fail('"arts" in store.json is empty.');
  const sizes = (config.sizes ?? ['iphone', 'play-phone']).map(size => {
    if (typeof size === 'object') return { frame: 'none', ...size };
    return SIZES[size] ? { name: size, ...SIZES[size] } : fail(`"${size}" is not a size: ${Object.keys(SIZES).join(', ')}.`);
  });
  const names = new Set(sizes.map(size => size.name));
  for (const art of arts) for (const size of art.sizes ?? []) if (!names.has(size)) fail(`"${size}", of the art "${art.name}", is not in "sizes".`);
  const shotOf = (name, tablet) => {
    // An art in a tablet takes "<shot>-tablet" when there is one: a phone screen stretched is not the app on a tablet.
    const wanted = [...(tablet ? [`${name}-tablet`] : []), name].map(option => path.join(shots, `${option}.png`)).find(option => fs.existsSync(option));
    return wanted ? pathToFileURL(wanted).href : fail(`shots/${name}.png does not exist: run "shoot", or put it there.`);
  };
  const browser = await open();
  let wrong = 0;
  try {
    for (const size of sizes) {
      const mine = arts.filter(art => !art.sizes || art.sizes.includes(size.name));
      const folder = at(out, size.name);
      fs.mkdirSync(folder, { recursive: true });
      const done = [];
      for (const art of mine) {
        const own = [art.shot ?? []].flat();
        const data = { ...art, shots: own.map(name => shotOf(name, size.frame === 'tablet')), brand, size };
        const source = at(art.template ?? template);
        if (!fs.existsSync(source)) fail(`${source} does not exist.`);
        const page = await browser.newPage({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: 1 });
        const problems = watch(page);
        await page.addInitScript(value => { window.ART = value; }, data);
        await page.goto(pathToFileURL(source).href, { waitUntil: 'load' });
        await settled(page);
        problems.push(...await page.evaluate(({ width, height, safe, play }) => {
          const said = [];
          for (const image of document.images) if (!image.naturalWidth) said.push(`a picture is empty: ${image.getAttribute('src')}`);
          let area = 0;
          for (const element of document.querySelectorAll('[data-copy]')) {
            if (!element.textContent.trim()) continue;
            const range = document.createRange();
            range.selectNodeContents(element);
            const box = range.getBoundingClientRect();
            area += box.width * box.height;
            const text = `"${element.textContent.trim().slice(0, 30)}"`;
            if (box.left < -1 || box.top < -1 || box.right > width + 1 || box.bottom > height + 1) said.push(`${text} leaves the picture`);
            else if (safe && (box.left < safe[0] - 1 || box.top < safe[1] - 1 || box.right > safe[0] + safe[2] + 1 || box.bottom > safe[1] + safe[3] + 1)) said.push(`${text} is out of the safe area, where Apple may cut it`);
          }
          const share = Math.round((area / (width * height)) * 100);
          if (play && share > 20) said.push(`the words take ${share}% of the picture: Google asks for 20% at most`);
          return said;
        }, size));
        const target = path.join(folder, `${art.name}.png`);
        await page.screenshot({ path: target }); // with no alpha, which Apple refuses
        await page.close();
        done.push(target);
        wrong += problems.length;
        console.log(`${path.relative(root, target)}  ${size.width}x${size.height}${problems.map(problem => `\n  ${problem}`).join('')}`);
      }
      if (!done.length) continue;
      const height = size.width > size.height ? 300 : 560;
      const width = Math.round(height * size.width / size.height);
      const sheet = await browser.newPage({ viewport: { width: done.length * (width + 24) + 24, height: height + 48 } });
      const source = path.join(shots, '.sheet.html'); // a page of its own on disk, or it cannot show files of the disk
      fs.mkdirSync(shots, { recursive: true });
      fs.writeFileSync(source, `<!doctype html><body style="margin:0;padding:24px;display:flex;gap:24px;background:#e9e9ee">${done.map(target =>
        `<img src="${pathToFileURL(target).href}" width="${width}" height="${height}" style="border-radius:14px">`).join('')}`);
      await sheet.goto(pathToFileURL(source).href);
      await sheet.screenshot({ path: path.join(shots, `sheet-${size.name}.png`) });
      await sheet.close();
      fs.rmSync(source);
      console.log(`shots/sheet-${size.name}.png  the set side by side`);
    }
  } finally { await browser.close(); }
  if (wrong) fail(`\n${wrong} problem${wrong > 1 ? 's' : ''} above. The pictures were written; look at them before sending any.`);
}

await (command === 'shoot' ? shootScreens() : render());
