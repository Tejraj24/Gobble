# Gobble

Gobble retrieves a public website's HTML, shows a static, sandboxed preview, and
lets you copy or download the returned HTML from the Design System panel.

## Configure

Gobble can fetch public HTML directly from its server and does not require an API
key for ordinary public pages. To route requests through ScrapingDog instead, copy
`.env.example` to `.env` and set `SCRAPINGDOG_API_KEY` to your own key. Keep `.env`
private and never commit the key. The frontend calls Gobble's server; the key is
not sent to the browser.

For deployments using ScrapingDog, configure `SCRAPINGDOG_API_KEY` as a secret
environment variable in the hosting provider. `render.yaml` prompts for it during
service setup.

## Run locally

Prerequisite: Node.js 18 or newer.

```powershell
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Enter a public website URL and
select **Get HTML**. The server fetches the page directly unless ScrapingDog is
configured.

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
