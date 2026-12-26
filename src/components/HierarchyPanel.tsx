import React, { useMemo, useState } from 'react';
import {
  Box,
  Camera,
  ChevronDown,
  ChevronRight,
  CircleDot,
  Copy,
  Eye,
  EyeOff,
  Film,
  Image as ImageIcon,
  Layers,
  Lock,
  Plus,
  Search,
  SquareDashed,
  Trash2,
  Unlock,
  Volume2,
} from 'lucide-react';
import { sortTreeSiblings } from '../core/sceneUtils';
import type { NodeType, SceneNode } from '../core/types';
import { useEditor } from '../store/editorStore';

const ALL_NODE_TYPES: NodeType[] = [
  'Node2D',
  'Sprite2D',
  'Camera2D',
  'AnimatedSprite2D',
  'RigidBody2D',
  'StaticBody2D',
  'Area2D',
  'AudioPlayer2D',
];

export function NodeTypeIcon({ type, className = 'w-3.5 h-3.5' }: { type: NodeType; className?: string }) {
  switch (type) {
    case 'Sprite2D':
      return <ImageIcon className={`${className} text-violet-400`} />;
    case 'Camera2D':
      return <Camera className={`${className} text-sky-400`} />;
    case 'AnimatedSprite2D':
      return <Film className={`${className} text-fuchsia-400`} />;
    case 'RigidBody2D':
      return <CircleDot className={`${className} text-amber-400`} />;
    case 'StaticBody2D':
      return <Box className={`${className} text-slate-400`} />;
    case 'Area2D':
      return <SquareDashed className={`${className} text-emerald-400`} />;
    case 'AudioPlayer2D':
      return <Volume2 className={`${className} text-cyan-400`} />;
    default:
      return <Layers className={`${className} text-[#9e9eb4]`} />;
  }
}

interface ContextMenuState {
  x: number;
  y: number;
  nodeId: string;
}

export const HierarchyPanel: React.FC = () => {
  const editor = useEditor();
  const [search, setSearch] = useState('');
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [dragNodeId, setDragNodeId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | 'root' | null>(null);
  const [ctxMenu, setCtxMenu] = useState<ContextMenuState | null>(null);

  const nodes = editor.activeScene.nodes;

  const filteredIds = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return null;
    const set = new Set<string>();
    for (const n of nodes) {
      if (n.name.toLowerCase().includes(q) || n.type.toLowerCase().includes(q)) {
        set.add(n.id);
        let p = n.parentId;
        while (p) {
          set.add(p);
          p = nodes.find((x) => x.id === p)?.parentId ?? null;
        }
      }
    }
    return set;
  }, [nodes, search]);

  const startRename = (node: SceneNode) => {
    setEditingId(node.id);
    setEditName(node.name);
  };

  const commitRename = () => {
    if (editingId && editName.trim()) {
      editor.renameNode(editingId, editName);
    }
    setEditingId(null);
  };

  const renderTree = (parentId: string | null, depth: number): React.ReactNode => {
    const siblings = sortTreeSiblings(nodes, parentId).filter(
      (n) => !filteredIds || filteredIds.has(n.id)
    );
    return siblings.map((node) => {
      const hasChildren = nodes.some((n) => n.parentId === node.id);
      const isSelected = editor.selectedNodeIds.includes(node.id);
      const isDropTarget = dropTargetId === node.id;

      return (
        <React.Fragment key={node.id}>
          <div
            draggable={editingId !== node.id}
            onDragStart={(e) => {
              setDragNodeId(node.id);
              e.dataTransfer.setData('application/x-nova-node', node.id);
              e.dataTransfer.effectAllowed = 'move';
            }}
            onDragOver={(e) => {
              if (!dragNodeId || dragNodeId === node.id) return;
              e.preventDefault();
              setDropTargetId(node.id);
            }}
            onDragLeave={() => {
              if (dropTargetId === node.id) setDropTargetId(null);
            }}
            onDrop={(e) => {
              e.preventDefault();
              const dragged = e.dataTransfer.getData('application/x-nova-node') || dragNodeId;
              if (dragged && dragged !== node.id) {
                editor.reparentNode(dragged, node.id);
              }
              setDragNodeId(null);
              setDropTargetId(null);
            }}
            onDragEnd={() => {
              setDragNodeId(null);
              setDropTargetId(null);
            }}
            onClick={(e) => {
              const mode = e.ctrlKey || e.metaKey ? 'toggle' : e.shiftKey ? 'add' : 'replace';
              editor.selectNodes([node.id], mode);
            }}
            onDoubleClick={() => startRename(node)}
            onContextMenu={(e) => {
              e.preventDefault();
              if (!editor.selectedNodeIds.includes(node.id)) {
                editor.selectNodes([node.id], 'replace');
              }
              setCtxMenu({ x: e.clientX, y: e.clientY, nodeId: node.id });
            }}
            style={{ paddingLeft: `${8 + depth * 14}px` }}
            className={`group h-7 pr-2 flex items-center gap-1.5 cursor-pointer text-xs select-none border-y border-transparent transition-colors ${
              isSelected
                ? 'bg-violet-600/22 text-white border-violet-500/30'
                : 'text-[#cacada] hover:bg-[#1f1f2a]'
            } ${isDropTarget ? 'ring-1 ring-inset ring-violet-400 bg-violet-500/15' : ''} ${
              !node.visible ? 'opacity-50' : ''
            }`}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (hasChildren) editor.toggleNodeExpanded(node.id);
              }}
              className={`w-3.5 h-3.5 inline-flex items-center justify-center shrink-0 text-[#7d7d94] hover:text-white ${
                hasChildren ? '' : 'invisible'
              }`}
              aria-label="Expandir o contraer"
            >
              {node.expanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
            </button>

            <NodeTypeIcon type={node.type} className="w-3.5 h-3.5 shrink-0" />

            {editingId === node.id ? (
              <input
                type="text"
                autoFocus
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                onBlur={commitRename}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitRename();
                  if (e.key === 'Escape') setEditingId(null);
                  e.stopPropagation();
                }}
                onClick={(e) => e.stopPropagation()}
                className="flex-1 min-w-0 bg-[#101016] border border-violet-500 rounded px-1 py-0.5 text-xs text-white outline-none"
              />
            ) : (
              <span className="flex-1 min-w-0 truncate">{node.name}</span>
            )}

            <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  editor.toggleNodeLocked(node.id);
                }}
                title={node.locked ? 'Desbloquear' : 'Bloquear'}
                className={`p-0.5 rounded hover:bg-[#303044] ${node.locked ? 'text-amber-400 opacity-100' : 'text-[#828299]'}`}
              >
                {node.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  editor.toggleNodeVisible(node.id);
                }}
                title={node.visible ? 'Ocultar' : 'Mostrar'}
                className={`p-0.5 rounded hover:bg-[#303044] ${!node.visible ? 'text-rose-400' : 'text-[#828299]'}`}
              >
                {node.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
              </button>
            </div>
          </div>
          {hasChildren && (node.expanded || filteredIds) && renderTree(node.id, depth + 1)}
        </React.Fragment>
      );
    });
  };

  return (
    <aside
      className="h-full bg-[#141419] flex flex-col min-w-0 relative select-none"
      onClick={() => ctxMenu && setCtxMenu(null)}
    >
      {/* Header */}
      <div className="h-8 px-2.5 bg-[#1a1a22] border-b border-[#2a2a38] flex items-center justify-between gap-2 shrink-0">
        <span className="text-[11px] font-semibold tracking-wide text-[#d4d4e3] truncate">
          Scene Hierarchy
        </span>
        <div className="flex items-center gap-1 relative">
          <button
            type="button"
            onClick={() => editor.setActiveModal('scenes')}
            title="Gestionar escenas"
            className="text-[11px] text-[#9898ab] hover:text-violet-300 px-1.5 py-0.5 rounded hover:bg-[#252534] transition-colors truncate max-w-[92px]"
          >
            {editor.activeScene.name}
          </button>
          <button
            type="button"
            onClick={() => setShowAddMenu((v) => !v)}
            title="Crear objeto en escena"
            className="p-1 rounded bg-violet-600/20 hover:bg-violet-600 text-violet-300 hover:text-white transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          {showAddMenu && (
            <div className="absolute right-0 top-full mt-1 w-48 bg-[#1c1c26] border border-[#343448] rounded-md shadow-2xl py-1 z-50 animate-nova-in">
              <div className="px-2.5 py-1 text-[10px] font-medium text-[#808098]">
                Añadir objeto {editor.primarySelectedNode ? `en "${editor.primarySelectedNode.name}"` : 'en raíz'}
              </div>
              {ALL_NODE_TYPES.map((nt) => (
                <button
                  key={nt}
                  type="button"
                  onClick={() => {
                    editor.addNode(nt, {
                      parentId: editor.primarySelectedNode?.id ?? null,
                      x: 0,
                      y: 0,
                    });
                    setShowAddMenu(false);
                  }}
                  className="w-full px-2.5 py-1.5 text-left text-xs text-[#d6d6e4] hover:bg-violet-600/25 hover:text-white flex items-center gap-2 transition-colors"
                >
                  <NodeTypeIcon type={nt} className="w-3.5 h-3.5" />
                  <span>{nt}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Search */}
      <div className="p-2 border-b border-[#242432] shrink-0">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#6f6f86] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar nodos..."
            className="w-full h-7 pl-7 pr-2 bg-[#0f0f14] border border-[#2a2a38] focus:border-violet-500 rounded text-xs text-[#e6e6f0] placeholder:text-[#66667c] outline-none"
          />
        </div>
      </div>

      {/* Tree */}
      <div
        className={`flex-1 overflow-y-auto py-1 ${dropTargetId === 'root' ? 'ring-1 ring-inset ring-violet-500/60' : ''}`}
        onDragOver={(e) => {
          if (dragNodeId) {
            e.preventDefault();
            setDropTargetId('root');
          }
        }}
        onDrop={(e) => {
          e.preventDefault();
          const dragged = e.dataTransfer.getData('application/x-nova-node') || dragNodeId;
          if (dragged) editor.reparentNode(dragged, null);
          setDragNodeId(null);
          setDropTargetId(null);
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            editor.selectNodes([], 'replace');
          }
        }}
      >
        {nodes.length === 0 ? (
          <div className="px-4 py-8 text-center text-xs text-[#7c7c92]">
            La escena no tiene objetos. Pulsa "+" para crear un Node2D o Sprite2D.
          </div>
        ) : (
          renderTree(null, 0)
        )}
      </div>

      {/* Footer count & quick actions */}
      <div className="h-7 px-2.5 border-t border-[#242432] bg-[#16161d] flex items-center justify-between text-[11px] text-[#7f7f96] shrink-0">
        <span className="tabular-nums">
          {nodes.length} nodo{nodes.length === 1 ? '' : 's'}
          {editor.selectedNodeIds.length > 1 ? ` · ${editor.selectedNodeIds.length} sel.` : ''}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={editor.selectedNodeIds.length === 0}
            onClick={() => editor.duplicateNodes(editor.selectedNodeIds)}
            title="Duplicar selección (Ctrl+D)"
            className="p-1 rounded hover:bg-[#252534] text-[#9898ab] hover:text-white disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <Copy className="w-3 h-3" />
          </button>
          <button
            type="button"
            disabled={editor.selectedNodeIds.length === 0}
            onClick={() => editor.deleteNodes(editor.selectedNodeIds)}
            title="Eliminar selección (Supr)"
            className="p-1 rounded hover:bg-rose-500/20 text-[#9898ab] hover:text-rose-300 disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Context Menu */}
      {ctxMenu && (
        <div
          style={{ top: Math.min(ctxMenu.y, window.innerHeight - 230), left: Math.min(ctxMenu.x, window.innerWidth - 200) }}
          className="fixed z-[80] w-48 bg-[#1c1c26] border border-[#343448] rounded-md shadow-2xl py-1 text-xs animate-nova-in"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => {
              const target = nodes.find((n) => n.id === ctxMenu.nodeId);
              if (target) startRename(target);
              setCtxMenu(null);
            }}
            className="w-full px-3 py-1.5 text-left text-[#dcdce6] hover:bg-violet-600/25 hover:text-white"
          >
            Renombrar
          </button>
          <button
            type="button"
            onClick={() => {
              editor.addNode('Node2D', { parentId: ctxMenu.nodeId });
              setCtxMenu(null);
            }}
            className="w-full px-3 py-1.5 text-left text-[#dcdce6] hover:bg-violet-600/25 hover:text-white"
          >
            Añadir hijo (Node2D)
          </button>
          <button
            type="button"
            onClick={() => {
              editor.addNode('Sprite2D', { parentId: ctxMenu.nodeId });
              setCtxMenu(null);
            }}
            className="w-full px-3 py-1.5 text-left text-[#dcdce6] hover:bg-violet-600/25 hover:text-white"
          >
            Añadir hijo (Sprite2D)
          </button>
          <div className="my-1 border-t border-[#2c2c3d]" />
          <button
            type="button"
            onClick={() => {
              editor.duplicateNodes([ctxMenu.nodeId]);
              setCtxMenu(null);
            }}
            className="w-full px-3 py-1.5 text-left text-[#dcdce6] hover:bg-violet-600/25 hover:text-white"
          >
            Duplicar
          </button>
          <button
            type="button"
            onClick={() => {
              editor.deleteNodes([ctxMenu.nodeId]);
              setCtxMenu(null);
            }}
            className="w-full px-3 py-1.5 text-left text-rose-400 hover:bg-rose-500/20"
          >
            Eliminar
          </button>
        </div>
      )}
    </aside>
  );
};
