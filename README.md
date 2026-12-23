# Image Convert

A free, private image converter that runs entirely in your browser. Convert between PNG, JPEG, WebP, AVIF, GIF, BMP, TIFF, ICO, TGA and more — resize and recompress on the fly.

**Live:** https://jctansg.github.io/imageconvert/

## Requirements
- Node.js `>=22.23.4`
- npm

## Commands
Run these from the project root:

```sh
npm install
npm run dev       # local dev server at localhost:4321/imageconvert/
npm run build     # production build into dist/
npm run preview   # preview dist/ locally
npm run astro ... # run Astro CLI commands
```

The deployable site is the `dist/` directory. It is deployed at `https://jctansg.github.io/imageconvert/`, so `astro.config.mjs` sets `site` and `base`.

## Features
- Batch convert multiple images at once
- 9+ output formats: PNG, JPEG, WEBP, AVIF, GIF, BMP, TIFF, ICO, TGA
- Per-image convert dialog to override settings for a single file
- Resize by width, height, or percentage; adjustable quality slider
- Download results individually or as a single ZIP (JSZip, local)
- Light/dark theme, share button, works offline (PWA)

## Languages
English lives at `/`; the other eleven languages get their own routes (`/zh/`, `/hi/`, `/es/`, `/fr/`, `/id/`, `/pt/`, `/ru/`, `/ar/`, `/ja/`, `/ko/`, `/vi/`). `vn` is the internal code; it maps to the ISO `vi` prefix. Pick a language from the language menu to switch. Arabic renders right-to-left. The list of languages is English, 中文, हिन्दी, Español, Français, Bahasa Indonesia, Português, Русский, العربية, 日本語, 한국어, Tiếng Việt.

- Runs entirely in the browser; no backend, no uploads
- Images are processed locally with ImageMagick compiled to WebAssembly (~10 MB engine downloads once, then works offline)
- No API keys required

## Project structure
```text
src/
├── pageComponents/   Page body (ImageConvert.astro) and its CDN script tag
├── layouts/          Base HTML document and head metadata
├── lib/              i18n dictionaries, locale helpers, SEO, sitemap
├── pages/            Routes (/, /[locale]/), 404 and sitemap.xml endpoint
├── scripts/          Application logic (app.js)
├── styles/           Global CSS
├── data/             Per-language head copy and metadata (seo.js)
└── content.js        Site identity and canonical URL
public/
├── icon.svg
├── og-image.png
├── manifest.webmanifest
└── sw.js             Service worker (PWA offline cache)
```

All twelve routes share one page component, one stylesheet and the same application code; changing tool logic or a translation is a single-file edit that takes effect on every language. The page component keeps the JSZip CDN `<script>` tag in the head of the body markup.

## Updating content
- Site identity and canonical URL: `SITE` in `src/content.js`
- Languages and URL prefixes: `src/lib/locales.js`
- Translations: dictionaries in `src/lib/i18n.js`
- Per-language head copy and JSON-LD metadata: `SEO` and `JSONLD` in `src/data/seo.js`
- Page copy and markup: `src/pageComponents/ImageConvert.astro`
- Application logic: `src/scripts/app.js`
- Styles: `src/styles/global.css`
- Static files (icons, manifest, service worker, download payloads): `public/`

## Deployment
1. Run `npm run build`.
2. Upload the contents of `dist/` to the static host.
3. Confirm `SITE.url` in `src/content.js` and `base` in `astro.config.mjs` match the final public URL.

## License
MIT
