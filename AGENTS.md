# AGENTS.md

This file provides guidance to AI coding agents working in this repository.

Personal website at https://bellini.dev: static HTML, CSS and JavaScript with no build step, dependencies or tests.

## Commands

```sh
python3 -m http.server                               # run locally at http://localhost:8000
npx --yes html-validate@latest *.html                # validate the HTML
doctl apps spec validate --schema-only .do/app.yaml  # validate the App Platform spec
```

`404.html` uses root-relative URLs because it is served from any path, so it only renders properly through a server. The other pages also open directly from disk.

## Deployment

A push to `main` deploys to DigitalOcean App Platform, which serves the repository root as is. Every file committed there is public on the site.

`.do/app.yaml` describes the app, including its domains. Applying it with `doctl` can change the live DNS records. The `bellini.dev` zone also holds the Zoho MX records for email, which must stay.

## Architecture

- **Pages:** there are no templates. The `<head>` metadata and `<nav>` are repeated in each HTML file, so a shared change goes into all of them. A new page also needs an entry in `sitemap.xml`.
- **`field.js`:** the snake background, loaded by every page. It draws on `<canvas id="field">` and adds the pause button. The snake avoids text by measuring the elements matched by the selector in `build()`, so new kinds of content under `main` have to match it or the snake runs over them.
- **Rain:** the strawberries that fall when the photo is clicked are a separate inline script and canvas in `index.html`.
- **Colors:** the custom properties in `style.css` are the source, and `field.js` reads them at load. `<meta name="theme-color">` repeats `--night` in each page.
- **Sizes:** the root font size grows on large monitors and `field.js` scales its grid from it. The size keeps a fixed part so browser zoom still works there.
- **Fonts:** Overpass is self-hosted. `Overpass Fallback` in `style.css` adjusts local fonts to the same metrics to avoid layout shift, so changing the font means tuning those values again.
- **Reduced motion:** with `prefers-reduced-motion`, the snake stays still and the rain and pause buttons are hidden.

## Content

- Keep text short: the site is mostly links and the photo.
- Talk links go to recordings and official conference pages only, not third-party write-ups.
