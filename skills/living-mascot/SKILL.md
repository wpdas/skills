---
name: living-mascot
description: "Brings the mascot of a site or app to life in the browser, in 3D and with no 3D library: it follows the cursor with its eyes and head, blinks, breathes, falls asleep when nobody is there, thinks and talks, moves from the top of the page to the corner on scroll, and opens a chat when pressed. Asks for reference pictures of the mascot, made in an image model, and draws it from them as a small WebGL shader. Use when the user wants an animated, living, interactive or 3D mascot, avatar or character on a page, eyes that follow the mouse, an avatar for a chat, assistant or help button, a floating character in the corner, or to give life to a mascot they already have as a picture. The chat is optional. Not for creating the character itself, logos, videos, games, or characters that walk or have a body with limbs."
license: MIT
metadata:
  version: "0.1.0"
---

# A mascot that is alive

`<skill>` below is the folder this file is in. What is ready: how it moves (`templates/mascot.js`), where it sits and a page
to try it. What you make: **the drawing**, one fragment shader that matches the pictures of the user's mascot.

The pictures are the design. Do not invent a character, nor "improve" the one in them.

## 1. Ask

Read the project first: its framework, its colors, whether it has a chat, a help button or a mascot already. Then ask only what is
missing, all at once, each with your suggestion:

1. **The pictures of the mascot.** Always ask, unless they were given: you draw from them, and an image model draws a character
   far better than you do in code. Ask for the files, from the front and turned to a side (3/4) at least; its moods and its back
   help. With none, give the prompt of [references/pictures.md](references/pictures.md), adapted to what they want, for them to run in the image model
   they prefer, and **wait for the pictures**.
2. **Where it lives**: at the top of a page and in the corner once that is scrolled away, only in the corner, or fixed in one place. On which pages.
3. **What pressing it does**: opens a chat that exists, a new one, the help, a link, or nothing.
4. **Text beside it** ("Ask me"): always, only on computers (suggested), or never.
5. **Whether people can turn it off**. Suggest yes inside an app that is used every day; not needed on a public page.

With no one there to answer: do what does not depend on the pictures and stop at them, saying so. Take your suggestions for the rest and say which.

## 2. Choose how it is drawn

Look at the pictures, all of them, and say which way you go and why:

| The mascot | Way |
| --- | --- |
| Few round shapes: a head, a robot, a ball, a drop, a ghost, an animal's face without fur | **Shader** (`shaderRenderer`): really turns, light runs over it, some 6 kB |
| Fur, hair, clothes, a person, fine textures, flat drawing with lines | **Pictures** (`pictureRenderer`): one of each mood, that tilts, breathes, jumps and sleeps; the eyes do not follow the cursor. Ask for the five moods, same size and framing, transparent background |

Only the head and what is on it: a mascot with a body goes from the neck up, and you say so.

## 3. Draw

Work outside the repository, or in a folder git ignores:

```sh
mkdir -p <work> && cp <skill>/templates/* <work>/
node <skill>/scripts/look.mjs <work> --ref front.png --ref side.png --out <work>/sheet.png
```

`shader.js` has an example mascot. Read [references/drawing.md](references/drawing.md), replace the parts marked `DRAW`, run the
command and **look at the sheet**: the references are in its first row. Repeat until it is the same character, in this order: silhouette,
proportions of the face, colors, material, light. Expect five to ten rounds; do not show the user the first ones.

For pictures, write `pictures.js` in place of `shader.js`: `export const pictures = { attentive: 'a.png', happy: … }`. There is no
sheet for them: look at the live page.

## 4. Show it alive

```sh
node <skill>/scripts/look.mjs <work> --serve
```

Give the user the address: moving the cursor, leaving the window for five seconds, scrolling, pressing it. A picture of it does not show what
they are approving. Ask about the likeness, the size and the way it moves. **Do not touch the project before they approve it.**

## 5. Put it in the project

Port `mascot.js` to the language and framework of the project; do not add a dependency for it. Keep the drawing, the movement, the texts
and the chat in files apart. [references/placing.md](references/placing.md) has what goes wrong: read it before writing. In short:

- It comes after the page: its code loaded apart, with a still picture in its place (`look.mjs <work> --still still.png`, then
  WebP) that stays where it cannot be drawn.
- Its place at the top is reserved, and known **before the first frame**.
- It is a real `<button>` with a name, and the mascot inside it is `aria-hidden`.
- On phones, whole in the corner, it covers prices and buttons: see the options there and look at the busiest screens.
- With `prefers-reduced-motion` it shows moods and does not move. At rest and asleep it spends less battery.

With a chat, read [references/chat.md](references/chat.md) too.

## 6. Check

- `node <skill>/scripts/look.mjs --trace <address of the page>`: it has to be seen in one place as the page opens. A photograph
  taken once the page settled does not show this fault.
- On a phone's size and a computer's: at the top, in the corner, over the busiest screen, chat open, light and dark.
- Each mood: thinking while an answer is awaited, talking once it came, and **not** talking when it failed.
- With no WebGL (`HTMLCanvasElement.prototype.getContext = () => null` before the page) and with reduced motion.
- In Safari, not only Chrome. If the skill `iphone-safari` is installed, use it.

Say what you did not see: how smooth it is and the battery on a real phone are for the user to tell.
