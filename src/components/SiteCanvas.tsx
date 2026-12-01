import React, { useMemo } from 'react';
import { ExtractedSite } from '../types';

interface SiteCanvasProps {
  site: ExtractedSite;
}

function createPreviewDocument(html: string, url: string): string {
  if (!html) return '';

  const preview = new DOMParser().parseFromString(html, 'text/html');
  preview
    .querySelectorAll('base, script, iframe, object, embed')
    .forEach(element => element.remove());
  preview.querySelectorAll('meta[http-equiv]').forEach(element => {
    const directive = element.getAttribute('http-equiv')?.toLowerCase();
    if (
      directive === 'refresh' ||
      directive === 'content-security-policy' ||
      directive === 'content-security-policy-report-only'
    ) {
      element.remove();
    }
  });

  for (const element of preview.querySelectorAll('*')) {
    for (const attribute of [...element.attributes]) {
      if (
        /^on/i.test(attribute.name) ||
        (['href', 'src', 'action', 'formaction', 'xlink:href'].includes(
          attribute.name.toLowerCase()
        ) &&
          /^\s*javascript:/i.test(attribute.value))
      ) {
        element.removeAttribute(attribute.name);
      }
    }
  }

  const policy = preview.createElement('meta');
  policy.httpEquiv = 'Content-Security-Policy';
  policy.content = [
    "default-src 'none'",
    'img-src data: blob: http: https:',
    "style-src 'unsafe-inline' http: https:",
    'font-src data: http: https:',
    'media-src data: blob: http: https:',
    "connect-src 'none'",
    "script-src 'none'",
    "frame-src 'none'",
    "object-src 'none'",
    "form-action 'none'",
    'base-uri http: https:',
  ].join('; ');
  preview.head.prepend(policy);

  const base = preview.createElement('base');
  base.href = url;
  preview.head.prepend(base);
  return `<!doctype html>\n${preview.documentElement.outerHTML}`;
}

export const SiteCanvas: React.FC<SiteCanvasProps> = ({ site }) => {
  const previewHtml = useMemo(
    () => createPreviewDocument(site.html, site.url),
    [site.html, site.url]
  );

  return (
    <section className="site-canvas relative flex-1 min-w-0 h-full overflow-hidden p-4 sm:p-8">
      {previewHtml ? (
        <iframe
          key={site.id}
          title={`HTML preview of ${site.name}`}
          srcDoc={previewHtml}
          sandbox=""
          referrerPolicy="no-referrer"
          className="block h-full w-full border border-neutral-300/20 rounded-lg bg-white shadow-2xl"
        />
      ) : (
        <div className="h-full w-full rounded-lg border border-dashed border-neutral-700 bg-neutral-900/50 flex items-center justify-center p-8 text-center">
          <div className="max-w-md space-y-3">
            <h1 className="text-lg font-semibold text-neutral-100">
              {site.url ? 'Waiting for HTML' : 'A simple HTML preview'}
            </h1>
            <p className="text-sm leading-6 text-neutral-400">
              {site.url
                ? 'The extracted document will appear here when the request completes.'
                : 'Enter a public website URL. Gobble will fetch its HTML and render a static preview here.'}
            </p>
          </div>
        </div>
      )}
    </section>
  );
};
