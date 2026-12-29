# Placing it in a page

What `mascot.js` already does, and has to stay true when it is ported:

## Loading

- The page does not wait for it: its code is a file of its own, asked for after the page. Until it is drawn, and for good with no WebGL 2, on a device that takes over 70 ms a
  frame, or when the browser takes the context away, the still picture is there, of the same size and in the same place.
- With a page that is drawn on the server, only the reserved place and the picture are in the HTML.
- Build the shader with `KHR_parallel_shader_compile` where it exists, and only then ask whether it is ready: asking before holds the page.
- One canvas, of the largest size it is shown at, scaled by CSS. A page has few WebGL contexts: let go of the ones that leave (`WEBGL_lose_context`), and make a new `<canvas>` for the
  next, since the old one never gives another. In React this happens in development, where effects run twice.

## From the top to the corner

- Two places, `position: absolute` at the reserved place and `fixed` in the corner, changed by an `IntersectionObserver`. Animate only the change, from where it is seen to be to
  where it goes (`placeMascot`). Following the scroll with a script shakes on an iPhone, where the scroll does not wait for scripts.
- **Measure its place before the first paint** (in React, `useLayoutEffect`), and not when an observer answers. Safari may draw the mascot in the first frame, before any
  observer: it is born in the corner and flies to the top as the page opens. Chrome usually takes longer to build the shader, which hides it. `look.mjs --trace` builds it at once on purpose.

## On a phone

There is no cursor: it looks at the last touch and, by itself, around. Whole in the corner it is over what lists have at their right end: prices, buttons, menus. On a page that is
read this is fine; in an app, try it over the busiest screens and choose with the user:

- **Peeking**: it comes whole, and after some 2 seconds goes behind the edge, half in sight, looking at the screen (`restingGaze: { x: -0.75, y: 0.15 }`). A press opens it.
- **In the header**, in a place of its own.
- **Only when asked for**, from the menu.

Hide it on forms, while something is typed and with a menu or sheet open. The area that is pressed has at least 44 px on its longer side, and nothing outside it takes
presses (`pointer-events: none` around it). Above a tab bar, add its height and `env(safe-area-inset-bottom)`.

## Behavior

- Asleep 5 s after the cursor leaves the window, 30 s with nothing done, 20 s on a phone. Moving wakes it with a small jump.
- 60 frames a second only while something moves it, 30 at rest, 15 asleep, and none 12 s after falling asleep.
- `prefers-reduced-motion`: one frame for each mood, no flight, no snoring.
- It never speaks first: no opening by itself, no sound, no bubble that comes back after being closed.
- The switch that turns it off is kept on the device or in the account; turned off, what it opens still has another way in.
