# Using the files in a web project

```html
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/manifest.webmanifest">
<meta property="og:image" content="https://example.com/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="What the picture says">
<meta name="twitter:card" content="summary_large_image">
```

```json
{
  "icons": [
    { "src": "/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "/icon-512.png", "sizes": "512x512", "type": "image/png" },
    { "src": "/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ]
}
```

- Change the tags the project has instead of adding others, and take away the old files nothing points to, after asking.
- `og:image` is a whole address: many messengers ignore a relative one.
- `maskable` in an entry of its own. With `"any maskable"` in one, the icon with the extra margin shows everywhere.
- Browsers, phones and messengers keep an old icon for days. To see the new one, use a private window, and install the app
  again. Do not conclude from an old icon that the files are wrong.
- `logo.svg` follows the color of the text only when it is **inside** the page. In an `<img>` it is black: use
  `logo-color.svg` or `logo-white.svg` there.
- Beside the name written as text, the mark is decoration (`aria-hidden="true"`, or `alt=""`). Alone, it needs the name as its
  label.
- In a README on GitHub, which has two themes:

```html
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="brand/logo-white.svg">
  <img src="brand/logo-color.svg" alt="Example" width="240">
</picture>
```
