#!/usr/bin/env node
// Compares candidate marks on one sheet, and builds every logo and icon file from the chosen one.
// The mark is the only thing drawn by hand; everything else comes from it and from logo.json.
// Needs @resvg/resvg-js and fontkit, looked for from the folder of the logo.json up. `--help` lists the commands.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import zlib from 'node:zlib';

const HELP = `usage:
  logo.mjs sheet <folder>      compares the marks of a folder (1-name.svg, 2-name.svg...): sheet.png and sheet.svg.
                               Reads logo.json of that folder, or of the one above it
  logo.mjs build <logo.json>   builds the logo and every icon from the mark the file names

logo.json, with what is used when left out:
  name            required, the name as written in the logo
  mark            "mark.svg", from the folder of the file (build only)
  background      "#5b21b6", or { "angle": 160, "stops": ["#7c3aed 0%", "#4c1d95 100%"] }, angles as in CSS
  foreground      "#ffffff", the mark over the background
  brand           the mark over white; the background, or the last color of its gradient
  markSize        0.58, how much of the icon the larger side of the mark takes
  offset          [0, 0], how much to move the mark, in hundredths of the icon: what is centered may not look it
  radius          0.225, the corners of the icon
  maskableScale   0.86, how much smaller the mark is where the system crops the icon to a circle
  wordmark        { "font": "file.woff2", "weight": 600, "height": 0.7, "gap": 0.23 }, height and gap of the mark's height
  preview         "logo" writes og-image.png with the logo in the middle; false leaves the one there is alone
  sources         ".", where the SVG files go
  public          "public", where the icons go
  store           a folder for the icons of the App Store and Google Play; none when left out`;

class Refusal extends Error {}
const refuse = message => { throw new Refusal(message); };
const round = value => Math.round(value * 100) / 100;
const escape = text => text.replace(/[&<>"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]);

let Resvg, fontkit;
function loadTools(folder) {
  const require = createRequire(path.join(folder, 'here.js'));
  try {
    ({ Resvg } = require('@resvg/resvg-js'));
    fontkit = require('fontkit');
  } catch {
    refuse(`@resvg/resvg-js and fontkit were not found from ${folder}. In a trial folder: npm install --prefix <folder> ` +
      '@resvg/resvg-js fontkit. In a project that keeps this script: add them as dev dependencies.');
  }
}

function readConfig(file) {
  let given;
  try { given = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (error) { refuse(`${file}: ${error.message}`); }
  const config = {
    mark: 'mark.svg', background: '#5b21b6', foreground: '#ffffff', markSize: 0.58, offset: [0, 0], radius: 0.225,
    maskableScale: 0.86, preview: 'logo', sources: '.', public: 'public', ...given,
  };
  if (!config.name) refuse(`${file}: "name" is missing.`);
  if (typeof config.background !== 'string' && !(config.background.stops?.length > 1)) refuse(`${file}: a gradient has two stops or more.`);
  config.brand ??= typeof config.background === 'string' ? config.background : config.background.stops.at(-1).split(' ')[0];
  config.folder = path.dirname(path.resolve(file));
  return config;
}

/** The shapes of a mark, ready to be put inside another SVG, and the box they really take. */
function readMark(file, prefix) {
  const source = fs.readFileSync(file, 'utf8').replace(/<\?xml[\s\S]*?\?>|<!--[\s\S]*?-->|<!DOCTYPE[^>]*>/g, '');
  const name = path.basename(file);
  const banned = [
    [/<text\b/i, 'has <text>: draw the letters as shapes, or they change with the fonts of each machine'],
    [/<image\b|<foreignObject\b/i, 'has an image inside: only shapes stay sharp at every size'],
    [/<script\b|\son\w+\s*=/i, 'has a script'],
    [/<filter\b/i, 'has a filter: it is lost at small sizes and in many programs'],
    [/(?:href|src)\s*=\s*["'](?!#)|url\(\s*["']?(?!#)/i, 'points to something outside the file'],
  ].find(([pattern]) => pattern.test(source));
  if (banned) refuse(`${name} ${banned[1]}.`);
  const [, attributes, inner] = /<svg\b([^>]*)>([\s\S]*)<\/svg>/.exec(source) ?? refuse(`${name} is not a whole SVG.`);
  const viewBox = /viewBox\s*=\s*["']([^"']+)/.exec(attributes)?.[1].trim().split(/[\s,]+/).map(Number);
  if (viewBox?.length !== 4 || viewBox.some(Number.isNaN)) refuse(`${name} needs a viewBox.`);
  // What the root says of its shapes (fill="currentColor") would be lost with it.
  const kept = [...attributes.matchAll(/\s([\w-]+)\s*=\s*("[^"]*"|'[^']*')/g)]
    .filter(([, key]) => /^(fill|stroke|color|style|opacity)/.test(key)).map(([, key, value]) => `${key}=${value}`).join(' ');
  const shapes = `<g ${kept}>${inner.trim().replace(/>\s+</g, '><')}</g>`
    .replace(/\bid=(["'])/g, `id=$1${prefix}`).replace(/url\((["']?)#/g, `url($1#${prefix}`).replace(/href=(["'])#/g, `href=$1#${prefix}`);
  // Measured, not believed: a viewBox with room to spare would put the mark off center.
  const box = new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${viewBox.join(' ')}">${shapes}</svg>`).getBBox();
  if (!box || !(box.width > 0) || !(box.height > 0)) refuse(`${name} draws nothing.`);
  return { name, shapes, box: { x: box.x, y: box.y, width: box.width, height: box.height } };
}

/** The mark with its box centered on a point and its larger side as long as `size`. */
function placed(mark, { x, y, size, color }) {
  const { box } = mark;
  const scale = size / Math.max(box.width, box.height);
  return `<g color="${color}" transform="translate(${round(x)} ${round(y)}) scale(${Math.round(scale * 1e5) / 1e5}) ` +
    `translate(${round(-box.x - box.width / 2)} ${round(-box.y - box.height / 2)})">${mark.shapes}</g>`;
}

const svg = (width, height, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${width} ${height}">${body}</svg>\n`;

/** A flat color or a CSS linear-gradient over a box: what goes in <defs>, and the fill. */
function paint(background, id, width, height) {
  if (typeof background === 'string') return { defs: '', fill: background };
  const radians = ((background.angle ?? 180) * Math.PI) / 180;
  const [dx, dy] = [Math.sin(radians), -Math.cos(radians)];
  const half = (Math.abs(width * dx) + Math.abs(height * dy)) / 2;
  const at = side => [round(width / 2 + side * dx * half), round(height / 2 + side * dy * half)];
  const [[x1, y1], [x2, y2]] = [at(-1), at(1)];
  const stops = background.stops.map((stop, index, all) => {
    const [color, offset = `${(100 * index) / (all.length - 1)}%`] = stop.split(/\s+/);
    return `<stop offset="${offset}" stop-color="${color}"/>`;
  }).join('');
  return {
    defs: `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops}</linearGradient></defs>`,
    fill: `url(#${id})`,
  };
}

const ICON = 512;
/** `shape`: "rounded" for the web, "square" for a system that rounds or crops it itself, "none" for the mark alone. */
function icon(config, mark, { shape = 'rounded', scale = 1, id = 'bg' } = {}) {
  const { defs, fill } = paint(config.background, id, ICON, ICON);
  const ground = shape === 'none' ? '' :
    `${defs}<rect width="${ICON}" height="${ICON}"${shape === 'rounded' ? ` rx="${round(ICON * config.radius)}"` : ''} fill="${fill}"/>`;
  const [x, y] = config.offset.map(part => ICON / 2 + (part * ICON * scale) / 100);
  return ground + placed(mark, { x, y, size: ICON * config.markSize * scale, color: config.foreground });
}

/** The name as outlines, so it is the same where the font is not installed. Baseline at 0, capitals `height` tall. */
function outline(config, height) {
  const { font: file, weight = 600 } = config.wordmark;
  let font;
  try { font = fontkit.openSync(path.resolve(config.folder, file)); } catch (error) { refuse(`The font ${file}: ${error.message}`); }
  if (font.variationAxes?.wght) font = font.getVariation({ wght: weight });
  const run = font.layout(config.name);
  if (run.glyphs.some(glyph => glyph.id === 0)) refuse(`The font ${file} does not have every letter of "${config.name}".`);
  const scale = height / (font.capHeight || font.ascent);
  let pen = 0, left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity, d = '';
  run.glyphs.forEach((glyph, index) => {
    const { xOffset, xAdvance } = run.positions[index];
    for (const { command, args } of glyph.path.commands) {
      // Fonts have y pointing up, SVG down.
      const points = args.map((value, i) => round(i % 2 ? -value * scale : (pen + xOffset + value) * scale));
      d += { moveTo: 'M', lineTo: 'L', quadraticCurveTo: 'Q', bezierCurveTo: 'C', closePath: 'Z' }[command] + points.join(' ');
    }
    if (glyph.path.commands.length) {
      left = Math.min(left, pen + xOffset + glyph.bbox.minX);
      right = Math.max(right, pen + xOffset + glyph.bbox.maxX);
      top = Math.min(top, -glyph.bbox.maxY);
      bottom = Math.max(bottom, -glyph.bbox.minY);
    }
    pen += xAdvance;
  });
  return { d, left: left * scale, width: (right - left) * scale, top: top * scale, bottom: bottom * scale };
}

/** Mark and name side by side. The name is shorter than the mark: as tall as it, a mark that is a letter reads as one more. */
function lockup(config, mark, color, height = 296) {
  const { height: letters = 0.7, gap = 0.23 } = config.wordmark;
  const word = outline(config, height * letters);
  const markWidth = (mark.box.width / mark.box.height) * height;
  const start = markWidth + height * gap;
  const width = Math.ceil(start + word.width);
  // The tail of a "g" or the accent of an "É" may pass the mark, and the picture has to have room for them.
  const baseline = (height * (1 + letters)) / 2;
  const above = Math.max(0, Math.ceil(-(baseline + word.top)));
  const below = Math.max(0, Math.ceil(baseline + word.bottom - height));
  const body = `<g id="mark">${placed(mark, { x: markWidth / 2, y: above + height / 2, size: Math.max(markWidth, height), color })}</g>` +
    `<path id="wordmark" fill="${color}" transform="translate(${round(start - word.left)} ${round(above + baseline)})" d="${word.d}"/>`;
  return { width, height: above + height + below, body };
}

const png = (source, width) => new Resvg(source, { fitTo: { mode: 'width', value: width } }).render().asPng();

/** An .ico is a list of images; readers take PNG in it. */
function ico(images) {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, data }, index) => {
    const at = 6 + 16 * index;
    header.writeUInt8(size, at);
    header.writeUInt8(size, at + 1);
    header.writeUInt16LE(1, at + 4);
    header.writeUInt16LE(32, at + 6);
    header.writeUInt32LE(data.length, at + 8);
    header.writeUInt32LE(offset, at + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...images.map(image => image.data)]);
}

/** What the eye should check, said in numbers: how far the mark goes from the center, and where its weight is. */
function measure(config, mark, scale = 1) {
  const image = new Resvg(svg(ICON, ICON, icon(config, mark, { shape: 'none', scale }))).render();
  const { width, pixels } = image;
  let far = 0, weight = 0, sumX = 0, sumY = 0;
  for (let index = 3; index < pixels.length; index += 4) {
    if (pixels[index] < 128) continue;
    const spot = (index - 3) / 4;
    const x = (spot % width) + 0.5 - width / 2, y = Math.floor(spot / width) + 0.5 - width / 2;
    far = Math.max(far, Math.hypot(x, y));
    weight++; sumX += x; sumY += y;
  }
  const percent = value => Math.round((1000 * value) / width) / 10;
  return { reach: percent(far), weightX: percent(sumX / weight), weightY: percent(sumY / weight) };
}

function sheet(folder) {
  const dir = path.resolve(folder);
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter(file => /^\d+[-.].*svg$/.test(file)).sort((a, b) => parseInt(a) - parseInt(b)) : [];
  if (!files.length) refuse(`No marks in ${dir}: name them 1-<idea>.svg, 2-<idea>.svg...`);
  const file = [dir, path.dirname(dir)].map(place => path.join(place, 'logo.json')).find(place => fs.existsSync(place)) ??
    refuse(`No logo.json in ${dir} nor above it. "name" is enough to start.`);
  loadTools(dir);
  const config = readConfig(file);
  const HEIGHT = 250, WIDTH = 1560, TOP = 56;
  const label = (x, y, text, size = 15, color = '#555') =>
    `<text x="${x}" y="${y}" font-family="Helvetica, Arial, 'DejaVu Sans', sans-serif" font-size="${size}" fill="${color}">${escape(text)}</text>`;
  let body = `<rect width="${WIDTH}" height="${TOP + HEIGHT * files.length}" fill="#fff"/>` + [
    [20, 'icon'], [240, 'on light: 64, 32, 16'], [450, 'on dark'], [650, '16 px, enlarged'], [800, 'cropped'], [970, 'mark alone'], [1200, 'with the name'],
  ].map(([x, text]) => label(x, 34, text)).join('');
  files.forEach((name, index) => {
    const mark = readMark(path.join(dir, name), `o${index}-`);
    const top = TOP + index * HEIGHT, middle = top + 130;
    const whole = svg(ICON, ICON, icon(config, mark));
    // Drawn at its real size and put in as an image: scaled with the sheet, 16 px would look better than it is.
    const image = (x, y, size, shown = size) => {
      const data = png(whole, size).toString('base64');
      return `<image x="${x}" y="${y}" width="${shown}" height="${shown}" image-rendering="optimizeSpeed" xlink:href="data:image/png;base64,${data}"/>`;
    };
    const small = x => image(x, middle - 32, 64) + image(x + 80, middle - 16, 32) + image(x + 128, middle - 8, 16);
    const cropped = svg(ICON, ICON, icon(config, mark, { shape: 'square', scale: config.maskableScale, id: `crop${index}` }));
    const crop = `<clipPath id="circle${index}"><circle cx="870" cy="${middle}" r="56"/></clipPath><image x="800" y="${middle - 70}" width="140" height="140" ` +
      `clip-path="url(#circle${index})" xlink:href="data:image/png;base64,${png(cropped, 140).toString('base64')}"/>`;
    let name2;
    if (config.wordmark) {
      const made = lockup(config, mark, config.brand);
      const scale = Math.min(70 / made.height, 330 / made.width);
      name2 = `<g transform="translate(1200 ${middle - (made.height * scale) / 2}) scale(${scale})">${made.body.replace(/ id="(mark|wordmark)"/g, '')}</g>`;
    } else {
      name2 = placed(mark, { x: 1235, y: middle, size: 70, color: config.brand }) +
        `<text x="1290" y="${middle + 18}" font-family="Helvetica, Arial, sans-serif" font-weight="600" font-size="52" fill="${config.brand}">${escape(config.name)}</text>`;
    }
    const { reach, weightX, weightY } = measure(config, mark);
    body += `<rect y="${top}" width="${WIDTH}" height="1" fill="#ddd"/>` +
      label(20, top + 26, name.replace(/\.svg$/, '').replace(/^(\d+)-?/, '$1  ').replaceAll('-', ' '), 18, '#111') +
      image(20, middle - 80, 180) + small(240) +
      `<rect x="440" y="${middle - 56}" width="184" height="112" rx="12" fill="#17171c"/>` + small(456) +
      image(650, middle - 48, 16, 96) + crop +
      placed(mark, { x: 1015, y: middle, size: 90, color: config.brand }) + placed(mark, { x: 1125, y: middle, size: 90, color: '#000' }) + name2;
    console.log(`${name}: reaches ${reach}% of the icon from its center; its weight is ${Math.abs(weightX)}% to the ${weightX < 0 ? 'left' : 'right'} ` +
      `and ${Math.abs(weightY)}% ${weightY < 0 ? 'up' : 'down'}`);
  });
  const whole = svg(WIDTH, TOP + HEIGHT * files.length, body);
  fs.writeFileSync(path.join(dir, 'sheet.svg'), whole);
  fs.writeFileSync(path.join(dir, 'sheet.png'), png(whole, WIDTH));
  console.log(path.join(dir, 'sheet.png'));
}

/** A PNG with no alpha channel, which the App Store refuses in an icon even when nothing is transparent. */
function opaquePng(markup, size) {
  const { pixels } = new Resvg(markup, { fitTo: { mode: 'width', value: size } }).render();
  const rows = Buffer.alloc(size * (size * 3 + 1)); // each row starts with its filter, 0
  for (let y = 0, to = 0; y < size; y++) {
    to++;
    for (let x = 0; x < size; x++) for (let channel = 0; channel < 3; channel++) rows[to++] = pixels[(y * size + x) * 4 + channel];
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const [length, sum] = [Buffer.alloc(4), Buffer.alloc(4)];
    length.writeUInt32BE(data.length);
    sum.writeUInt32BE(zlib.crc32(body));
    return Buffer.concat([length, body, sum]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 2], 8); // 8 bits, RGB
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', zlib.deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

/** The plain picture of a shared link: the logo in the middle. One with words and a drawing is made by preview.mjs. */
function preview(config, mark) {
  const [width, height] = [1200, 630];
  const { defs, fill } = paint(config.background, 'bg', width, height);
  const made = lockup(config, mark, config.foreground);
  const scale = Math.min((width * 0.56) / made.width, (height * 0.32) / made.height);
  return png(svg(width, height, `${defs}<rect width="${width}" height="${height}" fill="${fill}"/>` +
    `<g transform="translate(${round((width - made.width * scale) / 2)} ${round((height - made.height * scale) / 2)}) scale(${scale})">${made.body}</g>`), width);
}

function build(file) {
  const config = readConfig(file);
  loadTools(config.folder);
  const mark = readMark(path.resolve(config.folder, config.mark), 'm-');
  const web = svg(ICON, ICON, icon(config, mark));
  const square = svg(ICON, ICON, icon(config, mark, { shape: 'square' }));
  const maskable = svg(ICON, ICON, icon(config, mark, { shape: 'square', scale: config.maskableScale }));
  // A launcher may crop to a circle of 80%, so nothing can go past 40% from the center.
  const { reach } = measure(config, mark, config.maskableScale);
  if (reach > 40) refuse(`The cropped icon would cut the mark, which reaches ${reach}% from the center, over the 40% there are. Lower markSize or maskableScale.`);

  const files = { sources: { 'app-icon.svg': web }, public: {
    'icon.svg': web,
    'favicon-32.png': png(web, 32),
    'favicon.ico': ico([16, 32, 48].map(size => ({ size, data: png(web, size) }))),
    'apple-touch-icon.png': png(square, 180), // iOS rounds it, and paints what is transparent black
    'icon-192.png': png(web, 192),
    'icon-512.png': png(web, 512),
    'icon-maskable-512.png': png(maskable, 512),
    'badge-96.png': png(svg(ICON, ICON, placed(mark, { x: ICON / 2, y: ICON / 2, size: ICON * 0.86, color: '#ffffff' })), 96),
  } };
  if (config.wordmark) {
    const logo = color => {
      const made = lockup(config, mark, color);
      return svg(made.width, made.height, `<title>${escape(config.name)}</title>${made.body}`);
    };
    Object.assign(files.sources, { 'logo.svg': logo('currentColor'), 'logo-color.svg': logo(config.brand), 'logo-white.svg': logo('#ffffff') });
    if (config.preview) files.public['og-image.png'] = preview(config, mark);
  }
  // Both stores round the corners themselves.
  if (config.store) files.store = { 'app-store-1024.png': opaquePng(square, 1024), 'google-play-512.png': png(square, 512) };
  for (const [kind, made] of Object.entries(files)) {
    const dir = path.resolve(config.folder, config[kind]);
    fs.mkdirSync(dir, { recursive: true });
    for (const [name, content] of Object.entries(made)) {
      fs.writeFileSync(path.join(dir, name), content);
      console.log(path.relative(process.cwd(), path.join(dir, name)));
    }
  }
}

const [command, target, ...rest] = process.argv.slice(2);
try {
  if (command === '--help' || command === '-h') console.log(HELP);
  else if (command === 'sheet' && target && !rest.length) sheet(target);
  else if (command === 'build' && target && !rest.length) build(target);
  else refuse(HELP);
} catch (error) {
  if (!(error instanceof Refusal)) throw error;
  console.error(error.message);
  process.exitCode = 1;
}
