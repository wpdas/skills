#!/usr/bin/env node
// Photographs the art of a shared link, drawn as HTML, with Chrome: 1200 by 630, one PNG for each file. With a folder it
// also compares them on one sheet, in the small sizes a messenger shows. No dependencies.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const HELP = `usage:
  preview.mjs <art.html> <out.png>   photographs one art, 1200 by 630
  preview.mjs <folder>               every 1-name.html, 2-name.html... of it, each to its PNG, and sheet.png with all
Chrome, Chromium or Edge has to be installed; CHROME_PATH says where when it is not found.`;

const [target, out, ...rest] = process.argv.slice(2);
const fail = message => { console.error(message); process.exit(1); };
if (target === '--help' || target === '-h') { console.log(HELP); process.exit(0); }
if (!target || rest.length || !fs.existsSync(target)) fail(target && !fs.existsSync(target) ? `${target} does not exist.\n\n${HELP}` : HELP);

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

const work = fs.mkdtempSync(path.join(os.tmpdir(), 'preview-'));
process.once('exit', () => fs.rmSync(work, { recursive: true, force: true, maxRetries: 5 }));

function photograph(html, png, width = 1200, height = 630) {
  const file = path.resolve(png);
  fs.rmSync(file, { force: true });
  try {
    execFileSync(chrome, [
      '--headless', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--force-device-scale-factor=1',
      `--user-data-dir=${path.join(work, 'profile')}`, // apart from the Chrome the person has open
      `--window-size=${width},${height}`,
      '--virtual-time-budget=5000', // for the fonts, which are files of their own
      `--screenshot=${file}`, pathToFileURL(path.resolve(html)).href,
    ], { stdio: 'ignore', timeout: 40_000 });
  } catch (error) {
    if (!fs.existsSync(file)) fail(`Chrome did not photograph ${html}: ${error.message.split('\n')[0]}`);
  }
  if (!fs.existsSync(file)) fail(`Chrome did not photograph ${html}.`);
  const kilobytes = Math.round(fs.statSync(file).size / 1024);
  console.log(`${file}  ${kilobytes} kB${kilobytes > 600 ? ', over 600 kB: some messengers may not show it' : ''}`);
}

if (!fs.statSync(target).isDirectory()) {
  if (!out) fail(HELP);
  photograph(target, out);
} else {
  if (out) fail(HELP);
  const arts = fs.readdirSync(target).filter(file => /^\d+[-.].*html$/.test(file)).sort((a, b) => parseInt(a) - parseInt(b));
  if (!arts.length) fail(`No art in ${target}: name them 1-<idea>.html, 2-<idea>.html...`);
  const rows = arts.map(file => {
    const png = path.join(path.resolve(target), file.replace(/html$/, 'png'));
    photograph(path.join(target, file), png);
    const url = pathToFileURL(png).href;
    const title = file.replace(/\.html$/, '').replaceAll('-', ' ').replace(/[&<]/g, '');
    return `<section><h2>${title}</h2><img src="${url}" width="640" height="336"><img src="${url}" width="300" height="158">` +
      `<img src="${url}" width="90" height="90" style="object-fit:cover"></section>`;
  });
  const page = path.join(work, 'sheet.html');
  fs.writeFileSync(page, `<!doctype html><meta charset="utf-8"><style>body{margin:0;font:15px Helvetica,Arial,sans-serif;background:#e9e9ee;color:#222}
section{height:400px;box-sizing:border-box;padding:12px 24px;display:flex;flex-wrap:wrap;gap:0 36px;align-items:center;border-bottom:1px solid #ccc}
h2{width:100%;margin:0;font-size:16px}img{border-radius:10px}</style>${rows.join('')}`);
  photograph(page, path.join(target, 'sheet.png'), 1190, 400 * arts.length);
}
