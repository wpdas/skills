# Drawing a mark

## The file

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 250 296" fill="currentColor">
  <rect width="72" height="296" rx="36"/>
  <rect x="110" width="140" height="72" rx="36"/>
  <circle cx="146" cy="260" r="36"/>
</svg>
```

- `currentColor` for what follows the background (white over it, the brand's color on white). A color written by its number
  stays the same everywhere: at most one, for one detail, and it has to be seen on both grounds.
- Only shapes and paths. The script refuses `<text>`, images, filters, scripts and anything from outside the file.
- No background: the script draws it. The mark is measured and centered by what it draws, whatever the `viewBox`.
- A hole is a hole (`fill-rule="evenodd"`, or a `mask`), never a shape painted in the color of the background, which shows up as
  soon as the background changes.

## For it to survive 16 px

The mark takes some 58% of the icon, so at 16 px it has about **nine pixels**. From that comes almost everything:

- Two to five shapes. Whoever saw it for a second should be able to draw it.
- Lines and gaps of at least 1/9 of the larger side; better 1/5. A gap thinner than the lines around it closes first.
- Two or three thicknesses that are clearly different, or a single one. Almost equal looks like a mistake.
- One radius, or radii that follow from the thicknesses (the half of it, for round ends).
- Right angles, 45° and circles stay sharp; angles close to them look crooked.

## For the eye, not the ruler

- A circle beside a square of the same height looks smaller: some 3% larger, it looks equal.
- A triangle, or a letter open on one side (F, C, E), looks off center when it is centered: `offset` moves it, usually by less
  than 1.
- A horizontal bar looks thicker than a vertical one of the same thickness.
- What is in the middle looks low: the middle of a letter is a little above the half.

## What makes a logo look generated

- The initial in a rounded square with a gradient, and nothing else.
- Swooshes, orbits, a globe, sparkles, hexagons, gradients of three colors, a letter made of circuits.
- Two ideas in one mark. Choose one; the other goes to the next option.
- A perfect symmetry with no detail that is its own. One cut, one gap, one piece out of line gives it a face.
- Explaining it takes a paragraph.

A good idea usually comes from a thing of the product with a form of its own: the lines of a statement that together make an
"F" say "finance" with no coin.

## Do not

- Draw from memory something close to a known logo, "inspired" by it. If one comes to mind when looking at yours, change it.
- Use flags, the symbols of a currency, of a religion or of an organization without the user asking.
