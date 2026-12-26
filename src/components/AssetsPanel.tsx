import React, { useMemo, useRef, useState } from 'react';
import {
  Folder,
  FolderPlus,
  ImagePlus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { collectProjectUsedAssetIds } from '../core/sceneUtils';
import { useEditor } from '../store/editorStore';

export const AssetsPanel: React.FC = () => {
  const editor = useEditor();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [onlyUnused, setOnlyUnused] = useState(false);
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [folderName, setFolderName] = useState('');
  const [dragOver, setDragOver] = useState(false);

  const usedIds = useMemo(() => collectProjectUsedAssetIds(editor.project), [editor.project]);

  const visibleAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return editor.project.assets.filter((a) => {
      if (activeFolderId !== null && a.folderId !== activeFolderId) return false;
      if (onlyUnused && usedIds.has(a.id)) return false;
      if (q && !a.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [editor.project.assets, activeFolderId, onlyUnused, usedIds, search]);

  const unusedCount = useMemo(
    () => editor.project.assets.filter((a) => !usedIds.has(a.id)).length,
    [editor.project.assets, usedIds]
  );

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      await editor.importAssets(e.target.files, activeFolderId);
    }
    e.target.value = '';
  };

  return (
    <div
      className={`h-full flex min-h-0 bg-[#121218] ${dragOver ? 'ring-1 ring-inset ring-violet-400 bg-violet-500/5' : ''}`}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault();
          setDragOver(true);
        }
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={async (e) => {
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          e.preventDefault();
          setDragOver(false);
          await editor.importAssets(e.dataTransfer.files, activeFolderId);
        }
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/*"
        className="hidden"
        onChange={handleImport}
      />

      {/* Folders tree */}
      <div className="w-44 border-r border-[#242432] bg-[#14141b] flex flex-col shrink-0">
        <div className="h-8 px-2.5 border-b border-[#242432] flex items-center justify-between">
          <span className="text-[11px] font-semibold text-[#cfcfdf]">Carpetas</span>
          <button
            type="button"
            onClick={() => setShowNewFolder((v) => !v)}
            title="Crear carpeta"
            className="p-1 text-[#9898ab] hover:text-white rounded hover:bg-[#242433]"
          >
            <FolderPlus className="w-3.5 h-3.5" />
          </button>
        </div>

        {showNewFolder && (
          <div className="p-1.5 border-b border-[#242432] flex gap-1 bg-[#181822]">
            <input
              type="text"
              autoFocus
              value={folderName}
              onChange={(e) => setFolderName(e.target.value)}
              placeholder="Carpeta"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && folderName.trim()) {
                  editor.createAssetFolder(folderName, null);
                  setFolderName('');
                  setShowNewFolder(false);
                }
                if (e.key === 'Escape') setShowNewFolder(false);
              }}
              className="flex-1 min-w-0 h-6 px-1.5 bg-[#0f0f14] border border-[#2d2d3d] rounded text-[11px] text-white outline-none"
            />
            <button
              type="button"
              onClick={() => {
                if (folderName.trim()) {
                  editor.createAssetFolder(folderName, null);
                  setFolderName('');
                  setShowNewFolder(false);
                }
              }}
              className="px-2 h-6 bg-violet-600 text-white rounded text-[11px]"
            >
              OK
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto py-1">
          <button
            type="button"
            onClick={() => setActiveFolderId(null)}
            className={`w-full h-7 px-2.5 flex items-center gap-2 text-xs transition-colors ${
              activeFolderId === null ? 'bg-violet-600/20 text-white' : 'text-[#a6a6bd] hover:bg-[#1e1e29]'
            }`}
          >
            <Folder className="w-3.5 h-3.5 text-violet-400 shrink-0" />
            <span className="truncate flex-1 text-left">Todos ({editor.project.assets.length})</span>
          </button>

          {editor.project.assetFolders.map((f) => {
            const count = editor.project.assets.filter((a) => a.folderId === f.id).length;
            return (
              <div
                key={f.id}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  const assetId = e.dataTransfer.getData('application/x-nova-asset');
                  if (assetId) editor.moveAssetToFolder(assetId, f.id);
                }}
                onClick={() => setActiveFolderId(f.id)}
                className={`group h-7 px-2.5 flex items-center gap-2 cursor-pointer text-xs transition-colors ${
                  activeFolderId === f.id ? 'bg-violet-600/20 text-white' : 'text-[#a6a6bd] hover:bg-[#1e1e29]'
                }`}
              >
                <Folder className="w-3.5 h-3.5 text-[#8a8aa3] shrink-0" />
                <span className="truncate flex-1">{f.name}</span>
                <span className="text-[10px] font-mono text-[#707087] tabular-nums">{count}</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (activeFolderId === f.id) setActiveFolderId(null);
                    editor.deleteAssetFolder(f.id);
                  }}
                  title="Eliminar carpeta"
                  className="opacity-0 group-hover:opacity-100 text-[#72728a] hover:text-rose-400"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Asset Grid */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Toolbar */}
        <div className="h-8 px-2.5 border-b border-[#242432] bg-[#16161e] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <div className="relative max-w-[220px] flex-1">
              <Search className="w-3.5 h-3.5 text-[#6e6e85] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar recursos..."
                className="w-full h-6 pl-7 pr-2 bg-[#0f0f14] border border-[#2a2a38] rounded text-[11px] text-[#e6e6f0] outline-none focus:border-violet-500"
              />
            </div>

            <button
              type="button"
              onClick={() => setOnlyUnused((v) => !v)}
              className={`h-6 px-2 rounded text-[11px] transition-colors whitespace-nowrap shrink-0 ${
                onlyUnused
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : 'text-[#9898ab] hover:text-white hover:bg-[#232332] border border-transparent'
              }`}
            >
              No usados ({unusedCount})
            </button>
          </div>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="h-6 px-2.5 bg-violet-600 hover:bg-violet-500 text-white rounded text-[11px] font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <Upload className="w-3 h-3" />
            Importar imágenes
          </button>
        </div>

        {/* Grid or Empty State */}
        <div className="flex-1 overflow-y-auto p-3">
          {editor.project.assets.length === 0 ? (
            <div className="h-full min-h-[120px] border border-dashed border-[#323244] rounded-md flex flex-col items-center justify-center gap-2 px-4 text-center">
              <ImagePlus className="w-6 h-6 text-violet-400/80" />
              <p className="text-xs text-[#c7c7d9]">
                Todavía no hay imágenes importadas en este proyecto.
              </p>
              <p className="text-[11px] text-[#7a7a92]">
                Arrastra archivos PNG/JPG/WebP/SVG aquí o usa el botón Importar. Después arrástralos al viewport para crear sprites.
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-1 px-3 py-1 bg-[#232333] hover:bg-violet-600 text-xs text-white rounded transition-colors"
              >
                Seleccionar imágenes
              </button>
            </div>
          ) : visibleAssets.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#7c7c94]">
              No hay recursos que coincidan con el filtro actual.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2.5">
              {visibleAssets.map((asset) => {
                const isUsed = usedIds.has(asset.id);
                return (
                  <div
                    key={asset.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('application/x-nova-asset', asset.id);
                      e.dataTransfer.effectAllowed = 'copy';
                    }}
                    title={`${asset.name} (${asset.width}×${asset.height}px) — Arrastra al viewport`}
                    className="group bg-[#181822] border border-[#2a2a38] hover:border-violet-500/60 rounded overflow-hidden flex flex-col cursor-grab active:cursor-grabbing transition-colors"
                  >
                    <div className="h-16 bg-[#0e0e13] flex items-center justify-center p-1.5 relative overflow-hidden">
                      <img
                        src={asset.dataUrl}
                        alt={asset.name}
                        referrerPolicy="no-referrer"
                        className="max-h-full max-w-full object-contain pointer-events-none"
                      />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          editor.deleteAsset(asset.id);
                        }}
                        title="Eliminar referencia"
                        className="opacity-0 group-hover:opacity-100 absolute top-1 right-1 p-1 rounded bg-[#14141c]/90 text-[#9c9cb4] hover:text-rose-400 transition-opacity"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="px-2 py-1.5 space-y-0.5">
                      <div className="text-[11px] text-[#e2e2ee] truncate">{asset.name}</div>
                      <div className="text-[10px] font-mono tabular-nums text-[#7c7c94] flex items-center justify-between gap-1">
                        <span>
                          {asset.width}×{asset.height}
                        </span>
                        <span className={isUsed ? 'text-emerald-400' : 'text-amber-400'}>
                          {isUsed ? 'en uso' : 'libre'}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
