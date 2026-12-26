import React, { useMemo, useState } from 'react';
import { AlertCircle, AlertTriangle, Info, Search, Trash2 } from 'lucide-react';
import { useEditor } from '../store/editorStore';

export const ConsolePanel: React.FC = () => {
  const editor = useEditor();
  const [filter, setFilter] = useState<'all' | 'info' | 'warn' | 'error'>('all');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return editor.consoleEntries.filter((e) => {
      if (filter !== 'all' && e.level !== filter) return false;
      if (q && !e.message.toLowerCase().includes(q) && !e.source.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [editor.consoleEntries, filter, search]);

  return (
    <div className="h-full flex flex-col bg-[#111116] min-h-0">
      <div className="h-8 px-2.5 border-b border-[#242432] bg-[#16161e] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1">
          {(['all', 'info', 'warn', 'error'] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setFilter(lvl)}
              className={`px-2 py-0.5 text-[11px] rounded transition-colors ${
                filter === lvl
                  ? 'bg-violet-600/30 text-white'
                  : 'text-[#8e8ea6] hover:text-white hover:bg-[#222230]'
              }`}
            >
              {lvl === 'all' ? 'Todos' : lvl === 'info' ? 'Info' : lvl === 'warn' ? 'Avisos' : 'Errores'}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <div className="relative">
            <Search className="w-3 h-3 text-[#6f6f86] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrar..."
              className="h-6 pl-6 pr-2 w-36 bg-[#0f0f14] border border-[#2a2a38] rounded text-[11px] text-[#e6e6f0] outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => editor.clearConsole()}
            title="Limpiar consola"
            className="p-1 text-[#8c8ca4] hover:text-white rounded hover:bg-[#242433]"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-[#1e1e28] font-mono text-[11px]">
        {filtered.length === 0 ? (
          <div className="px-3 py-6 text-center text-[#6e6e84] font-sans text-xs">
            Sin mensajes para mostrar.
          </div>
        ) : (
          filtered.map((entry) => (
            <div key={entry.id} className="px-3 py-1.5 flex items-start gap-2 hover:bg-[#181822]">
              {entry.level === 'error' ? (
                <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
              ) : entry.level === 'warn' ? (
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
              ) : (
                <Info className="w-3.5 h-3.5 text-violet-400 shrink-0 mt-0.5" />
              )}
              <span className="text-[#696980] tabular-nums shrink-0">{entry.timestamp}</span>
              <span className="text-[#a592dc] shrink-0">[{entry.source}]</span>
              <span
                className={
                  entry.level === 'error'
                    ? 'text-rose-200'
                    : entry.level === 'warn'
                      ? 'text-amber-200'
                      : 'text-[#dcdce8]'
                }
              >
                {entry.message}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
