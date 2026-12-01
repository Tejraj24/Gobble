import React, { useState } from 'react';
import { ExtractedSite } from './types';
import { apiUrl } from './config';
import { HeaderBar } from './components/HeaderBar';
import { SiteCanvas } from './components/SiteCanvas';
import { WobloPanel } from './components/WobloPanel';

interface ScrapeResponse {
  url: string;
  html: string;
}

const EMPTY_SITE: ExtractedSite = {
  id: 'empty-workspace',
  url: '',
  name: 'New workspace',
  html: '',
  extractedAt: '',
};

function isScrapeResponse(value: unknown): value is ScrapeResponse {
  if (!value || typeof value !== 'object') return false;
  const result = value as Record<string, unknown>;
  return typeof result.url === 'string' && typeof result.html === 'string';
}

export default function App() {
  const [currentSite, setCurrentSite] = useState<ExtractedSite>(EMPTY_SITE);
  const [isLoading, setIsLoading] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);

  const showToast = (message: string) => {
    setNotification(message);
    window.setTimeout(() => setNotification(null), 3500);
  };

  const handleExtractUrl = async (input: string) => {
    const trimmed = input.trim();
    const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    let target: URL;
    try {
      target = new URL(normalized);
    } catch {
      showToast('Enter a valid website URL.');
      return;
    }
    if (
      !['http:', 'https:'].includes(target.protocol) ||
      target.username ||
      target.password
    ) {
      showToast('Enter a public HTTP or HTTPS URL without sign-in credentials.');
      return;
    }

    setCurrentSite({
      id: `pending-${Date.now()}`,
      url: target.href,
      name: target.hostname,
      html: '',
      extractedAt: '',
    });
    setIsLoading(true);
    try {
      const response = await fetch(apiUrl('/api/extract'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: target.href }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        const message =
          payload &&
          typeof payload === 'object' &&
          'error' in payload &&
          typeof payload.error === 'string'
            ? payload.error
            : `Scraping request failed (${response.status}).`;
        throw new Error(message);
      }
      if (!isScrapeResponse(payload)) {
        throw new Error('ScrapingDog returned an unexpected response. Please try again.');
      }

      const parsed = new DOMParser().parseFromString(payload.html, 'text/html');
      setCurrentSite({
        id: `scraped-${Date.now()}`,
        url: payload.url,
        name: parsed.title.trim() || new URL(payload.url).hostname,
        html: payload.html,
        extractedAt: new Date().toISOString(),
      });
      showToast('Website HTML extracted successfully.');
    } catch (error) {
      console.error('Website extraction failed.', error);
      showToast(error instanceof Error ? error.message : 'Website extraction failed.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="app-shell flex flex-col h-screen w-screen overflow-hidden text-neutral-100 font-sans">
      <HeaderBar
        url={currentSite.url}
        onExtractUrl={handleExtractUrl}
        isLoading={isLoading}
      />

      <main className="workspace-stage flex-1 flex overflow-hidden relative">
        <SiteCanvas site={currentSite} />
        <WobloPanel site={currentSite} />
      </main>

      {notification && (
        <div className="toast fixed bottom-6 left-1/2 -translate-x-1/2 px-4 py-2 text-neutral-100 rounded-full shadow-2xl text-xs font-semibold flex items-center gap-2 z-50 animate-in fade-in slide-in-from-bottom-3 backdrop-blur-md">
          <span className="w-2 h-2 rounded-full bg-emerald-300 animate-pulse" />
          <span>{notification}</span>
        </div>
      )}
    </div>
  );
}
