import React, { useEffect, useState } from 'react';
import { Copy, Plus, Trash2, X } from 'lucide-react';
import { NOVA_ARCHITECTURE_SPECS } from '../core/adapters';
import { useEditor } from '../store/editorStore';

const ModalShell: React.FC<{
  title: string;
  onClose: () => void;
  widthClass?: string;
  children: React.ReactNode;
}> = ({ title, onClose, widthClass = 'max-w-lg', children }) => (
  <div
    className="fixed inset-0 z-[100] bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-4"
    onMouseDown={(e) => {
      if (e.target === e.currentTarget) onClose();
    }}
  >
    <div
      className={`w-full ${widthClass} bg-[#181822] border border-[#323246] rounded-lg shadow-2xl overflow-hidden animate-nova-in flex flex-col max-h-[85vh]`}
    >
      <div className="h-10 px-4 bg-[#1f1f2b] border-b border-[#2e2e40] flex items-center justify-between shrink-0">
        <h2 className="text-sm font-semibold text-white">{title}</h2>
        <button
          type="button"
          onClick={onClose}
          className="p-1 text-[#9292aa] hover:text-white rounded"
          aria-label="Cerrar"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="p-4 overflow-y-auto">{children}</div>
    </div>
  </div>
);

export const Modals: React.FC = () => {
  const editor = useEditor();
  const [projName, setProjName] = useState('');
  const [sceneName, setSceneName] = useState('');
  const [customCompName, setCustomCompName] = useState('DatosGameplay');
  const [settingsForm, setSettingsForm] = useState({
    name: editor.project.name,
    windowWidth: editor.project.settings.windowWidth,
    windowHeight: editor.project.settings.windowHeight,
    gravityY: editor.project.settings.gravityY,
    gridSize: editor.project.settings.gridSize,
    defaultScriptLang: editor.project.settings.defaultScriptLang,
    snapToGrid: editor.project.settings.snapToGrid,
  });

  useEffect(() => {
    if (editor.activeModal === 'settings') {
      setSettingsForm({
        name: editor.project.name,
        windowWidth: editor.project.settings.windowWidth,
        windowHeight: editor.project.settings.windowHeight,
        gravityY: editor.project.settings.gravityY,
        gridSize: editor.project.settings.gridSize,
        defaultScriptLang: editor.project.settings.defaultScriptLang,
        snapToGrid: editor.project.settings.snapToGrid,
      });
    }
  }, [editor.activeModal, editor.project]);

  const close = () => editor.setActiveModal(null);

  if (!editor.activeModal) return null;

  if (editor.activeModal === 'new-project') {
    return (
      <ModalShell title="Nuevo proyecto" onClose={close} widthClass="max-w-md">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            editor.createNewProject(projName || 'NuevoJuego2D');
            setProjName('');
            close();
          }}
          className="space-y-4"
        >
          <p className="text-xs text-[#9c9cb4] leading-relaxed">
            Se creará un nuevo proyecto local con escena principal, cámara, un jugador de ejemplo con script <span className="font-mono text-violet-300">Player.luau</span> y sin archivos de imagen inventados.
          </p>
          <label className="block space-y-1.5">
            <span className="text-xs text-[#cfcfdf]">Nombre del proyecto</span>
            <input
              type="text"
              autoFocus
              value={projName}
              onChange={(e) => setProjName(e.target.value)}
              placeholder="MiJuego2D"
              className="w-full h-8 px-2.5 bg-[#0f0f14] border border-[#2f2f40] focus:border-violet-500 rounded text-xs text-white outline-none"
            />
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={close}
              className="px-3 py-1.5 text-xs text-[#c2c2d6] hover:text-white bg-[#232333] rounded"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-3.5 py-1.5 text-xs font-medium text-white bg-violet-600 hover:bg-violet-500 rounded"
            >
              Crear proyecto
            </button>
          </div>
        </form>
      </ModalShell>
    );
  }

  if (editor.activeModal === 'scenes') {
    return (
      <ModalShell title="Gestor de escenas" onClose={close} widthClass="max-w-lg">
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              editor.createScene(sceneName || `Escena_${editor.project.scenes.length + 1}`);
              setSceneName('');
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={sceneName}
              onChange={(e) => setSceneName(e.target.value)}
              placeholder="Nombre de la nueva escena..."
              className="flex-1 h-8 px-2.5 bg-[#0f0f14] border border-[#2f2f40] focus:border-violet-500 rounded text-xs text-white outline-none"
            />
            <button
              type="submit"
              className="px-3 h-8 bg-violet-600 hover:bg-violet-500 text-white rounded text-xs font-medium flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              Crear
            </button>
          </form>

          <div className="divide-y divide-[#252536] border border-[#2a2a3b] rounded overflow-hidden">
            {editor.project.scenes.map((sc) => {
              const active = sc.id === editor.project.activeSceneId;
              return (
                <div
                  key={sc.id}
                  className={`px-3 py-2 flex items-center justify-between gap-2 ${
                    active ? 'bg-violet-600/15' : 'bg-[#14141c]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-white flex items-center gap-2">
                      <span className="truncate">{sc.name}</span>
                      {active && <span className="text-[10px] text-violet-300">(activa)</span>}
                    </div>
                    <div className="text-[11px] font-mono text-[#7c7c94] tabular-nums">
                      {sc.nodes.length} nodo{sc.nodes.length === 1 ? '' : 's'} · ID {sc.id.slice(-6)}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {!active && (
                      <button
                        type="button"
                        onClick={() => {
                          editor.loadScene(sc.id);
                          close();
                        }}
                        className="px-2.5 py-1 bg-[#242434] hover:bg-violet-600 text-[11px] text-white rounded"
                      >
                        Cargar
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => editor.duplicateScene(sc.id)}
                      title="Duplicar escena"
                      className="p-1.5 text-[#9898b0] hover:text-white rounded hover:bg-[#272738]"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={editor.project.scenes.length <= 1}
                      onClick={() => editor.deleteScene(sc.id)}
                      title="Eliminar escena"
                      className="p-1.5 text-[#9898b0] hover:text-rose-400 disabled:opacity-30 rounded hover:bg-[#272738]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </ModalShell>
    );
  }

  if (editor.activeModal === 'settings') {
    return (
      <ModalShell title="Configuración del proyecto" onClose={close} widthClass="max-w-md">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            editor.updateProjectSettings(
              {
                windowWidth: settingsForm.windowWidth,
                windowHeight: settingsForm.windowHeight,
                gravityY: settingsForm.gravityY,
                gridSize: settingsForm.gridSize,
                defaultScriptLang: settingsForm.defaultScriptLang,
                snapToGrid: settingsForm.snapToGrid,
              },
              settingsForm.name
            );
            close();
          }}
          className="space-y-3"
        >
          <label className="block space-y-1">
            <span className="text-xs text-[#c5c5d8]">Nombre del proyecto</span>
            <input
              type="text"
              value={settingsForm.name}
              onChange={(e) => setSettingsForm((s) => ({ ...s, name: e.target.value }))}
              className="w-full h-8 px-2.5 bg-[#0f0f14] border border-[#2f2f40] rounded text-xs text-white outline-none focus:border-violet-500"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs text-[#c5c5d8]">Resolución X</span>
              <input
                type="number"
                value={settingsForm.windowWidth}
                onChange={(e) => setSettingsForm((s) => ({ ...s, windowWidth: Number(e.target.value) || 1280 }))}
                className="w-full h-8 px-2.5 bg-[#0f0f14] border border-[#2f2f40] rounded text-xs font-mono text-white outline-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-[#c5c5d8]">Resolución Y</span>
              <input
                type="number"
                value={settingsForm.windowHeight}
                onChange={(e) => setSettingsForm((s) => ({ ...s, windowHeight: Number(e.target.value) || 720 }))}
                className="w-full h-8 px-2.5 bg-[#0f0f14] border border-[#2f2f40] rounded text-xs font-mono text-white outline-none"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs text-[#c5c5d8]">Gravedad Y (px/s²)</span>
              <input
                type="number"
                value={settingsForm.gravityY}
                onChange={(e) => setSettingsForm((s) => ({ ...s, gravityY: Number(e.target.value) }))}
                className="w-full h-8 px-2.5 bg-[#0f0f14] border border-[#2f2f40] rounded text-xs font-mono text-white outline-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-[#c5c5d8]">Tamaño de cuadrícula</span>
              <input
                type="number"
                min={8}
                max={256}
                value={settingsForm.gridSize}
                onChange={(e) => setSettingsForm((s) => ({ ...s, gridSize: Math.max(8, Number(e.target.value) || 32) }))}
                className="w-full h-8 px-2.5 bg-[#0f0f14] border border-[#2f2f40] rounded text-xs font-mono text-white outline-none"
              />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-xs text-[#c5c5d8]">Lenguaje de scripting por defecto</span>
            <select
              value={settingsForm.defaultScriptLang}
              onChange={(e) => setSettingsForm((s) => ({ ...s, defaultScriptLang: e.target.value as 'luau' | 'lua' }))}
              className="w-full h-8 px-2 bg-[#0f0f14] border border-[#2f2f40] rounded text-xs text-white outline-none"
            >
              <option value="luau">Luau (predeterminado en Nova nativo)</option>
              <option value="lua">Lua 5.4 (alternativa)</option>
            </select>
          </label>
          <label className="flex items-center gap-2 text-xs text-[#d4d4e4] cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={settingsForm.snapToGrid}
              onChange={(e) => setSettingsForm((s) => ({ ...s, snapToGrid: e.target.checked }))}
              className="accent-violet-500"
            />
            Ajustar movimiento a la cuadrícula (Snap)
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={close} className="px-3 py-1.5 text-xs bg-[#232333] text-[#d0d0e0] rounded">
              Cancelar
            </button>
            <button type="submit" className="px-3.5 py-1.5 text-xs font-medium bg-violet-600 hover:bg-violet-500 text-white rounded">
              Aplicar cambios
            </button>
          </div>
        </form>
      </ModalShell>
    );
  }

  if (editor.activeModal === 'custom-component') {
    return (
      <ModalShell title="Añadir componente personalizado" onClose={close} widthClass="max-w-sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (editor.primarySelectedNode) {
              editor.addComponentToNode(
                editor.primarySelectedNode.id,
                'Custom',
                customCompName.trim() || 'CustomComponent'
              );
            }
            close();
          }}
          className="space-y-4"
        >
          <label className="block space-y-1.5">
            <span className="text-xs text-[#c5c5d8]">Nombre del componente</span>
            <input
              type="text"
              autoFocus
              value={customCompName}
              onChange={(e) => setCustomCompName(e.target.value)}
              className="w-full h-8 px-2.5 bg-[#0f0f14] border border-[#2f2f40] focus:border-violet-500 rounded text-xs text-white outline-none"
            />
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={close} className="px-3 py-1.5 text-xs bg-[#232333] text-[#d0d0e0] rounded">
              Cancelar
            </button>
            <button type="submit" className="px-3.5 py-1.5 text-xs font-medium bg-violet-600 hover:bg-violet-500 text-white rounded">
              Añadir
            </button>
          </div>
        </form>
      </ModalShell>
    );
  }

  if (editor.activeModal === 'shortcuts') {
    const shortcuts = [
      ['Q / W / E / R', 'Seleccionar / Mover / Rotar / Escalar'],
      ['F', 'Restablecer vista de cámara del viewport'],
      ['Ctrl + S', 'Guardar proyecto en localStorage'],
      ['Ctrl + Z / Ctrl + Y', 'Deshacer / Rehacer cambios'],
      ['Ctrl + D', 'Duplicar nodos seleccionados'],
      ['Supr / Backspace', 'Eliminar nodos seleccionados'],
      ['Rueda del ratón', 'Zoom en el viewport 2D'],
      ['Botón central o Alt + arrastrar', 'Desplazar cámara (Pan)'],
      ['Ctrl + clic en jerarquía', 'Selección múltiple'],
      ['Doble clic en nodo', 'Renombrar objeto'],
    ];
    return (
      <ModalShell title="Atajos de teclado" onClose={close} widthClass="max-w-md">
        <div className="divide-y divide-[#242433]">
          {shortcuts.map(([key, desc]) => (
            <div key={key} className="py-2 flex items-center justify-between gap-4 text-xs">
              <span className="font-mono text-violet-300 shrink-0">{key}</span>
              <span className="text-[#c9c9dc] text-right">{desc}</span>
            </div>
          ))}
        </div>
      </ModalShell>
    );
  }

  // About / Architecture Reference
  return (
    <ModalShell title="Arquitectura de Nova Engine (Web vs Rust Nativo)" onClose={close} widthClass="max-w-2xl">
      <div className="space-y-4">
        <p className="text-xs text-[#b9b9ce] leading-relaxed">
          Esta aplicación es un <strong className="text-white">prototipo funcional en React + TypeScript</strong> que sirve como referencia de diseño y flujos de trabajo para el editor nativo de Nova Engine en Rust. No ejecuta Rust, <span className="font-mono text-violet-300">wgpu</span>, <span className="font-mono text-violet-300">Rapier2D</span>, <span className="font-mono text-violet-300">Kira</span> ni <span className="font-mono text-violet-300">Luau</span> dentro del navegador.
        </p>

        <div className="border border-[#2b2b3d] rounded overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-[#1e1e2a] text-[#dcdceb]">
              <tr>
                <th className="px-3 py-2 font-medium">Capa</th>
                <th className="px-3 py-2 font-medium">Prototipo Web actual</th>
                <th className="px-3 py-2 font-medium">Destino nativo en Rust</th>
                <th className="px-3 py-2 font-medium">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#242434] bg-[#13131b]">
              {NOVA_ARCHITECTURE_SPECS.map((spec) => (
                <tr key={spec.layer}>
                  <td className="px-3 py-2 font-medium text-white whitespace-nowrap">{spec.layer}</td>
                  <td className="px-3 py-2 text-[#b4b4ca]">{spec.webPrototype}</td>
                  <td className="px-3 py-2 font-mono text-[11px] text-violet-300">{spec.nativeRustTarget}</td>
                  <td className="px-3 py-2 text-[#9898b0] whitespace-nowrap">{spec.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </ModalShell>
  );
};
