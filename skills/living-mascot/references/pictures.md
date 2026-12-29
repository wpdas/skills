# The pictures of the mascot

What to ask for, from the most to the least useful:

1. From the front, looking ahead, the head filling most of the picture.
2. Turned to one side, about 45 degrees (3/4). It says how deep each part is, which the front does not.
3. The five moods: attentive, happy (eyes closed in a smile), thinking (looking up), talking, asleep.
4. From the side and from the back, if it has something there.

1024 px or more, one character in each picture, plain background, the same light in all. A picture that already exists, as a logo or a
sticker, serves as the first one.

## With no pictures

You do not draw the character. Offer this prompt, filled with what the user said and the colors of the project, for the image model they
prefer, and suggest generating the second and the third from the first, given as reference, so it stays the same character:

> A friendly mascot for **[what the product is]**: **[a small robot / a drop / a cat…]**, only the head, no body, no arms. Few large, round,
> smooth shapes, readable at 40 pixels. **[Material: satin metal, soft plastic, clay]** in **[colors]**. A simple face: two oval eyes and a small smile. One soft
> light from the upper left. Facing the camera, centered, filling 80% of the frame, on a plain **[light/dark]** background. No text, no props.

Then, from that picture:

> The same character, same light and materials, head turned 45 degrees to its left.

> The same character, same framing: (1) eyes closed in a happy smile, (2) thinking, looking up, (3) talking, (4) asleep.

"Few large, round, smooth shapes" matters most: it is what a shader draws well and what is still read in the corner of a phone.

## Before drawing

- Is it theirs? Do not redraw the character of another brand, film or game, nor a real person: say so and ask for one of their own.
- When the pictures disagree with each other (three ears in one, two in another), ask which one is right.
- Write down what you see before any code: shapes and their proportions to the head, where the eyes are, colors by number, what shines and
  what does not, what gives light. Compare the sheet with this list.
