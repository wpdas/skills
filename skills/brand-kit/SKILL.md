---
name: brand-kit
description: "Designs a logo or app icon with the user, in rounds: draws several different marks as SVG, compares them on one sheet at real sizes, tries again as often as needed, and builds every file from the chosen one: logo with the name, favicon, apple-touch-icon, PWA, maskable and store icons. Designs the same way the picture of a shared link (SEO art, Open Graph, og:image, social card), and the screenshots of the App Store and Google Play: photographs the real screens of the app and puts them in device frames with a headline, in the size of each iPhone, iPad, Android phone and tablet, plus the feature graphic. Use when the user asks for a logo, brand mark, app icon or favicon, wants options or another try at one, has a mark and needs the icon files, asks for the SEO art or preview image of a site, or for store screenshots, store listing art or mockups of the app. Not for sets of interface icons, illustrations, mascots, photos, or copying the logo of an existing brand."
license: MIT
metadata:
  version: "0.1.0"
---

# Brand kit: logo, icons, the art of a link, the pictures of the stores

`<skill>` below is the folder this file is in. The mark is the only thing drawn by hand, as an SVG of a few shapes. The
name, the background and the sizes come from a small `logo.json`, so another name or color is one line and a new run.

The user chooses; you draw, look, discard and recommend. **Never go from a first drawing to the final files.**

## 0. What to make

| They ask for | Do |
| --- | --- |
| a logo, an icon, a favicon | steps 1 to 7; the plain picture of a link, with the logo in the middle, comes with it |
| the SEO art, the picture of a link, `og:image` | [references/preview.md](references/preview.md), with the logo the project has |
| screenshots or art for the App Store or Google Play | [references/stores.md](references/stores.md) |
| "the art of the site", "the brand", or it is not clear | ask, more than one allowed: **the logo, the picture that shows when the link is shared, or the pictures of the app stores?** (the last only for an app) |

More than one: the logo first, chosen and built, because the others use it. Do not ask when the request already says it. With no logo in
the project, the art can go with the name in the project's font (the stores need an icon): say so, and offer to make the logo first.

## 1. Understand

Read the project first: what it does and for whom, its colors, its font, its screens, the logo it has. Then ask only what
is missing, all at once, each with your suggestion:

- **What it should say**: the one idea to be remembered. Something only this product could show beats a symbol of its
  whole market (a coin for finance, a bubble for chat).
- **Name**: how it is written, and whether it may still change. If so, a mark that does not depend on the letter gains
  weight.
- **Form**: a letter, a symbol, or open to both. Colors, if the project has none.
- **What to avoid**: brands of competitors, symbols, colors.

If the user is not there to answer, take your suggestions and say which they were.

## 2. Set up

Work outside the repository, or in a folder git ignores, so discarded marks do not end up in the project:

```sh
mkdir -p <work>/round-1
npm install --prefix <work> @resvg/resvg-js fontkit
```

`<work>/logo.json` needs only the name to start. Give it the font as soon as there is one, or the sheet shows the name in a
plain letter:

```json
{
  "name": "Example",
  "background": { "angle": 160, "stops": ["#7c3aed 0%", "#4c1d95 100%"] },
  "wordmark": { "font": "path/to/font.woff2", "weight": 600 }
}
```

`node <skill>/scripts/logo.mjs --help` lists every field.

## 3. First round: six different ideas

Read [references/drawing.md](references/drawing.md) before drawing. Write six marks, `round-1/1-<idea>.svg` to
`6-<idea>.svg`, each only the mark, with a `viewBox`, without the background.

**Six ideas, not one idea six times.** If two can be described with the same sentence, replace one. For example:

1. the initial built from something of the product;
2. the initial with one stroke that means something;
3. an object of the product reduced to two or three shapes;
4. the act the product does (joining, sorting, sending), with no letter;
5. an abstract form that would survive another name;
6. the safe one: the logo it has, or the initial, well drawn.

## 4. Look, and discard before showing

```sh
node <skill>/scripts/logo.mjs sheet <work>/round-1
```

**Open `sheet.png` and look at it.** The first drawing is rarely right. For each mark:

- **16 px, enlarged**: is it still the same shape, or a blob? Two forms too close become one; a thin line disappears.
- **What else it looks like**: another letter, a known logo, something rude, turned or mirrored. Say the first thing you see
  in it, not what you meant.
- **Centered to the eye**: the output says where its weight is. Up to some 5% off is common in letters; correct it with
  `offset` only if it looks pushed to a side.
- **Cropped**: nothing touches the circle.
- **In black**: if it only works with the gradient, it does not work.
- **Beside the name**: does a mark that is a letter read as one letter too many?

Fix and run again until all six hold up, and replace what does not. **An honest five is better than a sixth to fill the row.**

## 5. Show and recommend

Show the sheet (open it, or give its whole path), and for each one a name of two or three words, the idea in one line and
its weak point. Say which **two** you would keep and why. Then ask which one, or what to try next:

| They say | Next round |
| --- | --- |
| "I like 2" | 3 or 4 variations of it, changing **one** thing in each: proportion, thickness, corners, spacing. The original stays as number 1, to compare |
| "2, but with the dot of 5" | the combination, two ways, beside the two originals |
| "None" | ask what bothers them, or which is the least wrong; then six new ideas, none from the family refused |
| "Too generic", "too serious" | name what makes it so (symmetry, corners, a common symbol) and change that, not the color |
| "I don't know" | the two finalists only, in the place they will live: the browser tab, the phone screen, the header of the project |

- Each round is a new folder, `round-2`, `round-3`. **Never write over a round**: people go back to the earlier one.
- Keep `<work>/rounds.md`: what each round tried, what the user said, what was refused. Read it before drawing again.
- Form first, color after: with both changing, nobody knows which one they liked.
- After three rounds with nothing getting closer, the problem is the idea and not the drawing. Go back to step 1 with what
  was refused.

## 6. Build

With the choice made, clean the mark: whole numbers, equal thicknesses equal, no shape that is not seen. Ask where the files
go in the project (usually `brand/` for the sources and the public folder for the icons), and whether it should keep the
script to build them again. Then put `mark.svg` and `logo.json` there, with `sources` and `public`, and:

```sh
node <skill>/scripts/logo.mjs build <project>/brand/logo.json
```

| File | For |
| --- | --- |
| `logo.svg`, `logo-color.svg`, `logo-white.svg` | mark and name, the name as outlines (with `wordmark`) |
| `app-icon.svg`, `icon.svg`, `favicon.ico`, `favicon-32.png` | the web |
| `apple-touch-icon.png` | iPhone: a full square, because iOS rounds it |
| `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` | an installed web app; the last one is cropped by Android |
| `badge-96.png` | notifications on Android, which keep only the shape |
| `og-image.png` | the picture of a shared link, plain: the logo in the middle (with `wordmark`) |

It writes over files of the same names: look at what is there first, and ask before replacing icons the project has. To keep
it in the project, copy `scripts/logo.mjs`, add the two packages as development dependencies and a command to run it.

**Look at the files made**, the small ones and the cropped one above all. Then point the project to them:
[references/using.md](references/using.md) has the tags, the manifest and what goes wrong.

Then offer the art of the link, with words and a drawing, which says much more than the logo alone:
[references/preview.md](references/preview.md). For an app that goes to the stores, offer their pictures too.

## 7. Say it plainly

- That a mark is original cannot be known from here: you did not search registered trademarks. For a public product, say
  that the user should search before investing in it.
- The licence of the font has to allow a logo. The SIL Open Font License does.
- This makes geometric marks. For a mascot, a drawing by hand or lettering, say that a designer or another tool does better.
- Do not send the project to an image service, nor use a paid one, without the user asking.
