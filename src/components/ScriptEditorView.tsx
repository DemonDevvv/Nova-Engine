import React, { useMemo, useRef, useState } from 'react';
import { AlertCircle, AlertTriangle, FileCode2, Link2, Plus, Trash2 } from 'lucide-react';
import {
  LUAU_AUTOCOMPLETE_ITEMS,
  luauStaticAdapter,
  tokenizeLuauLine,
} from '../core/luauHelper';
import { useEditor } from '../store/editorStore';

export const ScriptEditorView: React.FC = () => {
  const editor = useEditor();
  const [newName, setNewName] = useState('');
  const [newLang, setNewLang] = useState<'luau' | 'lua'>('luau');
  const [showCreate, setShowCreate] = useState(false);
  const [suggestQuery, setSuggestQuery] = useState<string | null>(null);
  const [cursorIndex, setCursorIndex] = useState(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const highlightRef = useRef<HTMLPreElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);

  const activeScript =
    editor.project.scripts.find((s) => s.id === editor.activeScriptId) ??
    editor.project.scripts[0] ??
    null;

  const diagnostics = useMemo(() => {
    if (!activeScript) return [];
    return luauStaticAdapter.validateSyntax(activeScript.content, activeScript.language);
  }, [activeScript]);

  const errorLines = useMemo(() => {
    const set = new Set<number>();
    diagnostics.forEach((d) => {
      if (d.severity === 'error') set.add(d.line);
    });
    return set;
  }, [diagnostics]);

  const suggestions = useMemo(() => {
    if (!suggestQuery) return [];
    const q = suggestQuery.toLowerCase();
    return LUAU_AUTOCOMPLETE_ITEMS.filter((item) => item.label.toLowerCase().includes(q)).slice(0, 6);
  }, [suggestQuery]);

  const handleSyncScroll = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    if (highlightRef.current) {
      highlightRef.current.scrollTop = ta.scrollTop;
      highlightRef.current.scrollLeft = ta.scrollLeft;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = ta.scrollTop;
    }
  };

  const updateAutocomplete = (value: string, pos: number) => {
    setCursorIndex(pos);
    const before = value.slice(0, pos);
    const match = before.match(/[A-Za-z_][A-Za-z0-9_.]*$/);
    if (match && match[0].length >= 2) {
      setSuggestQuery(match[0]);
    } else {
      setSuggestQuery(null);
    }
  };

  const applySuggestion = (label: string) => {
    if (!activeScript || !suggestQuery) return;
    const before = activeScript.content.slice(0, cursorIndex);
    const after = activeScript.content.slice(cursorIndex);
    const nextBefore = before.slice(0, before.length - suggestQuery.length) + label;
    const nextContent = nextBefore + after;
    editor.updateScriptContent(activeScript.id, nextContent);
    setSuggestQuery(null);
    window.requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(nextBefore.length, nextBefore.length);
      }
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      if (suggestions.length > 0 && suggestQuery) {
        applySuggestion(suggestions[0].label);
        return;
      }
      if (!activeScript) return;
      const ta = e.currentTarget;
      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      const next =
        activeScript.content.slice(0, start) + '    ' + activeScript.content.slice(end);
      editor.updateScriptContent(activeScript.id, next);
      window.requestAnimationFrame(() => {
        ta.setSelectionRange(start + 4, start + 4);
      });
    } else if (e.key === 'Escape') {
      setSuggestQuery(null);
    }
  };

  const lines = activeScript ? activeScript.content.split('\n') : [];

  return (
    <div className="h-full flex bg-[#111117] min-h-0">
      {/* Script Files Sidebar */}
      <div className="w-48 border-r border-[#272736] bg-[#14141b] flex flex-col shrink-0">
        <div className="h-8 px-2.5 border-b border-[#242432] flex items-center justify-between">
          <span className="text-[11px] font-semibold text-[#cfcfdf]">Scripts</span>
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            title="Nuevo script .luau / .lua"
            className="p-1 rounded hover:bg-violet-600/30 text-violet-300"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        {showCreate && (
          <div className="p-2 border-b border-[#242432] space-y-1.5 bg-[#191922]">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="NombreScript"
              className="w-full h-6 px-1.5 bg-[#0f0f14] border border-[#2d2d3d] rounded text-[11px] text-white outline-none focus:border-violet-500"
            />
            <div className="flex items-center gap-1">
              <select
                value={newLang}
                onChange={(e) => setNewLang(e.target.value as 'luau' | 'lua')}
                className="h-6 px-1 bg-[#0f0f14] border border-[#2d2d3d] rounded text-[11px] text-[#d6d6e6] outline-none"
              >
                <option value="luau">.luau</option>
                <option value="lua">.lua</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  editor.createScript(newName || 'NuevoScript', newLang);
                  setNewName('');
                  setShowCreate(false);
                }}
                className="flex-1 h-6 bg-violet-600 hover:bg-violet-500 text-white rounded text-[11px] font-medium"
              >
                Crear
              </button>
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto py-1">
          {editor.project.scripts.map((s) => {
            const active = activeScript?.id === s.id;
            return (
              <div
                key={s.id}
                onClick={() => editor.setActiveScriptId(s.id)}
                className={`group h-7 px-2.5 flex items-center gap-1.5 cursor-pointer text-xs transition-colors ${
                  active ? 'bg-violet-600/20 text-white' : 'text-[#a6a6bd] hover:bg-[#1e1e29]'
                }`}
              >
                <FileCode2
                  className={`w-3.5 h-3.5 shrink-0 ${s.language === 'luau' ? 'text-violet-400' : 'text-sky-400'}`}
                />
                <span className="flex-1 truncate font-mono text-[11px]">{s.name}</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    editor.deleteScript(s.id);
                  }}
                  title="Eliminar script"
                  className="opacity-0 group-hover:opacity-100 p-0.5 text-[#7a7a92] hover:text-rose-400"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            );
          })}
          {editor.project.scripts.length === 0 && (
            <div className="px-3 py-6 text-[11px] text-[#707088] text-center">
              Sin scripts. Crea un archivo .luau o .lua.
            </div>
          )}
        </div>
      </div>

      {/* Editor Surface */}
      {activeScript ? (
        <div className="flex-1 flex flex-col min-w-0">
          {/* Script header */}
          <div className="h-8 px-3 border-b border-[#242432] bg-[#16161e] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs font-mono text-white truncate">{activeScript.name}</span>
              <span className="text-[11px] text-[#7e7e98] whitespace-nowrap">
                · {activeScript.language === 'luau' ? 'Luau' : 'Lua 5.4'} (edición y análisis léxico; sin ejecución nativa en navegador)
              </span>
            </div>
            <button
              type="button"
              onClick={() => editor.attachScriptToSelected(activeScript.id)}
              disabled={!editor.primarySelectedNode}
              title="Vincular al objeto seleccionado"
              className="h-6 px-2 bg-[#232333] hover:bg-violet-600 disabled:opacity-40 text-[11px] text-[#dddceb] hover:text-white rounded flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
            >
              <Link2 className="w-3 h-3" />
              Vincular
            </button>
          </div>

          {/* Code area with line numbers and syntax highlight overlay */}
          <div className="flex-1 min-h-0 flex relative overflow-hidden">
            {/* Gutter */}
            <div
              ref={gutterRef}
              className="w-11 py-3 pr-2 bg-[#13131a] border-r border-[#242432] text-right font-mono text-[12px] leading-[20px] text-[#616178] overflow-hidden select-none shrink-0 tabular-nums"
            >
              {lines.map((_, idx) => (
                <div
                  key={idx}
                  className={errorLines.has(idx + 1) ? 'text-rose-400 font-semibold' : ''}
                >
                  {idx + 1}
                </div>
              ))}
            </div>

            {/* Overlay editor */}
            <div className="flex-1 relative min-w-0 overflow-hidden bg-[#101016]">
              <pre
                ref={highlightRef}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 m-0 p-3 font-mono text-[12px] leading-[20px] whitespace-pre overflow-hidden text-[#e6e6f0]"
              >
                {lines.map((line, i) => (
                  <div key={i} className="min-h-[20px]">
                    {tokenizeLuauLine(line).map((tok, ti) => {
                      const cls =
                        tok.type === 'keyword'
                          ? 'text-violet-400 font-medium'
                          : tok.type === 'global'
                            ? 'text-sky-300'
                            : tok.type === 'string'
                              ? 'text-emerald-300'
                              : tok.type === 'number'
                                ? 'text-amber-300'
                                : tok.type === 'comment'
                                  ? 'text-[#6c6c84] italic'
                                  : tok.type === 'func'
                                    ? 'text-fuchsia-300'
                                    : 'text-[#e6e6f0]';
                      return (
                        <span key={ti} className={cls}>
                          {tok.text}
                        </span>
                      );
                    })}
                    {line.length === 0 ? ' ' : ''}
                  </div>
                ))}
              </pre>

              <textarea
                ref={textareaRef}
                value={activeScript.content}
                spellCheck={false}
                onScroll={handleSyncScroll}
                onKeyDown={handleKeyDown}
                onChange={(e) => {
                  editor.updateScriptContent(activeScript.id, e.target.value);
                  updateAutocomplete(e.target.value, e.target.selectionStart);
                }}
                onClick={(e) => updateAutocomplete(e.currentTarget.value, e.currentTarget.selectionStart)}
                className="absolute inset-0 w-full h-full m-0 p-3 bg-transparent text-transparent caret-violet-400 font-mono text-[12px] leading-[20px] whitespace-pre resize-none outline-none overflow-auto"
              />

              {/* Autocomplete popup */}
              {suggestions.length > 0 && (
                <div className="absolute bottom-3 left-3 w-72 bg-[#1c1c26] border border-[#36364c] rounded-md shadow-2xl py-1 z-30">
                  <div className="px-2.5 py-1 text-[10px] text-[#808098] border-b border-[#2a2a3c]">
                    Sugerencias (Tab para insertar)
                  </div>
                  {suggestions.map((s) => (
                    <button
                      key={s.label}
                      type="button"
                      onClick={() => applySuggestion(s.label)}
                      className="w-full px-2.5 py-1 text-left hover:bg-violet-600/25 flex items-center justify-between gap-2 text-[11px]"
                    >
                      <span className="font-mono text-violet-200">{s.label}</span>
                      <span className="text-[#7c7c94] truncate">{s.detail}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Diagnostics Strip */}
          <div className="max-h-24 overflow-y-auto border-t border-[#242432] bg-[#14141b] px-3 py-1.5 shrink-0">
            {diagnostics.length === 0 ? (
              <div className="text-[11px] text-emerald-400">
                Análisis estático: sin errores de sintaxis básica.
              </div>
            ) : (
              <div className="space-y-1">
                {diagnostics.map((d, i) => (
                  <div key={i} className="flex items-center gap-1.5 text-[11px]">
                    {d.severity === 'error' ? (
                      <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    )}
                    <span className="font-mono text-[#8e8ea6] tabular-nums">L{d.line}</span>
                    <span className={d.severity === 'error' ? 'text-rose-300' : 'text-amber-300'}>
                      {d.message}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center text-xs text-[#7c7c94]">
          Crea o selecciona un script para comenzar a editar.
        </div>
      )}
    </div>
  );
};
