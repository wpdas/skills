---
name: iphone-safari
description: "Shows a web page as Safari on an iPhone draws it, from a Mac with Xcode: photographs it in the iOS simulator, measures elements, and simulates the on-screen keyboard, which does not open in an automated simulator. Use when a page, web app or PWA looks wrong on an iPhone or in iOS Safari: a gap or the page showing between a chat, bottom sheet or modal and the keyboard, a field or button hidden behind the keyboard, a fixed header or footer that moves, zoom when a field is focused, safe areas, 100vh or dvh. Also when building or changing a bottom sheet, chat, modal or fixed bar with a text field for phones, before saying it works on an iPhone, and when the user asks to test on an iPhone, in Safari or in the simulator. Not for native iOS apps, React Native, or desktop Safari."
license: MIT
metadata:
  version: "0.1.0"
---

# A web page on an iPhone

`<skill>` below is the folder this file is in. The script needs macOS, Xcode with an iOS simulator, and Node.js 20 or
newer. Without a Mac, go to [Without the simulator](#without-the-simulator).

## 1. Reproduce before changing anything

Serve the page locally; the simulator reaches `localhost` of the Mac. Then:

```sh
node <skill>/scripts/shot.mjs http://localhost:3000/ \
  --click "#open-chat" --wait "[role=dialog] textarea" \
  --measure "[role=dialog]" --measure "[role=dialog] textarea" \
  --keyboard --out before.png
```

It opens the page, presses what `--click` says, waits, photographs the whole screen and prints a JSON with where each
measured element is. It takes some 30 seconds, 10 of them to turn a simulator on; it turns off the one it turned on, and
leaves alone one that was on. `--help` lists the rest (`--theme dark`, `--device`).

**Look at the picture**, not only at the numbers: a gap or a color is only seen there. In the numbers, with
`--keyboard`, what has to be reached ends at `inSight` or above, and `sideways: true` means the page scrolls sideways.

## 2. Know what the keyboard does

The real keyboard does not open when the simulator is automated, and settings do not change that: do not spend time on
it. With `--keyboard` the script tells the page what an iPhone would (`visualViewport.height` gets smaller and `resize`
fires) and paints a gray keyboard with its bar.

What surprises who only tests in Chrome:

- The keyboard **covers** the page: `innerHeight`, `100vh` and `100dvh` do not change, only `visualViewport` does.
- `visualViewport` ends **above the bar with the "✓"**, and that bar is see-through: a sheet that ends exactly there
  leaves some 100 px where the page behind shows. The sheet has to go on painting its color under the bar.
- iOS may also move what is in sight over the page (`visualViewport.offsetTop`).
- A field with text under 16 px makes the page zoom on focus.

Before writing a fix, read [references/keyboard.md](references/keyboard.md): the CSS and the listener that work, and the
numbers to simulate with.

## 3. Fix, and photograph again

Same command, `--out after.png`, and compare the two. Look for the same fault in every other sheet, modal or fixed bar
that shares the placement: it is rarely in one alone. Then a normal picture without `--keyboard`, and `--theme dark` if
the page has one.

## 4. Say what was not seen

The simulator does not show the keyboard opening and closing, the page dragged with it, haptics, or an app installed on
the home screen. Say so, and ask the user to look on a real iPhone. A local address does not reach their phone unless the
server listens on the network, which exposes it: ask before doing that.

## A page that needs someone signed in

The simulator has no session. Do not look for the user's password, cookies or secrets. Ask how to sign in locally, or use
Chrome with `/api` answered by invented data and the snippet below, saying it was Chrome.

## Without the simulator

In Chrome, at 393 by 714, with the page open, the layout can be checked, though Chrome is not Safari:

```js
const inSight = innerHeight - 344;
Object.defineProperty(visualViewport, 'height', { configurable: true, get: () => inSight });
visualViewport.dispatchEvent(new Event('resize'));
```

## When Safari refuses

- **"already paired with another WebDriver session"**: an earlier run was killed before it finished. `pgrep -fl safaridriver`,
  end the one you started, `xcrun simctl terminate booted com.apple.mobilesafari`, and run it again. If it is not yours, ask.
- **"Could not create a session" about remote automation**: the user runs `safaridriver --enable` once; it asks for their
  password.
- **"never showed"**: open the address in a browser. A page that stays white is a problem of the server, not of Safari.
- **A tip of Safari over the page**: a simulator used for the first time shows one. Run it again.
