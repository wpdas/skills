# From the pictures to the shader

The shader walks along a ray for each pixel until it touches a shape described by its distance (a signed distance field, SDF). The body is
about 1 to each side of the middle and the canvas shows 1.42, so ears, a glow and a jump fit. Change only the parts marked `DRAW` and the constants; the
uniforms are what `mascot.js` gives.

## The body

- One main shape and few additions. A superellipsoid (`pow(|x|^n + |y|^n + |z|^n, 1/n)`, with n between 2 for a ball and 4 for a box with round
  corners) covers most heads. Different radii above and below give a chin.
- Join with `blend` (0.05 to 0.15) what is one piece, and with `min` what is another part, giving it a number of its own in `.y` so it gets its own material.
- Mirror what comes in pairs with `p.x = abs(p.x)`: half the cost.
- A visor, a face plate or a snout is a dent or a bump of the main shape near its front (`p.z > 0.`), with `smoothstep` of a 2D shape. With only color and no
  relief it looks like a sticker when the head turns.
- An SDF that is stretched is not exact. If there are holes or noise at the edges, walk shorter steps (`d * .85` to `.7`) before raising the count of 72.

## The face

The eyes and the mouth are 2D shapes over the front of the body, in its own coordinates (`q.xy`), so they turn with it.

- `uLook` slides the face over the body besides the turn of the head: this is what reads as looking. With more than some 0.12 an eye falls
  off the edge when it looks to a side; look at "left", "right" and "corner" on the sheet.
- Use `arc` for closed eyes and mouths. It is a true circle: with a parabola, or anything whose distance is not exact, streaks of light come out of the ends
  once there is a glow.
- Open and closed eyes are two shapes mixed by `uOpen`. Keep the mix between .12 and .38, or the blink shows something in between.
- Larger than in the pictures, by some 10 to 20%: at 56 px small eyes disappear.

## Material and light

- **Plastic, clay, rubber**: the example. Light that wraps around (`dot * .5 + .5`), shadows that change in color and not to gray, one soft highlight.
- **Metal**: it is made only of what it reflects. Write a small studio as a function of the reflected direction: a large light above, a dark band at the
  horizon, one color at each side, and take the color from there. Without the dark band it looks like plastic.
- **Glass, a screen**: dark, with a gradient, one reflection, and the eyes giving light: `exp(-distance * 11.)` around them.
- **Moving light**: a narrow band that runs over the metal with the time and the turn gives life to a mascot at rest. One, slow.
- Blown-out white is the most common fault: the light adds up. Compress at the end (`c / (1. + max(c.r, max(c.g, c.b)) * .1)`) and compare with the pictures.
- The glow around it (`halo`) is seen on dark pages and dirties light ones. Look at both, and lower it to 0 if the mascot gives no light.

## Cost

It is drawn 60 times a second on a phone. Keep `body` short, since it runs up to 72 times a pixel and four more for the normal; no loops inside it, no textures. Shadows,
reflections that walk again and noise are not worth it at this size.

A shader that does not build says so in the console: `look.mjs` prints it. `half`, `input`, `output` and `sample` are reserved words.
