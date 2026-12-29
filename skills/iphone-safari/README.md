# iphone-safari

Lets an agent see a web page as Safari on an iPhone draws it, keyboard included, instead of guessing from Chrome.

## Install

```sh
npx skills add wpdas/skills -s iphone-safari      # this project
npx skills add wpdas/skills -s iphone-safari -g   # every project of your user
```

Needs macOS, Xcode with an iOS simulator, and Node.js 20 or newer. Without them, the agent still gets the rules and a way to
check the layout in Chrome.

## Use

> "On my iPhone the page shows between the chat and the keyboard." · "Check this modal on an iPhone."

The agent photographs the page in the simulator, before and after the change, and measures what matters. The script also
runs by itself:

```sh
node skills/iphone-safari/scripts/shot.mjs http://localhost:3000/ --keyboard --out iphone.png
```

- **The keyboard is simulated.** The real one does not open in an automated simulator, so the page is told what an iPhone
  would tell it and a gray keyboard is painted. The sizes come from one real iPhone and can be changed.
- It does not show the keyboard opening and closing, an installed app, or a page that needs someone signed in.
- It turns off the simulator it turned on, and leaves alone one that was on.

## Tested

On 2026-12-29, on macOS 27.2 with Xcode 26.4 (iOS 26.4) and Node.js 22, with a page made to have the gap under its chat:

- Claude Code 2.1.358 loaded the skill, reproduced the gap, fixed it and photographed it again.
- Codex CLI 0.180.0-alpha.5.1 and OpenCode 2.6.7 (with a local model) loaded it and gave the same fix and a command to
  reproduce; they did not run the script.

Not tested: the fix under the real keyboard of an iPhone, an iPhone on its side, other versions of iOS, and Node.js 20.

## Credits

[`ios-keyboard-viewport`](https://github.com/amirtaqiabadi/ios-keyboard-viewport) goes further into placing things by
`visualViewport`, and [`safari-shot`](https://github.com/0xBADC0FFEE/safari-shot) into the colors Safari paints in its bars,
with no simulator. No text or code was copied from them.
