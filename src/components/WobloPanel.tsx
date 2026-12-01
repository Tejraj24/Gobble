import React from 'react';
import { Code2, Sparkles } from 'lucide-react';
import { ExtractedSite } from '../types';
import { DesignSystemTab } from './tabs/DesignSystemTab';

interface WobloPanelProps {
  site: ExtractedSite;
}

export const WobloPanel: React.FC<WobloPanelProps> = ({ site }) => (
  <aside className="inspector-panel flex flex-col border-l border-neutral-800 h-full overflow-hidden w-[min(42vw,520px)] min-w-[340px]">
    <div className="h-14 px-4 border-b border-neutral-800 flex items-center gap-2 min-w-0">
      <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
      <span className="text-sm font-bold text-white truncate">{site.name}</span>
      {site.url && (
        <span className="text-[10px] text-neutral-400 font-mono truncate">
          {new URL(site.url).hostname}
        </span>
      )}
    </div>

    <div className="h-10 px-4 border-b border-neutral-800/90 flex items-center gap-2 text-xs font-medium text-emerald-300">
      <Code2 className="w-3.5 h-3.5" />
      <span>Design System HTML</span>
      <Sparkles className="w-3 h-3 ml-auto text-neutral-500" />
    </div>

    <div className="flex-1 p-4 overflow-y-auto">
      <DesignSystemTab site={site} />
    </div>

    <div className="h-7 px-3 border-t border-neutral-800 bg-neutral-950 flex items-center justify-between text-[10px] text-neutral-500 font-mono">
      <span>HTML source</span>
      <span>{site.html.length.toLocaleString()} characters</span>
    </div>
  </aside>
);
