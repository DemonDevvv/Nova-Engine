import React, { useMemo, useRef, useState } from 'react';
import { Code2, Plus, Trash2, X } from 'lucide-react';
import { VISUAL_NODE_TEMPLATES } from '../core/factories';
import { generateLuauFromGraph } from '../core/luauHelper';
import type { VisualNodeCategory, VisualScriptNode } from '../core/types';
import { useEditor } from '../store/editorStore';

const CATEGORY_META: Record<VisualNodeCategory, { label: string; headerBg: string; border: string }> = {
  event: { label: 'Eventos', headerBg: 'bg-violet-700/80', border: 'border-violet-500/60' },
  variable: { label: 'Variables', headerBg: 'bg-sky-700/80', border: 'border-sky-500/60' },
  math: { label: 'Matemáticas', headerBg: 'bg-emerald-700/80', border: 'border-emerald-500/60' },
  condition: { label: 'Condiciones', headerBg: 'bg-amber-700/80', border: 'border-amber-500/60' },
  loop: { label: 'Bucles', headerBg: 'bg-orange-700/80', border: 'border-orange-500/60' },
  function: { label: 'Funciones', headerBg: 'bg-fuchsia-700/80', border: 'border-fuchsia-500/60' },
  action: { label: 'Acciones', headerBg: 'bg-indigo-700/80', border: 'border-indigo-500/60' },
};

const NODE_WIDTH = 204;

export const VisualScriptingPanel: React.FC = () => {
  const editor = useEditor();
  const canvasRef = useRef<HTMLDivElement>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [pendingPort, setPendingPort] = useState<{
    nodeId: string;
    portId: string;
    kind: 'exec' | 'value';
  } | null>(null);
  const [showCodePreview, setShowCodePreview] = useState(false);
  const [dragging, setDragging] = useState<{
    nodeId: string;
    offsetX: number;
    offsetY: number;
  } | null>(null);

  const graph = useMemo(
    () =>
      editor.project.visualGraphs.find((g) => g.id === editor.activeGraphId) ??
      editor.project.visualGraphs[0] ??
      null,
    [editor.project.visualGraphs, editor.activeGraphId]
  );

  const luauPreview = useMemo(() => (graph ? generateLuauFromGraph(graph) : ''), [graph]);
  const selectedNode = graph?.nodes.find((n) => n.id === selectedNodeId) ?? null;

  const getPortPosition = (node: VisualScriptNode, portId: string, side: 'in' | 'out') => {
    const list = side === 'in' ? node.inputs : node.outputs;
    const idx = Math.max(0, list.findIndex((p) => p.id === portId));
    const yOffset = 46 + idx * 24;
    return {
      x: side === 'in' ? node.x : node.x + NODE_WIDTH,
      y: node.y + yOffset,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || !graph || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = Math.max(12, Math.round(e.clientX - rect.left + canvasRef.current.scrollLeft - dragging.offsetX));
    const y = Math.max(12, Math.round(e.clientY - rect.top + canvasRef.current.scrollTop - dragging.offsetY));
    editor.updateVisualNode(graph.id, dragging.nodeId, { x, y });
  };

  const handlePointerUp = () => setDragging(null);

  return (
    <div className="h-full flex bg-[#111116] min-h-0 select-none">
      {/* Node Palette */}
      <div className="w-48 border-r border-[#242432] bg-[#14141b] flex flex-col shrink-0">
        <div className="h-8 px-2.5 border-b border-[#242432] flex items-center justify-between">
          <span className="text-[11px] font-semibold text-[#cfcfdf]">Nodos</span>
          <button
            type="button"
            onClick={() => editor.createVisualGraph(`Grafo_${editor.project.visualGraphs.length + 1}`)}
            title="Nuevo grafo serializable"
            className="p-1 text-violet-300 hover:bg-violet-600/25 rounded"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-2.5">
          {(Object.keys(CATEGORY_META) as VisualNodeCategory[]).map((cat) => {
            const items = VISUAL_NODE_TEMPLATES.filter((t) => t.category === cat);
            return (
              <div key={cat} className="space-y-1">
                <div className="text-[10px] font-semibold text-[#84849c] px-1">
                  {CATEGORY_META[cat].label}
                </div>
                {items.map((tpl) => (
                  <button
                    key={tpl.kind}
                    type="button"
                    disabled={!graph}
                    onClick={() => {
                      if (!graph) return;
                      const offset = (graph.nodes.length % 5) * 28;
                      editor.addVisualNode(graph.id, tpl.kind, 180 + offset, 70 + offset);
                    }}
                    className="w-full px-2 py-1 text-left text-[11px] text-[#dcdce8] bg-[#1a1a24] hover:bg-violet-600/25 border border-[#282838] rounded transition-colors truncate"
                  >
                    + {tpl.title}
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      </div>

      {/* Graph Canvas + Top bar */}
      <div className="flex-1 flex flex-col min-w-0">
        <div className="h-8 px-2.5 border-b border-[#242432] bg-[#16161e] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <select
              value={graph?.id ?? ''}
              onChange={(e) => editor.setActiveGraphId(e.target.value || null)}
              className="h-6 px-1.5 bg-[#0f0f14] border border-[#2c2c3c] rounded text-[11px] text-[#e6e6f2] outline-none"
            >
              {editor.project.visualGraphs.length === 0 && <option value="">Sin grafos</option>}
              {editor.project.visualGraphs.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
            <span className="text-[11px] text-[#7c7c94] hidden md:inline truncate">
              Haz clic en un puerto de salida y luego en uno de entrada para conectar
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {pendingPort && (
              <button
                type="button"
                onClick={() => setPendingPort(null)}
                className="h-6 px-2 bg-amber-500/20 text-amber-300 rounded text-[11px]"
              >
                Cancelar cable
              </button>
            )}
            <button
              type="button"
              disabled={!graph}
              onClick={() => setShowCodePreview((v) => !v)}
              className="h-6 px-2 bg-[#232333] hover:bg-violet-600 text-[11px] text-[#e0e0ee] hover:text-white rounded flex items-center gap-1"
            >
              <Code2 className="w-3.5 h-3.5" />
              Vista Luau
            </button>
            {graph && (
              <button
                type="button"
                onClick={() => editor.deleteVisualGraph(graph.id)}
                title="Eliminar grafo"
                className="p-1 text-[#7e7e98] hover:text-rose-400"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 flex min-h-0 relative">
          {/* Interactive Graph Board */}
          <div
            ref={canvasRef}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setSelectedNodeId(null);
                setPendingPort(null);
              }
            }}
            className="flex-1 relative overflow-auto min-h-0"
            style={{
              backgroundImage:
                'radial-gradient(rgba(167, 139, 250, 0.14) 1px, transparent 1px)',
              backgroundSize: '20px 20px',
              backgroundColor: '#0f0f15',
            }}
          >
            {!graph ? (
              <div className="h-full flex items-center justify-center text-xs text-[#7c7c94]">
                Crea un grafo para diseñar lógica con nodos conectables.
              </div>
            ) : (
              <div className="relative w-[1200px] h-[520px]">
                {/* SVG Wires */}
                <svg className="absolute inset-0 w-full h-full pointer-events-none">
                  {graph.edges.map((edge) => {
                    const fromNode = graph.nodes.find((n) => n.id === edge.fromNodeId);
                    const toNode = graph.nodes.find((n) => n.id === edge.toNodeId);
                    if (!fromNode || !toNode) return null;
                    const p1 = getPortPosition(fromNode, edge.fromPortId, 'out');
                    const p2 = getPortPosition(toNode, edge.toPortId, 'in');
                    const dx = Math.max(48, Math.abs(p2.x - p1.x) * 0.5);
                    const d = `M ${p1.x} ${p1.y} C ${p1.x + dx} ${p1.y}, ${p2.x - dx} ${p2.y}, ${p2.x} ${p2.y}`;
                    return (
                      <path
                        key={edge.id}
                        d={d}
                        fill="none"
                        stroke={edge.kind === 'exec' ? '#a78bfa' : '#38bdf8'}
                        strokeWidth={2.2}
                        className="pointer-events-auto cursor-pointer hover:stroke-rose-400 transition-colors"
                        onClick={() => editor.deleteVisualEdge(graph.id, edge.id)}
                      >
                        <title>Clic para desconectar</title>
                      </path>
                    );
                  })}
                </svg>

                {/* Nodes */}
                {graph.nodes.map((node) => {
                  const meta = CATEGORY_META[node.category];
                  const isSel = selectedNodeId === node.id;
                  const rows = Math.max(node.inputs.length, node.outputs.length);
                  return (
                    <div
                      key={node.id}
                      style={{ left: node.x, top: node.y, width: NODE_WIDTH }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedNodeId(node.id);
                      }}
                      className={`absolute rounded-md bg-[#181822] border shadow-lg overflow-hidden ${
                        isSel ? 'border-violet-400 ring-1 ring-violet-400/50' : meta.border
                      }`}
                    >
                      {/* Drag header */}
                      <div
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          const rect = canvasRef.current?.getBoundingClientRect();
                          if (!rect) return;
                          setSelectedNodeId(node.id);
                          setDragging({
                            nodeId: node.id,
                            offsetX: e.clientX - rect.left + (canvasRef.current?.scrollLeft ?? 0) - node.x,
                            offsetY: e.clientY - rect.top + (canvasRef.current?.scrollTop ?? 0) - node.y,
                          });
                        }}
                        className={`h-7 px-2 ${meta.headerBg} flex items-center justify-between gap-1 cursor-grab active:cursor-grabbing`}
                      >
                        <span className="text-[11px] font-semibold text-white truncate">
                          {node.title}
                        </span>
                        <button
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            editor.deleteVisualNode(graph.id, node.id);
                            if (selectedNodeId === node.id) setSelectedNodeId(null);
                          }}
                          title="Eliminar nodo"
                          className="text-white/70 hover:text-white"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>

                      {/* Ports */}
                      <div className="py-2 space-y-1">
                        {Array.from({ length: rows }).map((_, idx) => {
                          const inp = node.inputs[idx];
                          const out = node.outputs[idx];
                          return (
                            <div key={idx} className="h-5 px-2 flex items-center justify-between gap-2 text-[10px]">
                              {inp ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (pendingPort) {
                                      editor.connectVisualPorts(graph.id, {
                                        fromNodeId: pendingPort.nodeId,
                                        fromPortId: pendingPort.portId,
                                        toNodeId: node.id,
                                        toPortId: inp.id,
                                        kind: pendingPort.kind,
                                      });
                                      setPendingPort(null);
                                    }
                                  }}
                                  className="flex items-center gap-1.5 text-[#c9c9dc] hover:text-white"
                                >
                                  <span
                                    className={`w-2.5 h-2.5 rounded-full border -ml-3.5 ${
                                      inp.kind === 'exec'
                                        ? 'border-violet-300 bg-[#181822]'
                                        : 'border-sky-300 bg-[#181822]'
                                    } ${pendingPort ? 'ring-2 ring-violet-400/50' : ''}`}
                                  />
                                  <span>{inp.label}</span>
                                </button>
                              ) : (
                                <span />
                              )}

                              {out ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setPendingPort({ nodeId: node.id, portId: out.id, kind: out.kind });
                                  }}
                                  className="flex items-center gap-1.5 text-[#c9c9dc] hover:text-white ml-auto"
                                >
                                  <span>{out.label}</span>
                                  <span
                                    className={`w-2.5 h-2.5 rounded-full border -mr-3.5 ${
                                      out.kind === 'exec'
                                        ? 'border-violet-300 bg-violet-500'
                                        : 'border-sky-300 bg-sky-500'
                                    } ${
                                      pendingPort?.nodeId === node.id && pendingPort.portId === out.id
                                        ? 'ring-2 ring-white'
                                        : ''
                                    }`}
                                  />
                                </button>
                              ) : (
                                <span />
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {/* Compact param summary */}
                      {Object.keys(node.params).length > 0 && (
                        <div className="px-2 pb-1.5 pt-1 border-t border-[#252536] space-y-1">
                          {Object.entries(node.params).map(([k, v]) => (
                            <div key={k} className="flex items-center justify-between gap-1 text-[10px]">
                              <span className="text-[#808098] font-mono">{k}</span>
                              <input
                                type={typeof v === 'number' ? 'number' : 'text'}
                                value={String(v)}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) => {
                                  const nextVal =
                                    typeof v === 'number' ? parseFloat(e.target.value) || 0 : e.target.value;
                                  editor.updateVisualNode(graph.id, node.id, {
                                    params: { ...node.params, [k]: nextVal },
                                  });
                                }}
                                className="w-24 h-5 px-1 bg-[#0f0f14] border border-[#2c2c3e] rounded text-[10px] font-mono text-[#e6e6f2] outline-none"
                              />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Drawer: Generated Luau Code Preview */}
          {showCodePreview && graph && (
            <div className="w-80 border-l border-[#2a2a38] bg-[#14141c] flex flex-col shrink-0">
              <div className="h-8 px-2.5 border-b border-[#242432] flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[#d4d4e3]">
                  Vista previa Luau
                </span>
                <button
                  type="button"
                  onClick={() => setShowCodePreview(false)}
                  className="text-[#8888a0] hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <pre className="flex-1 overflow-auto p-3 font-mono text-[11px] leading-relaxed text-[#cfc8f4]">
                {luauPreview}
              </pre>
            </div>
          )}

          {/* Small status badge if node selected */}
          {selectedNode && !showCodePreview && (
            <div className="pointer-events-none absolute bottom-2 right-2 px-2 py-1 rounded bg-[#16161e]/90 border border-[#2c2c3e] text-[10px] text-[#a5a5bd]">
              Seleccionado: {selectedNode.title} · clic en cable para borrarlo
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
