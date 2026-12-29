# The keyboard of the iPhone and a web page

## What the page can know

| | Keyboard closed | Keyboard open |
| --- | --- | --- |
| `innerHeight`, `100vh`, `100dvh` | the page | the same |
| `visualViewport.height` | the page | what is in sight above the keyboard and its bar |
| `visualViewport.offsetTop` | 0 | how far iOS moved what is in sight over the page, often not 0 |
| events | - | `resize` and `scroll` on `visualViewport`, none on `window` |

Chrome on Android, since version 108, also resizes only what is in sight, unless the page asks otherwise with
`interactive-widget=resizes-content` in the viewport tag. Safari has no such option. Use the same variables for both: where
the page does get shorter, they come out as nothing covered.

## Numbers to simulate with

Portrait, Safari of iOS 26, iPhone of 393 points, read from a photograph of a real one on 2026-12-29, so approximate:

- some 344 px less in sight than with the keyboard closed;
- the first 100 of them are the see-through bar (arrows and "✓", with the address over it); the keyboard is under it.

They change with the device, the language, the suggestions and the version of iOS. For another case ask the user for a
screenshot, measure it (divide by 2 or 3, the scale of the screen) and pass `--covered` and `--bar`. A fix must not depend
on the number.

## Keep what is covered in CSS

One listener, once, near the root of the page:

```js
const viewport = window.visualViewport;
if (viewport) {
  const root = document.documentElement.style;
  const update = () => {
    const isZoomed = viewport.scale > 1.01; // moving over a zoomed page is the user's doing
    root.setProperty('--keyboard-inset', `${Math.max(0, Math.round(innerHeight - viewport.height - viewport.offsetTop))}px`);
    root.setProperty('--visual-height', `${Math.round(viewport.height)}px`);
    root.setProperty('--visual-top', isZoomed ? '0px' : `${Math.max(0, viewport.offsetTop)}px`);
  };
  update();
  viewport.addEventListener('resize', update);
  viewport.addEventListener('scroll', update);
}
```

Check first whether the project or its library already does it: React Aria puts `--visual-viewport-height` on its
`ModalOverlay`.

## A sheet or a chat with a field

Either stand it on the keyboard, or put it in a box that is exactly what is in sight. Not both.

```css
.sheet {
  position: fixed;
  inset: auto 0 var(--keyboard-inset, 0px);
  max-height: calc(var(--visual-height, 100dvh) - 1.5rem);
  overflow: auto;
  background: var(--sheet);
  /* What the bar of the keyboard lets through: the sheet's own color goes on under it. */
  box-shadow: 0 6rem 0 var(--sheet), 0 12rem 0 var(--sheet);
}

/* or */
.in-sight {
  position: fixed;
  inset: var(--visual-top, 0px) 0 auto;
  height: var(--visual-height, 100dvh);
  display: flex;
  align-items: end;
}
```

- The shadows are the sheet's shape moved down, so nothing changes in the layout, and `overflow: hidden` on the sheet
  does not cut them (a pseudo-element would be cut). Each step has to be shorter than the sheet. An ancestor with
  `overflow: hidden` or `contain: paint` does cut them.
- With the keyboard closed they fall below the screen and are not seen.
- A dark backdrop drawn as a shadow (`0 0 0 100vmax`) goes last in the list, under them.
- The color is the one of the foot of the sheet, in both themes, and so is the one of its safe area padding.

## Also

- The text of a field at 16 px or more, or Safari zooms the page. Do not turn zoom off in the viewport tag.
- `env(safe-area-inset-bottom)` is 0 in Safari with its toolbar and some 34 px in an app on the home screen: a strip that
  only shows there.
- Safari does not focus a button when it is tapped, and has no `navigator.vibrate`.
