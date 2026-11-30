# MPUI Web

The website for **[MPUI — Multi Platform Universal Installer](https://github.com/MPUI-org/mpui)**:
a Ninite-style app picker where visitors select apps and get a ready-made
`.mpuibundle` file and bootstrap script for the MPUI CLI.

The site is a **fully static build** — plain HTML/CSS/JS with no backend. It
reads the app catalog straight from
[`mpui-catalog`](https://github.com/MPUI-org/mpui-catalog) via
`raw.githubusercontent.com`, so it can be hosted on any hosting (cPanel,
Netlify, S3, nginx...).

## Build

```bash
npm install
npm run build     # → dist/ (static files, safe to upload anywhere)
npm run dev       # Vite dev server
```

Upload the contents of `dist/` to your hosting's web root
(e.g. `public_html/`). No server-side code is required.

## Generated installers (Ninite-style)

Visitors select apps and click **Download installer (.exe)** — the site
produces a ready-to-run MPUI executable with their selection embedded. Double-
clicking it installs exactly those apps (silently, with cached installers,
offline-capable). How it is built:

1. **In the browser** (default): the site fetches the template executable and
   appends a small "bundle trailer" (the app list + manifests). The template is
   same-origin and browser-cached, so it is downloaded once per visitor.
2. **Via PHP** (`api/build.php?apps=firefox,vlc&name=My%20Apps`): the server
   merges template + trailer and caches the result — useful for shareable
   links and non-JS clients.

### Installer template

Upload a clean release executable from
[mpui releases](https://github.com/MPUI-org/mpui/releases) (e.g.
`mpui-win-x64.exe`) as **`api/private/mpui-win-x64.exe`** once. Everything
else works out of the box. Override the location at build time with
`VITE_TEMPLATE_URL` (e.g. a static `./mpui-win-x64.exe` next to `index.html`).

## PHP API

`api/` contains an optional tiny backend ("mpui-backend") for cPanel hosting:

| Endpoint | Purpose |
| --- | --- |
| `api/template.php` | streams the template executable (CORS + long cache) |
| `api/build.php?apps=…&name=…` | server-side installer generation, cached per selection |

`api/private/` (template) and `api/cache/` (merged installers) are protected
by `.htaccess` and must be writable by PHP (`api/cache`).

## Deploy via cPanel (Git)

This repo ships a [`.cpanel.yml`](.cpanel.yml) for cPanel's **Git Version
Control → Deploy** feature:

1. In cPanel, add this repository under *Git Version Control*.
2. Set the deployment path in `.cpanel.yml` (`DEPLOYPATH`, default
   `~/public_html/`).
3. Push to the repo and hit *Deploy* (or enable auto-deploy). The task list
   builds the site when Node.js exists on the host and rsyncs `dist/` into
   place.

If your host has no Node.js, run `npm run build` locally and upload `dist/`
through File Manager instead.

## Configuration

| Env (build time) | Meaning |
| --- | --- |
| `VITE_CATALOG_URL` | Catalog base URL (default `https://raw.githubusercontent.com/MPUI-org/mpui-catalog/main`). Point it at a fork or mirror if needed. |

Set it in `.env` or inline: `VITE_CATALOG_URL=... npm run build`.

## Related repositories

| Repo | Role |
| --- | --- |
| [mpui](https://github.com/MPUI-org/mpui) | Engine, CLI, desktop app, standalone executables |
| [mpui-catalog](https://github.com/MPUI-org/mpui-catalog) | App manifests this site displays |
| mpui-web (this repo) | The website / app picker |

Note: the MPUI desktop app and standalone executables embed a build of this
site for their offline `mpui ui` command (fetched at release build time), so
keep `npm run build` green — it feeds the app releases too.

## License

[MIT](LICENSE) © Mykola Kikets.
