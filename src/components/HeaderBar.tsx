import React, { useEffect, useState } from 'react';
import { Globe, Loader2, Sparkles } from 'lucide-react';

interface HeaderBarProps {
  url: string;
  onExtractUrl: (url: string) => Promise<void>;
  isLoading: boolean;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({ url, onExtractUrl, isLoading }) => {
  const [urlInput, setUrlInput] = useState(url);

  useEffect(() => {
    setUrlInput(url);
  }, [url]);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (urlInput.trim()) void onExtractUrl(urlInput);
  };

  return (
    <header className="app-header h-16 px-5 flex items-center gap-5 z-40 select-none">
      <div className="flex items-center gap-2 shrink-0">
        <div className="brand-mark w-9 h-9 rounded-xl p-[1.5px] shadow-sm">
          <img
            src="/icons/Gobble.png"
            alt=""
            className="w-full h-full rounded-[10px] object-cover"
          />
        </div>
        <div className="hidden sm:flex flex-col">
          <span className="font-bold text-sm tracking-tight text-white">Gobble</span>
          <span className="text-[10px] text-slate-300 leading-tight">
            Extract and preview HTML
          </span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="flex-1 max-w-3xl mx-auto">
        <div className="relative flex items-center">
          <Globe className="absolute left-3 w-4 h-4 text-neutral-400 pointer-events-none" />
          <input
            type="text"
            value={urlInput}
            onChange={event => setUrlInput(event.target.value)}
            placeholder="Paste any public website URL"
            aria-label="Website URL"
            className="url-input w-full h-10 pl-9 pr-32 rounded-xl text-xs sm:text-sm focus:outline-none transition-all font-mono"
          />
          <button
            type="submit"
            disabled={isLoading || !urlInput.trim()}
            className="extract-button absolute right-1 h-8 px-3 disabled:opacity-50 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-sm"
          >
            {isLoading ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <Sparkles className="w-3 h-3" />
            )}
            <span>{isLoading ? 'Scraping...' : 'Get HTML'}</span>
          </button>
        </div>
      </form>
    </header>
  );
};
