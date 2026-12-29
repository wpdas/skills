# brand-kit

Designs a logo with you, in rounds, and builds every file from the one you choose. Also the picture that shows when a link of
the site is shared (the "SEO art", `og:image`) and the pictures of the App Store and Google Play, the same way.

## Install

```sh
npx skills add wpdas/skills -s brand-kit      # this project
npx skills add wpdas/skills -s brand-kit -g   # every project of your user
```

Needs Node.js 20 or newer and npm: the agent installs `@resvg/resvg-js` and `fontkit` in a work folder. The art of a link needs
Chrome, Chromium or Edge; the pictures of the stores need Chrome or Edge, and `playwright-core`.

## Use

> "Make a logo for this project." · "I like 2, but with the dot of 5." · "None of these, try again." · "Make the icons from
> this SVG." · "Make the SEO art of my site." ·
> "Make the App Store and Google Play screenshots."

1. The agent reads the project and asks what is missing.
2. It draws six different ideas and compares them on one sheet: at 64, 32 and 16 px, on light and dark, cropped to a circle,
   in one color and beside the name. What does not hold up is redone before you see it.
3. You choose, combine or ask for another round, as often as you like. Earlier rounds are kept.
4. From the chosen mark it builds the logo with the name, the favicons, the icons of an installed app and the preview of a
   shared link.

For the art of a link, the options are drawn as HTML with your logo, colors and font, and compared also in the small sizes of a
messenger. If it is not clear what you want, the agent asks.

For the stores, it photographs the real screens of your app, running on your machine with invented data, and puts each one in a
device with a title, in the size of every slot: iPhone, iPad, Android phone and tablets, the header and search pictures of
Apple, the feature graphic of Google.

The scripts also run by themselves:

```sh
node skills/brand-kit/scripts/logo.mjs sheet round-1     # compare the marks of a folder
node skills/brand-kit/scripts/logo.mjs build logo.json   # build every file
node skills/brand-kit/scripts/preview.mjs art-1         # photograph and compare arts of a link
node skills/brand-kit/scripts/store.mjs shoot store.json    # photograph the screens of the app
node skills/brand-kit/scripts/store.mjs render store.json   # every picture of the stores
```

## Limits

- It does not send anything to the stores, and their sizes change: the agent is told to check them again before a submission.
- It photographs web apps, and native ones that are web inside. For a fully native app the captures come from the simulator.
- It makes geometric marks, drawn as SVG. Not mascots, illustrations or lettering, and no image model is used.
- It does not search registered trademarks: do that before using a logo in public.

## Tested

On 2026-12-29, on macOS 27.2.1 with Node.js 22.16.0 and Google Chrome, in a small invented web app:

- **Claude Code 2.1.358** made the whole way alone, in three requests: a logo in two rounds and its icons, the art of a link in
  two rounds, and the pictures of both stores (iPhone, iPad, Android phone, feature graphic).
- **Codex CLI 0.180.0-alpha.5.1** and **OpenCode 2.6.7** loaded the skill and answered what to do next; they did not draw.
- Not tried: Windows and Linux, captures of a fully native app, sending the pictures to the stores, a link in a real messenger.

The way of working comes from two real apps: the logo and link picture of one, and the store pictures of the other.
