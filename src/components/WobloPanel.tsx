import React from 'react';
import { FileCode2, Workflow } from 'lucide-react';
import { ExtractedSite } from '../types';
import { DesignSystemTab } from './tabs/DesignSystemTab';
import { SystemDesignTab } from './tabs/SystemDesignTab';

interface WobloPanelProps {
  site: ExtractedSite;
}

export const WobloPanel: React.FC<WobloPanelProps> = ({ site }) => {
  const [activeTab, setActiveTab] = React.useState<'html' | 'system-design'>('html');

  return (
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

      <div className="flex h-11 shrink-0 border-b border-neutral-800/90" role="tablist" aria-label="Workspace views">
        <button
          type="button"
          id="html-tab"
          role="tab"
          aria-selected={activeTab === 'html'}
          aria-controls="workspace-tab-panel"
          onClick={() => setActiveTab('html')}
          className={`workspace-tab-button flex-1 flex items-center justify-center gap-2 border-b-2 text-xs font-semibold transition-colors ${
            activeTab === 'html'
              ? 'border-emerald-400 text-emerald-300'
              : 'border-transparent text-neutral-400 hover:text-neutral-200'
          }`}
        >
          <FileCode2 className="w-3.5 h-3.5" />
          HTML
        </button>
        <button
          type="button"
          id="system-design-tab"
          role="tab"
          aria-selected={activeTab === 'system-design'}
          aria-controls="workspace-tab-panel"
          onClick={() => setActiveTab('system-design')}
          className={`flex-1 flex items-center justify-center gap-2 border-b-2 text-xs font-semibold transition-colors ${
            activeTab === 'system-design'
              ? 'border-[var(--workspace-coral)] text-neutral-100'
              : 'border-transparent text-neutral-400 hover:text-neutral-200'
          }`}
        >
          <Workflow className="w-3.5 h-3.5" />
          System design
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto">
        <div
          id="workspace-tab-panel"
          role="tabpanel"
          aria-labelledby="html-tab"
          hidden={activeTab !== 'html'}
          className="p-4"
        >
          <DesignSystemTab site={site} />
        </div>
        <div
          role="tabpanel"
          aria-labelledby="system-design-tab"
          hidden={activeTab !== 'system-design'}
          className="p-4"
        >
          <SystemDesignTab site={site} />
        </div>
      </div>

      <div className="h-7 px-3 border-t border-neutral-800 bg-neutral-950 flex items-center justify-between text-[10px] text-neutral-500 font-mono">
        <span>{activeTab === 'html' ? 'HTML source' : 'Architecture prompt'}</span>
        <span>{site.html.length.toLocaleString()} characters</span>
      </div>
    </aside>
  );
};
