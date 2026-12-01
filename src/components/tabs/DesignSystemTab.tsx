import React, { useState } from 'react';
import { Check, Copy, Download, FileCode2 } from 'lucide-react';
import { ExtractedSite } from '../../types';

interface DesignSystemTabProps {
  site: ExtractedSite;
}

function createFilename(name: string): string {
  const safeName = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `${safeName || 'website'}.html`;
}

export const DesignSystemTab: React.FC<DesignSystemTabProps> = ({ site }) => {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const hasHtml = Boolean(site.html);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(site.html);
      setCopyError(null);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch (error) {
      console.error('Could not copy extracted HTML.', error);
      setCopyError('Clipboard access is unavailable in this browser.');
    }
  };

  const handleDownload = () => {
    const blob = new Blob([site.html], { type: 'text/html;charset=utf-8' });
    const downloadUrl = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = downloadUrl;
    anchor.download = createFilename(site.name);
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
  };

  return (
    <div className="space-y-4 pb-6">
      <div>
        <h2 className="text-sm font-semibold text-neutral-100">Scraped HTML</h2>
        <p className="mt-1 text-xs leading-5 text-neutral-400">
          The extracted page source. Scripts are disabled in the preview.
        </p>
      </div>

      <div className="rounded-xl border border-neutral-800 bg-neutral-900/80 overflow-hidden">
        <div className="min-h-12 px-3 py-2 border-b border-neutral-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-neutral-300 font-mono">
            <FileCode2 className="w-4 h-4 text-emerald-400" />
            <span>{createFilename(site.name)}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownload}
              disabled={!hasHtml}
              className="h-8 px-2.5 rounded-lg border border-neutral-700 bg-neutral-950 hover:bg-neutral-800 disabled:opacity-40 text-xs text-neutral-200 flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Download
            </button>
            <button
              type="button"
              onClick={() => void handleCopy()}
              disabled={!hasHtml}
              className="h-8 px-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-xs text-white font-medium flex items-center gap-1.5"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy HTML'}
            </button>
          </div>
        </div>

        {copyError && (
          <p role="alert" className="px-3 pt-3 text-xs text-rose-300">
            {copyError}
          </p>
        )}
        <pre className="max-h-[calc(100vh-250px)] min-h-64 overflow-auto p-4 text-[11px] leading-5 text-neutral-300 font-mono whitespace-pre-wrap break-words">
          {site.html || '<!-- Extract a website to view its HTML source. -->'}
        </pre>
      </div>
    </div>
  );
};
