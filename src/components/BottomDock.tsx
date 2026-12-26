import React from 'react';
import {
  ChevronDown,
  Clock,
  FolderOpen,
  GitBranch,
  Terminal,
  Wrench,
} from 'lucide-react';
import type { BottomTab } from '../core/types';
import { useEditor } from '../store/editorStore';
import { AnimationPanel } from './AnimationPanel';
import { AssetsPanel } from './AssetsPanel';
import { ConsolePanel } from './ConsolePanel';
import { OutputPanel } from './OutputPanel';
import { VisualScriptingPanel } from './VisualScriptingPanel';

const TABS: Array<{ id: BottomTab; label: string; icon: React.ReactNode }> = [
  { id: 'assets', label: 'Assets', icon: <FolderOpen className="w-3.5 h-3.5" /> },
  { id: 'console', label: 'Console', icon: <Terminal className="w-3.5 h-3.5" /> },
  { id: 'output', label: 'Output', icon: <Wrench className="w-3.5 h-3.5" /> },
  { id: 'animation', label: 'Animation', icon: <Clock className="w-3.5 h-3.5" /> },
  { id: 'visual-scripting', label: 'Visual Scripting', icon: <GitBranch className="w-3.5 h-3.5" /> },
];

export const BottomDock: React.FC = () => {
  const editor = useEditor();

  const errorCount = editor.consoleEntries.filter((e) => e.level === 'error').length;

  return (
    <section className="h-full bg-[#141419] flex flex-col min-h-0 select-none">
      {/* Tab Bar */}
      <div className="h-8 px-2 bg-[#1a1a22] border-b border-[#2a2a38] flex items-center justify-between gap-2 shrink-0 overflow-x-auto">
        <div className="flex items-center gap-0.5 h-full">
          {TABS.map((t) => {
            const active = editor.bottomTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => editor.setBottomTab(t.id)}
                className={`h-full px-2.5 text-xs font-medium flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-violet-500 text-white bg-[#14141c]'
                    : 'border-transparent text-[#9898ab] hover:text-white'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
                {t.id === 'console' && errorCount > 0 && (
                  <span className="text-[10px] font-mono tabular-nums text-rose-400">
                    ({errorCount})
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => editor.setBottomOpen(false)}
          title="Contraer panel inferior"
          className="p-1 text-[#82829a] hover:text-white rounded shrink-0"
        >
          <ChevronDown className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Active Tab Content */}
      <div className="flex-1 min-h-0">
        {editor.bottomTab === 'assets' && <AssetsPanel />}
        {editor.bottomTab === 'console' && <ConsolePanel />}
        {editor.bottomTab === 'output' && <OutputPanel />}
        {editor.bottomTab === 'animation' && <AnimationPanel />}
        {editor.bottomTab === 'visual-scripting' && <VisualScriptingPanel />}
      </div>
    </section>
  );
};
