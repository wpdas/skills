# The pictures of the App Store and Google Play

Real screens of the app, each in the drawing of a device under a short promise, in the exact size of every slot. The same way
of working as the rest: options, a sheet, look, choose, another round. It needs Chrome and `playwright-core`.

## 1. Which slots

| Name in `sizes` | Size | For |
| --- | --- | --- |
| `iphone` | 1320 × 2868 | iPhone with the large Dynamic Island. Apple scales it down to most of the others |
| `iphone-medium` | 1206 × 2622 | the medium one, which Apple's page lists as required, and which does not take the large size |
| `ipad` | 2064 × 2752 | 13" iPad: required when the app runs on iPad |
| `apple-header` | 3840 × 1646 | header of the product page (optional) |
| `apple-search` | 3840 × 2560 | search results (optional) |
| `play-phone` | 1080 × 1920 | Google Play, 2 to 8 |
| `play-tablet-7`, `play-tablet-10` | 1440 × 2560, 1800 × 3200 | tablets on Google Play, 4 to 8 |
| `play-feature` | 1024 × 500 | the feature graphic: one |

Read on 2026-12-29 at [Apple, screenshots](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/),
[Apple, header and search](https://developer.apple.com/help/app-store-connect/reference/app-information/creative-assets-specifications/)
and [Google Play](https://support.google.com/googleplay/android-developer/answer/9866151). **They change (a folding iPhone has
sizes of its own): open the pages again before a submission**, and give another size as
`{ "name": "...", "width": 0, "height": 0, "frame": "iphone" }`. Apple takes up to 10 for each size, in PNG or JPEG with no
transparency.

Ask which stores and whether it runs on tablets. Do not make iPad pictures for an app that does not support it.

**Icons**: `"store": "store/icons"` in `logo.json` makes `build` write `app-store-1024.png` (no transparency) and
`google-play-512.png`, both full squares: the stores round them.

## 2. The screens and the words

Choose 4 to 6 screens, the best first: many people see only the first two or three. For each, a title of up to some six words
with what the person gains, and one short line. **Show the list of screens and words and have it approved before drawing**: it is
the user's sales text.

- The app does what the words say, in the version being sent. The privacy answers given to the stores must agree too.
- Apple: the app in use, not only a splash or sign-in screen; no prices; invented account data, never a real person's; nothing
  about another platform, so no Android device in a picture for Apple. Fit for age 4 and up.
- Google: words on 20% of the picture at most; no "best", "#1", "new", "sale", number of downloads, nor "install now". It asks
  to avoid drawings of devices, above all in the feature graphic: `play-feature` has none, and `"frame": "none"` in a size of
  your own takes it off. A phone around the screenshot is common there, but tell the user it goes against that advice.

## 3. Photograph the app

In a folder of the project (`scripts/store-art/`, say), with `shots/` ignored by git:

```sh
npm install -D playwright-core          # it uses the Chrome of the machine
cp <skill>/assets/store-art.html .
node <skill>/scripts/store.mjs --help   # every field of store.json
node <skill>/scripts/store.mjs shoot store.json
```

- **A local app with a demonstration account, never production and never the user's own data.** Invent names that are of nobody
  the user knows, and enough rows for the screen to look used. Make the data through the app's own API or screens, and remove
  the last run's before making it again.
- A screen that needs a sign-in, or that changes state (open, then sorted, then closed), goes in `flow.mjs`: do the step,
  `await shoot(...)`, do the next. Passwords come from the environment, not from the file.
- Hide what is not the app: the consent banner, the news window, "install this app", the badge of the development server. By the
  keys the app keeps in `localStorage`, or by `hide`.
- `NAME-tablet` in `shots/` is used in tablets in place of `NAME`: photograph it with `"device": "tablet"`.
- **Native app**: put the captures in `shots/` yourself: `xcrun simctl io booted screenshot shots/home.png` (iOS simulator),
  `adb exec-out screencap -p > shots/home.png` (Android). They come with the system's own bar: take the drawn one
  (`.status`) out of the template. `xcrun simctl status_bar booted override --time 9:41` cleans it first.

Look at every capture before going on: signed in, nothing over it, in the right language, no invented name cut.

## 4. Draw and compare

`store-art.html` is only a starting point, and left as it is it looks like everybody's. Take the brand's colors, font and
shapes to it (`brand` in `store.json`, then the HTML). First round: **one screen in three different drawings**, a template
each: the device straight, the device tilted with something of the brand behind, the screen large and cut with no device. Only
when one is chosen make the whole set.

```sh
node <skill>/scripts/store.mjs render store.json
```

It says which file did not load, which words leave the picture or Apple's safe area, and when they pass Google's 20%. The words
need `data-copy` for that. It cannot see the rest, so **open each `shots/sheet-<size>.png`, and one of each size whole**:

- the title readable at the size of the sheet, which is near what the store shows;
- words over a shape of another color: light over dark or dark over light in **every** size, since the shape moves;
- what the title promises is inside the device, and not under the cut (`offset` brings it up);
- the set looks like one, and the first says what the app is;
- the tablet has the tablet layout, not a stretched phone.

## 5. Deliver

- Keep `store.json`, the template, the font and `flow.mjs` in the project with a command that runs both steps: when the app
  changes, the pictures are made again. Ask whether the pictures go in git too.
- One language is one `store.json` with its own `out`, and screens photographed in that language.
- Sending them to the stores is the user's.
