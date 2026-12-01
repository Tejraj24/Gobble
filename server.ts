import 'dotenv/config';
import express, { Request, Response } from 'express';
import http from 'node:http';
import https from 'node:https';
import path from 'path';
import dns from 'node:dns/promises';
import net from 'node:net';
import { brotliDecompressSync, gunzipSync, inflateSync } from 'node:zlib';
import { createServer as createViteServer } from 'vite';

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const SCRAPINGDOG_ENDPOINT = 'https://api.scrapingdog.com/scrape';
const SCRAPINGDOG_TIMEOUT_MS = 60000;
const DIRECT_FETCH_TIMEOUT_MS = 15000;
const MAX_REDIRECTS = 5;
const MAX_HTML_BYTES = 8 * 1024 * 1024;

app.use(express.json({ limit: '1mb' }));

const allowedOrigins = new Set(
  (process.env.CORS_ORIGINS || 'http://localhost:3000')
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean)
);

app.use((req: Request, res: Response, next) => {
  const origin = req.headers.origin;
  if (origin && allowedOrigins.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

class RequestError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = 'RequestError';
  }
}

function isPrivateAddress(address: string): boolean {
  const normalized = address.toLowerCase().replace(/^::ffff:/, '');
  if (net.isIPv4(normalized)) {
    const [first, second] = normalized.split('.').map(Number);
    return (
      first === 0 ||
      first === 10 ||
      first === 127 ||
      first >= 224 ||
      (first === 169 && second === 254) ||
      (first === 172 && second >= 16 && second <= 31) ||
      (first === 100 && second >= 64 && second <= 127) ||
      (first === 192 && (second === 0 || second === 168)) ||
      (first === 198 && (second === 18 || second === 19 || second === 51)) ||
      (first === 203 && second === 0)
    );
  }
  if (net.isIPv6(normalized)) {
    return !/^[23]/.test(normalized) || normalized.startsWith('2001:db8:');
  }
  return true;
}

async function resolvePublicAddresses(url: URL): Promise<string[]> {
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password
  ) {
    throw new RequestError('Only public HTTP and HTTPS URLs are supported.', 400);
  }
  const hostname = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname === 'metadata.google.internal'
  ) {
    throw new RequestError('Local and cloud metadata addresses are not allowed.', 400);
  }

  let addresses: string[];
  try {
    addresses = net.isIP(hostname)
      ? [hostname]
      : (await dns.lookup(hostname, { all: true })).map(
          entry => entry.address
        );
  } catch {
    throw new RequestError('The website hostname could not be resolved.', 400);
  }
  if (!addresses.length || addresses.some(isPrivateAddress)) {
    throw new RequestError('Private, local, and internal network addresses are not allowed.', 400);
  }
  return addresses;
}

async function validatePublicUrl(value: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new RequestError('Please provide a valid website URL.', 400);
  }
  await resolvePublicAddresses(url);
  return url;
}

interface DirectResponse {
  status: number;
  location?: string;
  contentType: string;
  contentEncoding: string;
  body: Buffer;
}

function requestPublicPage(url: URL, address: string): Promise<DirectResponse> {
  const transport = url.protocol === 'https:' ? https : http;
  return new Promise((resolve, reject) => {
    const request = transport.request({
      hostname: address,
      port: url.port || undefined,
      path: `${url.pathname}${url.search}`,
      method: 'GET',
      headers: {
        Host: url.host,
        'User-Agent': 'Gobble/1.0 (+public HTML extraction)',
        Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.1',
        'Accept-Encoding': 'identity',
      },
      signal: AbortSignal.timeout(DIRECT_FETCH_TIMEOUT_MS),
      servername:
        url.protocol === 'https:' &&
        !net.isIP(url.hostname.replace(/^\[|\]$/g, ''))
        ? url.hostname
        : undefined,
    }, response => {
      const status = response.statusCode || 502;
      const location = response.headers.location;
      if ([301, 302, 303, 307, 308].includes(status)) {
        response.resume();
        resolve({
          status,
          location,
          contentType: '',
          contentEncoding: '',
          body: Buffer.alloc(0),
        });
        return;
      }

      const chunks: Buffer[] = [];
      let total = 0;
      response.on('data', (chunk: Buffer) => {
        total += chunk.length;
        if (total > MAX_HTML_BYTES) {
          response.destroy(new RequestError('The website HTML is too large to preview.', 413));
          return;
        }
        chunks.push(chunk);
      });
      response.on('end', () =>
        resolve({
          status,
          location,
          contentType: response.headers['content-type'] || '',
          contentEncoding: response.headers['content-encoding'] || 'identity',
          body: Buffer.concat(chunks),
        })
      );
      response.on('error', reject);
    });
    request.on('error', reject);
    request.end();
  });
}

async function fetchPublicHtml(initialUrl: URL): Promise<string> {
  let target = initialUrl;
  for (let redirectCount = 0; redirectCount <= MAX_REDIRECTS; redirectCount++) {
    const addresses = await resolvePublicAddresses(target);
    let response: DirectResponse;
    try {
      response = await requestPublicPage(target, addresses[0]);
    } catch (error) {
      if (error instanceof RequestError) throw error;
      const timedOut =
        error instanceof Error &&
        (error.name === 'TimeoutError' || /timed out/i.test(error.message));
      throw new RequestError(
        timedOut
          ? 'The website took too long to respond.'
          : 'The website could not be reached.',
        timedOut ? 504 : 502
      );
    }

    if ([301, 302, 303, 307, 308].includes(response.status)) {
      if (!response.location) {
        throw new RequestError('The website returned an invalid redirect.', 502);
      }
      if (redirectCount === MAX_REDIRECTS) {
        throw new RequestError('The website redirected too many times.', 502);
      }
      try {
        target = new URL(response.location, target);
      } catch {
        throw new RequestError('The website returned an invalid redirect.', 502);
      }
      continue;
    }
    if (response.status < 200 || response.status >= 300) {
      throw new RequestError(`The website returned an error (${response.status}).`, 502);
    }
    if (
      response.contentType &&
      !/text\/html|application\/xhtml\+xml/i.test(response.contentType)
    ) {
      throw new RequestError('The URL did not return an HTML page.', 415);
    }

    try {
      const encoding = response.contentEncoding.toLowerCase();
      const html = encoding === 'identity'
        ? response.body
        : encoding === 'gzip'
          ? gunzipSync(response.body, {
              maxOutputLength: MAX_HTML_BYTES + 1,
            })
          : encoding === 'deflate'
            ? inflateSync(response.body, {
                maxOutputLength: MAX_HTML_BYTES + 1,
              })
            : encoding === 'br'
              ? brotliDecompressSync(response.body, {
                  maxOutputLength: MAX_HTML_BYTES + 1,
                })
              : null;
      if (!html) throw new RequestError('The website used an unsupported compression format.', 502);
      if (html.length > MAX_HTML_BYTES) {
        throw new RequestError('The website HTML is too large to preview.', 413);
      }
      if (!html.length) throw new RequestError('The website returned an empty HTML document.', 502);
      return html.toString('utf8');
    } catch (error) {
      if (error instanceof RequestError) throw error;
      throw new RequestError('The website HTML could not be decoded.', 502);
    }
  }
  throw new RequestError('The website redirected too many times.', 502);
}

async function readBoundedBody(response: globalThis.Response): Promise<Buffer> {
  const contentLength = Number(response.headers.get('content-length') || 0);
  if (contentLength > MAX_HTML_BYTES) {
    throw new RequestError('The scraped HTML is too large to preview.', 413);
  }
  const reader = response.body?.getReader();
  if (!reader) {
    const body = Buffer.from(await response.arrayBuffer());
    if (body.length > MAX_HTML_BYTES) {
      throw new RequestError('The scraped HTML is too large to preview.', 413);
    }
    return body;
  }

  const chunks: Buffer[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_HTML_BYTES) {
      await reader.cancel();
      throw new RequestError('The scraped HTML is too large to preview.', 413);
    }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks);
}

function extractHtml(responseBody: string, contentType: string): string {
  if (!/application\/json/i.test(contentType)) return responseBody;

  let payload: unknown;
  try {
    payload = JSON.parse(responseBody);
  } catch {
    throw new RequestError('ScrapingDog returned invalid JSON.', 502);
  }
  if (typeof payload === 'string') return payload;
  if (!payload || typeof payload !== 'object') {
    throw new RequestError('ScrapingDog returned no HTML.', 502);
  }

  const result = payload as Record<string, unknown>;
  const data = result.data && typeof result.data === 'object'
    ? result.data as Record<string, unknown>
    : undefined;
  const html = [
    result.html,
    result.body,
    result.data,
    data?.html,
    data?.body,
  ].find(value => typeof value === 'string');
  if (typeof html !== 'string' || !html.trim()) {
    throw new RequestError('ScrapingDog returned no HTML.', 502);
  }
  return html;
}

app.get('/favicon.ico', (_req: Request, res: Response) => {
  const iconRoot = process.env.NODE_ENV === 'production' ? 'dist' : 'public';
  res.sendFile(path.join(process.cwd(), iconRoot, 'icons', 'Gobble.png'));
});

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

app.post('/api/extract', async (req: Request, res: Response) => {
  const input = req.body?.url;
  if (typeof input !== 'string' || !input.trim()) {
    return res.status(400).json({ error: 'Please provide a website URL.' });
  }

  try {
    const normalized = /^https?:\/\//i.test(input.trim())
      ? input.trim()
      : `https://${input.trim()}`;
    const target = await validatePublicUrl(normalized);
    const apiKey = process.env.SCRAPINGDOG_API_KEY?.trim();
    if (!apiKey) {
      const html = await fetchPublicHtml(target);
      return res.json({ url: target.href, html });
    }

    const params = new URLSearchParams({
      api_key: apiKey,
      url: target.href,
      dynamic: 'false',
    });

    let upstream: globalThis.Response;
    try {
      upstream = await fetch(`${SCRAPINGDOG_ENDPOINT}?${params.toString()}`, {
        signal: AbortSignal.timeout(SCRAPINGDOG_TIMEOUT_MS),
      });
    } catch (error) {
      console.error('ScrapingDog API request failed.', {
        errorType: error instanceof Error ? error.name : 'UnknownError',
      });
      const timedOut =
        error instanceof Error &&
        (error.name === 'TimeoutError' || /timed out/i.test(error.message));
      return res.status(timedOut ? 504 : 502).json({
        error: timedOut
          ? 'ScrapingDog took too long to respond.'
          : 'ScrapingDog could not be reached.',
      });
    }

    if (!upstream.ok) {
      const message = upstream.status === 401 || upstream.status === 403
        ? 'ScrapingDog rejected the configured API key.'
        : upstream.status === 429
          ? 'ScrapingDog rate limit reached. Try again later.'
          : `ScrapingDog returned an error (${upstream.status}).`;
      return res.status(upstream.status === 429 ? 429 : 502).json({ error: message });
    }

    const contentType = upstream.headers.get('content-type') || 'text/html';
    const body = await readBoundedBody(upstream);
    const html = extractHtml(body.toString('utf8'), contentType);
    if (!html.trim()) throw new RequestError('ScrapingDog returned an empty HTML document.', 502);

    return res.json({ url: target.href, html });
  } catch (error) {
    if (error instanceof RequestError) {
      return res.status(error.status).json({ error: error.message });
    }
    console.error('Could not process ScrapingDog response.', {
      errorType: error instanceof Error ? error.name : 'UnknownError',
    });
    return res.status(502).json({ error: 'The scraped HTML could not be processed.' });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Gobble server running on http://localhost:${PORT}`);
  });

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`Received ${signal}; closing Gobble server.`);
    server.close(error => {
      if (error) {
        console.error('Could not close the Gobble HTTP server cleanly.', error);
        process.exitCode = 1;
      }
    });
  };
  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
}

void startServer();
