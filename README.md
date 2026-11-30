# Image Convert

A free, private image converter that runs entirely in your browser. Convert between PNG, JPEG, WebP, AVIF, GIF, BMP, TIFF, ICO, TGA and more — resize and recompress on the fly.

**Live:** https://jctansg.github.io/imageconvert/

## Features
- Batch convert multiple images at once
- 9+ output formats: PNG, JPEG, WEBP, AVIF, GIF, BMP, TIFF, ICO, TGA
- Per-image convert dialog to override settings for a single file
- Resize by width, height, or percentage; adjustable quality slider
- Download results individually or as a single ZIP (JSZip, local)
- Light/dark theme, share button, works offline (PWA)

## Languages
English, 中文, हिन्दी, Español, Français, Bahasa Indonesia, Português, Русский, العربية, 日本語, 한국어, Tiếng Việt — pick a language in the topbar.

## How it works
- Runs entirely in the browser; no backend, no uploads
- Images are processed locally with ImageMagick compiled to WebAssembly (~10 MB engine downloads once, then works offline)
- No API keys required

## Run locally
Any static server from the repo root or this folder:
```bash
python3 -m http.server 8000
# → http://localhost:8000/imageconvert/index.html
```

## Structure
```
imageconvert/
├── index.html … vn.html   # one page per language
├── style.css              # all styles
├── app.js                 # application logic (ES module)
├── i18n.js                # dictionaries + t()/applyStaticI18n()
├── sw.js                  # service worker (PWA offline cache)
├── manifest.webmanifest   # PWA manifest
└── icon.svg / og-image.png
```

## License
MIT
