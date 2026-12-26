import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  CloudOff,
  Maximize2,
  MousePointer2,
  Move,
  PanelBottom,
  PanelLeft,
  PanelRight,
  Pause,
  Play,
  RotateCw,
  Save,
  Square,
} from 'lucide-react';
import { useEditor } from '../store/editorStore';
import type { EditMode, NodeType } from '../core/types';
import { BrandMark } from './BrandMark';

interface TopBarProps {
  leftOpen: boolean;
  rightOpen: boolean;
  onToggleLeft: () => void;
  onToggleRight: () => void;
}

type MenuKey = 'archivo' | 'editar' | 'ver' | 'proyecto' | 'herramientas' | 'ayuda' | null;

interface MenuItem {
  label: string;
  shortcut?: string;
  action?: () => void;
  disabled?: boolean;
  separator?: boolean;
  checked?: boolean;
}

const NODE_TYPES: NodeType[] = [
  'Node2D',
  'Sprite2D',
  'Camera2D',
  'AnimatedSprite2D',
  'RigidBody2D',
  'StaticBody2D',
  'Area2D',
  'AudioPlayer2D',
];

export const TopBar: React.FC<TopBarProps> = ({ leftOpen, rightOpen, onToggleLeft, onToggleRight }) => {
  const editor = useEditor();
  const [openMenu, setOpenMenu] = useState<MenuKey>(null);
  const menuContainerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, []);

  const menus: Record<Exclude<MenuKey, null>, { label: string; items: MenuItem[] }> = {
    archivo: {
      label: 'Archivo',
      items: [
        { label: 'Nuevo proyecto...', action: () => editor.setActiveModal('new-project') },
        { label: 'Abrir gestor de escenas...', action: () => editor.setActiveModal('scenes') },
        { separator: true, label: '' },
        { label: 'Guardar localmente', shortcut: 'Ctrl+S', action: () => editor.saveProjectLocal(false) },
        { label: 'Importar proyecto JSON...', action: () => fileInputRef.current?.click() },
        { label: 'Exportar proyecto JSON', action: () => editor.exportProjectJson() },
        { label: 'Exportar escena actual JSON', action: () => editor.exportActiveSceneJson() },
      ],
    },
    editar: {
      label: 'Editar',
      items: [
        { label: 'Deshacer', shortcut: 'Ctrl+Z', action: () => editor.undo(), disabled: !editor.canUndo },
        { label: 'Rehacer', shortcut: 'Ctrl+Y', action: () => editor.redo(), disabled: !editor.canRedo },
        { separator: true, label: '' },
        {
          label: 'Duplicar selección',
          shortcut: 'Ctrl+D',
          action: () => editor.duplicateNodes(editor.selectedNodeIds),
          disabled: editor.selectedNodeIds.length === 0,
        },
        {
          label: 'Eliminar selección',
          shortcut: 'Supr',
          action: () => editor.deleteNodes(editor.selectedNodeIds),
          disabled: editor.selectedNodeIds.length === 0,
        },
      ],
    },
    ver: {
      label: 'Ver',
      items: [
        { label: 'Panel Scene Hierarchy', checked: leftOpen, action: onToggleLeft },
        { label: 'Panel Inspector', checked: rightOpen, action: onToggleRight },
        {
          label: 'Panel inferior',
          checked: editor.bottomOpen,
          action: () => editor.setBottomOpen(!editor.bottomOpen),
        },
        { separator: true, label: '' },
        { label: 'Mostrar cuadrícula', checked: editor.showGrid, action: () => editor.setShowGrid(!editor.showGrid) },
        { label: 'Mostrar guías y ejes', checked: editor.showGuides, action: () => editor.setShowGuides(!editor.showGuides) },
        { label: 'Mostrar colisionadores', checked: editor.showColliders, action: () => editor.setShowColliders(!editor.showColliders) },
        { label: 'Ajustar a cuadrícula (Snap)', checked: editor.snapToGrid, action: () => editor.setSnapToGrid(!editor.snapToGrid) },
        { separator: true, label: '' },
        { label: 'Restablecer cámara', shortcut: 'F', action: () => editor.setCamera({ x: 0, y: 0, zoom: 1 }) },
      ],
    },
    proyecto: {
      label: 'Proyecto',
      items: [
        { label: 'Configuración del proyecto...', action: () => editor.setActiveModal('settings') },
        { label: 'Administrar escenas...', action: () => editor.setActiveModal('scenes') },
        { separator: true, label: '' },
        {
          label: 'Vista de Escena',
          checked: editor.centerTab === 'scene',
          action: () => editor.setCenterTab('scene'),
        },
        {
          label: 'Vista de Juego',
          checked: editor.centerTab === 'game',
          action: () => editor.setCenterTab('game'),
        },
        {
          label: 'Editor de Scripts',
          checked: editor.centerTab === 'scripts',
          action: () => editor.setCenterTab('scripts'),
        },
      ],
    },
    herramientas: {
      label: 'Herramientas',
      items: [
        {
          label: 'Explorador de Assets',
          action: () => {
            editor.setBottomOpen(true);
            editor.setBottomTab('assets');
          },
        },
        {
          label: 'Timeline de Animación',
          action: () => {
            editor.setBottomOpen(true);
            editor.setBottomTab('animation');
          },
        },
        {
          label: 'Visual Scripting',
          action: () => {
            editor.setBottomOpen(true);
            editor.setBottomTab('visual-scripting');
          },
        },
        {
          label: 'Editor de Scripts (.luau / .lua)',
          action: () => editor.setCenterTab('scripts'),
        },
        { separator: true, label: '' },
        ...NODE_TYPES.map((nt) => ({
          label: `Añadir ${nt}`,
          action: () =>
            editor.addNode(nt, {
              parentId: editor.primarySelectedNode?.id ?? editor.activeScene.nodes[0]?.id ?? null,
              x: 0,
              y: 0,
            }),
        })),
      ],
    },
    ayuda: {
      label: 'Ayuda',
      items: [
        { label: 'Atajos de teclado', action: () => editor.setActiveModal('shortcuts') },
        { label: 'Arquitectura y adaptadores Rust', action: () => editor.setActiveModal('about') },
      ],
    },
  };

  const modes: Array<{ key: EditMode; label: string; short: string; icon: React.ReactNode }> = [
    { key: 'select', label: 'Seleccionar (Q)', short: 'Q', icon: <MousePointer2 className="w-3.5 h-3.5" /> },
    { key: 'move', label: 'Mover (W)', short: 'W', icon: <Move className="w-3.5 h-3.5" /> },
    { key: 'rotate', label: 'Rotar (E)', short: 'E', icon: <RotateCw className="w-3.5 h-3.5" /> },
    { key: 'scale', label: 'Escalar (R)', short: 'R', icon: <Maximize2 className="w-3.5 h-3.5" /> },
  ];

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      editor.importProjectFromFile(file);
    }
    e.target.value = '';
  };

  return (
    <header className="h-11 bg-[#16161d] border-b border-[#2a2a38] px-3 flex items-center justify-between gap-3 shrink-0 select-none z-40">
      {/* Hidden file input for JSON import */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={handleImportFile}
      />

      {/* Left: Brand, Project Name & Menus */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2 shrink-0">
          <BrandMark size={20} />
          <span className="text-[13px] font-semibold tracking-tight text-white whitespace-nowrap">
            Nova Engine
          </span>
        </div>

        <span className="text-[#3a3a4d] hidden sm:inline">/</span>

        <button
          type="button"
          onClick={() => editor.setActiveModal('settings')}
          title="Abrir configuración del proyecto"
          className="hidden sm:inline text-xs font-medium text-[#b6b6c9] hover:text-white truncate max-w-[140px] transition-colors"
        >
          {editor.project.name}
        </button>

        {/* Menus */}
        <nav ref={menuContainerRef} className="hidden lg:flex items-center gap-0.5 ml-1">
          {(Object.keys(menus) as Array<Exclude<MenuKey, null>>).map((key) => {
            const isOpen = openMenu === key;
            return (
              <div key={key} className="relative">
                <button
                  type="button"
                  onClick={() => setOpenMenu(isOpen ? null : key)}
                  onMouseEnter={() => openMenu && setOpenMenu(key)}
                  className={`px-2 py-1 text-xs rounded transition-colors whitespace-nowrap shrink-0 ${
                    isOpen ? 'bg-[#2a2a3a] text-white' : 'text-[#a5a5b9] hover:text-white hover:bg-[#22222f]'
                  }`}
                >
                  {menus[key].label}
                </button>
                {isOpen && (
                  <div className="absolute left-0 top-full mt-1 min-w-[235px] max-h-[75vh] overflow-y-auto bg-[#1b1b24] border border-[#323244] rounded-md shadow-2xl py-1 z-50 animate-nova-in">
                    {menus[key].items.map((item, idx) =>
                      item.separator ? (
                        <div key={`sep-${idx}`} className="my-1 border-t border-[#2c2c3d]" />
                      ) : (
                        <button
                          key={`${key}-${idx}`}
                          type="button"
                          disabled={item.disabled}
                          onClick={() => {
                            setOpenMenu(null);
                            item.action?.();
                          }}
                          className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between gap-4 transition-colors ${
                            item.disabled
                              ? 'text-[#555568] cursor-not-allowed'
                              : 'text-[#dcdce6] hover:bg-violet-600/25 hover:text-white'
                          }`}
                        >
                          <span className="flex items-center gap-2 truncate">
                            <span className="w-3.5 inline-flex justify-center text-violet-400">
                              {item.checked ? <Check className="w-3.5 h-3.5" /> : null}
                            </span>
                            <span className="truncate">{item.label}</span>
                          </span>
                          {item.shortcut && (
                            <span className="text-[11px] font-mono text-[#7c7c92] shrink-0">
                              {item.shortcut}
                            </span>
                          )}
                        </button>
                      )
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </div>

      {/* Center: Edit Mode Selector & Play / Pause / Stop */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Edit modes */}
        <div className="flex items-center bg-[#101016] border border-[#2a2a38] rounded p-0.5 gap-0.5">
          {modes.map((m) => {
            const active = editor.editMode === m.key;
            return (
              <button
                key={m.key}
                type="button"
                title={m.label}
                aria-label={m.label}
                onClick={() => editor.setEditMode(m.key)}
                className={`p-1.5 rounded-sm transition-colors ${
                  active
                    ? 'bg-violet-600 text-white'
                    : 'text-[#9696ac] hover:text-white hover:bg-[#242432]'
                }`}
              >
                {m.icon}
              </button>
            );
          })}
        </div>

        {/* Transport controls */}
        <div className="flex items-center bg-[#101016] border border-[#2a2a38] rounded p-0.5 gap-0.5">
          <button
            type="button"
            onClick={() => editor.play()}
            title="Ejecutar vista previa web"
            aria-label="Play"
            className={`px-2 py-1 rounded-sm flex items-center gap-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              editor.playState === 'playing'
                ? 'bg-violet-600 text-white'
                : 'text-[#c9c9da] hover:text-white hover:bg-[#242432]'
            }`}
          >
            <Play className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Play</span>
          </button>
          <button
            type="button"
            onClick={() => editor.pause()}
            disabled={editor.playState !== 'playing'}
            title="Pausar vista previa"
            aria-label="Pause"
            className={`p-1.5 rounded-sm transition-colors ${
              editor.playState === 'paused'
                ? 'bg-amber-600/30 text-amber-300'
                : editor.playState === 'playing'
                  ? 'text-[#c9c9da] hover:text-white hover:bg-[#242432]'
                  : 'text-[#4e4e62] cursor-not-allowed'
            }`}
          >
            <Pause className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => editor.stop()}
            disabled={editor.playState === 'stopped'}
            title="Detener vista previa y restaurar escena"
            aria-label="Stop"
            className={`p-1.5 rounded-sm transition-colors ${
              editor.playState !== 'stopped'
                ? 'text-rose-400 hover:text-rose-300 hover:bg-rose-500/15'
                : 'text-[#4e4e62] cursor-not-allowed'
            }`}
          >
            <Square className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Right: Panel Toggles & Save Status */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="hidden xl:flex items-center gap-1.5 text-[11px] text-[#9898ab] pr-1 whitespace-nowrap">
          {editor.isDirty ? (
            <>
              <CloudOff className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-amber-300">Sin guardar</span>
            </>
          ) : (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              <span className="tabular-nums">
                {editor.lastSavedAt ? `Guardado ${editor.lastSavedAt}` : 'Guardado'}
              </span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => editor.saveProjectLocal(false)}
          title="Guardar proyecto en almacenamiento local (Ctrl+S)"
          className="px-2.5 py-1 text-xs font-medium bg-[#222230] hover:bg-violet-600 text-[#e4e4ef] hover:text-white border border-[#323244] rounded transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Save className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Guardar</span>
        </button>

        <div className="flex items-center gap-0.5 pl-1 border-l border-[#2a2a38]">
          <button
            type="button"
            onClick={onToggleLeft}
            title="Mostrar/ocultar jerarquía"
            className={`p-1.5 rounded transition-colors ${
              leftOpen ? 'text-violet-400 bg-violet-500/10' : 'text-[#7c7c92] hover:text-white'
            }`}
          >
            <PanelLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => editor.setBottomOpen(!editor.bottomOpen)}
            title="Mostrar/ocultar panel inferior"
            className={`p-1.5 rounded transition-colors ${
              editor.bottomOpen ? 'text-violet-400 bg-violet-500/10' : 'text-[#7c7c92] hover:text-white'
            }`}
          >
            <PanelBottom className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleRight}
            title="Mostrar/ocultar inspector"
            className={`p-1.5 rounded transition-colors ${
              rightOpen ? 'text-violet-400 bg-violet-500/10' : 'text-[#7c7c92] hover:text-white'
            }`}
          >
            <PanelRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
};
