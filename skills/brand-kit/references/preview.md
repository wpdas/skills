# The art of a shared link

What WhatsApp, X, LinkedIn, Slack and the like show for a link: 1200 by 630, `og:image`. People call it the SEO art. It does not
raise a page in a search; it makes who sees the link open it. It is a poster read in one second, at 300 px wide.

Same way of working as the logo: different ideas, one sheet, look, discard, show, another round. It needs Chrome.

## 1. Know what it says

Read the page it is for. Ask only what is missing:

- **Which page**: the site, or one with a subject of its own (an article, an invite, a plan). Each may have its own.
- **The words**: up to some seven, what the person gains. The headline of the page usually serves. The title and the
  description show under the picture: do not repeat them there.
- Use only words, numbers and claims the project already makes. No invented "10,000 users", stars, prizes or quotes.

## 2. Draw three or four, as HTML

`<work>/art-1/1-<idea>.html`, `2-<idea>.html`..., each a whole page of 1200 by 630 with the project's colors, font and logo:

```html
<!doctype html><html lang="en"><head><meta charset="utf-8"><style>
@font-face { font-family: Display; src: url("file:///path/to/font.woff2"); font-weight: 100 900 }
* { box-sizing: border-box }
html, body { margin: 0; width: 1200px; height: 630px; overflow: hidden }
</style></head><body>...</body></html>
```

Different ideas, for example:

1. the promise in big letters at the left and **a piece of the product** at the right, drawn in HTML, with invented data;
2. only the promise, as big as it goes, and the logo small;
3. one object of the product, large, cut by the edge, with few words;
4. the mark opened up as a pattern or a scene.

- The logo goes inline from `logo.svg` (it follows the color of the text), or `logo-white.svg` in an `<img>`.
- Headline of 60 px or more, nothing under 24 px that has to be read, margins of 60 px or more.
- What matters goes near the middle too: some places cut the picture to a square.
- Invented data looks invented: names of no real person, no real customer, and a tag such as "Example" where it could pass for
  true. Never a screenshot with somebody's data.
- Nothing from the network: fonts and images from the machine, so that the photograph is always the same.

## 3. Compare

```sh
node <skill>/scripts/preview.mjs <work>/art-1     # a PNG for each, and sheet.png
```

**Open `sheet.png`**: each art at 640, at the 300 px of a phone and cut to a small square. Read the one of 300 px at arm's
length. Fix what does not read, what the cut takes away, a font that did not load (it falls back to another), and words
broken in bad places. Then open the best one whole.

Show it with one line for each and the one you would choose, and go on in rounds (`art-2`, `art-3`), as with the logo.

## 4. Deliver

- Photograph the chosen one into the project: `node <skill>/scripts/preview.mjs <art>.html <public>/og-image.png`. Ask before
  writing over one that exists.
- Keep its HTML with the sources of the brand (with fonts and logo by relative paths), or nobody can change a word later.
- In a `logo.json` of the project put `"preview": false`, or the next `build` puts the plain one back.
- The tags are in [using.md](using.md), and need `og:image:alt` with what the picture says. Another page with its own art
  needs its own tags in the HTML the server sends: messengers do not run scripts.
- To see it for real the page has to be public. Messengers keep the old one for days: a new file name (`og-image-2.png`)
  shows at once.
