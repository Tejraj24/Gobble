# Gobble

Gobble retrieves a public website's HTML, shows a static, sandboxed preview, and
provides HTML export plus an HTML-informed system design prompt.

## Configure

Gobble can fetch public HTML directly from its server and does not require an API
key for ordinary public pages. To route requests through ScrapingDog instead, copy
`.env.example` to `.env` and set `SCRAPINGDOG_API_KEY` to your own key. Keep `.env`
private and never commit the key. The frontend calls Gobble's server; the key is
not sent to the browser.

For deployments using ScrapingDog, configure `SCRAPINGDOG_API_KEY` as a secret
environment variable in the hosting provider. `render.yaml` prompts for it during
service setup.

The workspace's **System design** tab builds a local architecture snapshot and a
copy-ready coding-agent prompt from the extracted page structure. To enable the
**Generate with Gemini** action, add `GEMINI_API_KEY` to `.env` for local work or
set it as a secret environment variable in your hosting provider. The Render
Blueprint includes this optional secret; set it in the Render dashboard if it was
left blank during setup. The key is used only by the server and is never sent to
the browser.

## Deploy to Render

Push this repository to GitHub, then create a new **Blueprint** in Render and
select the repository. Render will use `render.yaml` to install dependencies,
build the app, and start the production server. Add `GEMINI_API_KEY` in the
service's Environment settings to enable Gemini; add `SCRAPINGDOG_API_KEY` only
if you want extraction routed through ScrapingDog.

## Run locally

Prerequisite: Node.js 18 or newer.

```powershell
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Enter a public website URL and
select **Get HTML**. The server fetches the page directly unless ScrapingDog is
configured.

If the development server reports that its HMR WebSocket port is already in use,
stop any other Gobble/Vite dev server. You can also disable hot reload for this
run in PowerShell with `$env:DISABLE_HMR='true'; npm.cmd run dev`.

## Build and run

```powershell
npm run build
npm start
```

The preview uses the returned HTML in a sandboxed iframe. Scripts, embedded frames,
event handlers, and form submissions are disabled in the preview; the downloaded
HTML remains the original ScrapingDog response.

## API

`POST /api/extract` accepts `{ "url": "https://example.com" }` and returns
`{ "url": "...", "html": "..." }`. Requests must target public HTTP or HTTPS sites;
private and local addresses are rejected. The server limits response size and
validates redirects before following them.
