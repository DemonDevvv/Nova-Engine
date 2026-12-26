import React, { useMemo, useState } from 'react';
import { Copy, Trash2 } from 'lucide-react';
import { formatSceneAsRonPreview } from '../core/webStorage';
import { useEditor } from '../store/editorStore';

export const OutputPanel: React.FC = () => {
  const editor = useEditor();
  const [view, setView] = useState<'log' | 'ron'>('log');

  const ronPreview = useMemo(
    () => formatSceneAsRonPreview(editor.activeScene),
    [editor.activeScene]
  );

  return (
    <div className="h-full flex flex-col bg-[#111116] min-h-0">
      <div className="h-8 px-2.5 border-b border-[#242432] bg-[#16161e] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setView('log')}
            className={`px-2 py-0.5 text-[11px] rounded transition-colors ${
              view === 'log' ? 'bg-violet-600/30 text-white' : 'text-[#8e8ea6] hover:text-white'
            }`}
          >
            Registro de salida
          </button>
          <button
            type="button"
            onClick={() => setView('ron')}
            className={`px-2 py-0.5 text-[11px] rounded transition-colors ${
              view === 'ron' ? 'bg-violet-600/30 text-white' : 'text-[#8e8ea6] hover:text-white'
            }`}
          >
            Vista previa RON (Rust)
          </button>
        </div>

        <div className="flex items-center gap-1">
          {view === 'ron' ? (
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(ronPreview);
                editor.notify('success', 'Vista previa RON copiada');
              }}
              className="px-2 py-0.5 text-[11px] text-[#c2c2d4] hover:text-white hover:bg-[#242433] rounded flex items-center gap-1"
            >
              <Copy className="w-3 h-3" />
              Copiar
            </button>
          ) : (
            <button
              type="button"
              onClick={() => editor.clearOutput()}
              title="Limpiar salida"
              className="p-1 text-[#8c8ca4] hover:text-white rounded hover:bg-[#242433]"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {view === 'log' ? (
        <div className="flex-1 overflow-y-auto px-3 py-2 font-mono text-[11px] space-y-1">
          {editor.outputEntries.length === 0 ? (
            <div className="text-[#6f6f85] font-sans text-xs py-4 text-center">Sin eventos registrados.</div>
          ) : (
            editor.outputEntries.map((o) => (
              <div key={o.id} className="flex gap-2.5 text-[#c8c8dc]">
                <span className="text-[#6c6c84] tabular-nums shrink-0">{o.timestamp}</span>
                <span>{o.message}</span>
              </div>
            ))
          )}
        </div>
      ) : (
        <pre className="flex-1 overflow-auto p-3 font-mono text-[11px] leading-relaxed text-[#c9c3eb] bg-[#0e0e13]">
          {ronPreview}
        </pre>
      )}
    </div>
  );
};
