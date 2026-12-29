<p align="center">
  <img src="../../examples/living-mascot/teo.gif" width="260" alt="Téo, a robot's head in satin metal with a violet visor: looks to both sides, smiles and jumps, thinks, falls asleep and wakes up.">
  <img src="../../examples/living-mascot/pebble.gif" width="260" alt="An orange pebble with an antenna doing the same.">
</p>

# living-mascot

Brings the mascot of a site or app to life in the browser: it follows the cursor, blinks, falls asleep when nobody is there, thinks
and talks, and opens a chat when pressed. In 3D, with no 3D library.

Above, five seconds of two of them: Téo, drawn from pictures of an image model, and the example that comes with the skill. Téo is the mascot of a real app
and is only shown here: his drawing is not in the skill.

## Install

```sh
npx skills add wpdas/skills -s living-mascot      # this project
npx skills add wpdas/skills -s living-mascot -g   # every project of your user
```

Needs Node.js 22 or newer and Chrome, Chromium or Edge, to look at the mascot while it is drawn.

## Use

> "Bring our mascot to life at the top of the page." · "I want a 3D avatar for the chat, with eyes that follow the mouse."

**Bring pictures of the mascot**: from the front and turned to a side, made in the image model you prefer. The agent asks for them, and with
none it gives you a prompt to make them. It does not invent the character: it draws the one in the pictures, compares side by side, and shows it
to you alive before touching the project.

What is ready in `templates/`: the moods (attentive, happy, thinking, talking, asleep), the gaze, the way from the top of the page to the corner, what joins it to
a chat, and an example mascot. The chat is optional, and the assistant that answers in it is not made here.

- **Drawn by a shader**: heads and simple characters of round shapes. It really turns.
- **From pictures**: fur, clothes or fine detail. It tilts, jumps and sleeps, but the eyes do not follow the cursor.
- Only the head: no arms, legs or walking.

The script also runs by itself:

```sh
node skills/living-mascot/scripts/look.mjs <folder> --ref front.png --out sheet.png   # every mood and angle
node skills/living-mascot/scripts/look.mjs <folder> --serve                           # alive, to try
node skills/living-mascot/scripts/look.mjs --trace https://example.com                # where it is as a page opens
```

## Tested

On 2026-12-29, on macOS 27.2 with Chrome and Node.js 22:

- The example mascot, by shader and by pictures, at a computer's and a phone's size: the gaze, the corner, the chat, the sleep.
- The skill came out of a mascot published on a real site, drawn from pictures of an image model. A fault only seen there, in Safari (the mascot
  flying in as the page opened), is what `--trace` looks for.
- Claude Code 2.1.358, Codex CLI 0.180.0-alpha.5.1 and OpenCode 2.6.7 loaded the skill, asked for the pictures and stopped to wait for them.

Not tested: an agent drawing a new mascot with the skill from beginning to end, the example in Safari or on a real phone, the battery it takes, Linux and Windows.

## Credits

The behavior, of a mascot that watches the cursor, sleeps and goes to the corner, was inspired by the one of [marujo.dev](https://marujo.dev/). No code or drawing was
copied from it.
