import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Code2,
  Compass,
  Crosshair,
  Gamepad2,
  Grid3X3,
  Magnet,
  Plus,
  RotateCcw,
  Shield,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { getWorldTransform, worldToLocalPosition } from '../core/sceneUtils';
import type { NodeType, Transform2D } from '../core/types';
import { useEditor } from '../store/editorStore';
import { ScriptEditorView } from './ScriptEditorView';
import { hitTestGizmo, hitTestNode, renderSceneCanvas } from './viewport/canvasRenderer';

type DragState =
  | { kind: 'pan'; startClientX: number; startClientY: number; startCamX: number; startCamY: number }
  | {
      kind: 'transform';
      axis: 'x' | 'y' | 'free' | 'rotate';
      mode: 'move' | 'rotate' | 'scale';
      startWorldX: number;
      startWorldY: number;
      startAngle: number;
      nodeId: string;
      parentId: string | null;
      startTransform: Transform2D;
      startWorldPos: { x: number; y: number };
      hasSnapshot: boolean;
    };

export const ViewportPanel: React.FC = () => {
  const editor = useEditor();
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const dragRef = useRef<DragState | null>(null);
  const [size, setSize] = useState({ width: 640, height: 420 });
  const [showQuickCreate, setShowQuickCreate] = useState(false);
  const [assetTick, setAssetTick] = useState(0);

  const isGameView = editor.centerTab === 'game';
  const isScriptsView = editor.centerTab === 'scripts';

  // Resize observer
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const obs = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(100, Math.floor(entry.contentRect.width));
        const h = Math.max(100, Math.floor(entry.contentRect.height));
        setSize({ width: w, height: h });
      }
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // Draw Canvas whenever relevant state changes
  useEffect(() => {
    if (isScriptsView) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.floor(size.width * dpr));
    canvas.height = Math.max(1, Math.floor(size.height * dpr));

    renderSceneCanvas(ctx, {
      width: size.width,
      height: size.height,
      dpr,
      scene: editor.displayScene,
      assets: editor.project.assets,
      camera: editor.camera,
      selectedNodeIds: editor.selectedNodeIds,
      editMode: editor.editMode,
      showGrid: editor.showGrid,
      showGuides: editor.showGuides,
      showColliders: editor.showColliders,
      gridSize: editor.project.settings.gridSize,
      isGameView,
      imageCache: imageCacheRef.current,
      onImageLoaded: () => setAssetTick((t) => t + 1),
    });
  }, [
    isScriptsView,
    isGameView,
    size,
    assetTick,
    editor.displayScene,
    editor.project.assets,
    editor.project.settings.gridSize,
    editor.camera,
    editor.selectedNodeIds,
    editor.editMode,
    editor.showGrid,
    editor.showGuides,
    editor.showColliders,
  ]);

  const screenToWorld = useCallback(
    (clientX: number, clientY: number) => {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      return {
        x: (sx - rect.width / 2) / editor.camera.zoom + editor.camera.x,
        y: (sy - rect.height / 2) / editor.camera.zoom + editor.camera.y,
      };
    },
    [editor.camera]
  );

  const snap = useCallback(
    (val: number) => {
      if (!editor.snapToGrid) return Math.round(val * 10) / 10;
      const g = Math.max(4, editor.project.settings.gridSize);
      return Math.round(val / g) * g;
    },
    [editor.snapToGrid, editor.project.settings.gridSize]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isGameView) return;
    e.currentTarget.setPointerCapture(e.pointerId);

    // Middle click or Alt + click pans camera
    if (e.button === 1 || e.altKey || e.button === 2) {
      dragRef.current = {
        kind: 'pan',
        startClientX: e.clientX,
        startClientY: e.clientY,
        startCamX: editor.camera.x,
        startCamY: editor.camera.y,
      };
      return;
    }

    const world = screenToWorld(e.clientX, e.clientY);

    // Gizmo hit test on primary selected node
    if (editor.primarySelectedNode && !editor.primarySelectedNode.locked) {
      const axis = hitTestGizmo(
        world.x,
        world.y,
        editor.primarySelectedNode,
        editor.activeScene,
        editor.camera.zoom,
        editor.editMode
      );
      if (axis) {
        const wt = getWorldTransform(editor.primarySelectedNode.id, editor.activeScene.nodes);
        const mode =
          editor.editMode === 'rotate'
            ? 'rotate'
            : editor.editMode === 'scale'
              ? 'scale'
              : 'move';
        dragRef.current = {
          kind: 'transform',
          axis,
          mode,
          startWorldX: world.x,
          startWorldY: world.y,
          startAngle: (Math.atan2(world.y - wt.y, world.x - wt.x) * 180) / Math.PI,
          nodeId: editor.primarySelectedNode.id,
          parentId: editor.primarySelectedNode.parentId,
          startTransform: {
            position: { ...editor.primarySelectedNode.transform.position },
            rotation: editor.primarySelectedNode.transform.rotation,
            scale: { ...editor.primarySelectedNode.transform.scale },
          },
          startWorldPos: { x: wt.x, y: wt.y },
          hasSnapshot: false,
        };
        return;
      }
    }

    // Node hit test
    const hit = hitTestNode(world.x, world.y, editor.activeScene);
    if (hit) {
      const selMode = e.ctrlKey || e.metaKey ? 'toggle' : e.shiftKey ? 'add' : 'replace';
      editor.selectNodes([hit.id], selMode);

      if (!hit.locked && (editor.editMode === 'select' || editor.editMode === 'move' || editor.editMode === 'rotate' || editor.editMode === 'scale')) {
        const wt = getWorldTransform(hit.id, editor.activeScene.nodes);
        dragRef.current = {
          kind: 'transform',
          axis: editor.editMode === 'rotate' ? 'rotate' : 'free',
          mode: editor.editMode === 'rotate' ? 'rotate' : editor.editMode === 'scale' ? 'scale' : 'move',
          startWorldX: world.x,
          startWorldY: world.y,
          startAngle: (Math.atan2(world.y - wt.y, world.x - wt.x) * 180) / Math.PI,
          nodeId: hit.id,
          parentId: hit.parentId,
          startTransform: {
            position: { ...hit.transform.position },
            rotation: hit.transform.rotation,
            scale: { ...hit.transform.scale },
          },
          startWorldPos: { x: wt.x, y: wt.y },
          hasSnapshot: false,
        };
      }
    } else if (!e.shiftKey && !e.ctrlKey && !e.metaKey) {
      editor.selectNodes([], 'replace');
      dragRef.current = {
        kind: 'pan',
        startClientX: e.clientX,
        startClientY: e.clientY,
        startCamX: editor.camera.x,
        startCamY: editor.camera.y,
      };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const world = screenToWorld(e.clientX, e.clientY);
    editor.setCursorWorld({ x: Math.round(world.x), y: Math.round(world.y) });

    const drag = dragRef.current;
    if (!drag) return;

    if (drag.kind === 'pan') {
      const dx = (e.clientX - drag.startClientX) / editor.camera.zoom;
      const dy = (e.clientY - drag.startClientY) / editor.camera.zoom;
      editor.setCamera((prev) => ({
        ...prev,
        x: drag.startCamX - dx,
        y: drag.startCamY - dy,
      }));
      return;
    }

    if (!drag.hasSnapshot) {
      editor.pushUndoSnapshot();
      drag.hasSnapshot = true;
    }

    if (drag.mode === 'move') {
      const dx = drag.axis === 'y' ? 0 : world.x - drag.startWorldX;
      const dy = drag.axis === 'x' ? 0 : world.y - drag.startWorldY;
      const desiredWorld = {
        x: snap(drag.startWorldPos.x + dx),
        y: snap(drag.startWorldPos.y + dy),
      };
      const local = worldToLocalPosition(desiredWorld, drag.parentId, editor.activeScene.nodes);
      editor.updateNodeTransform(
        drag.nodeId,
        {
          position: {
            x: Math.round(local.x * 10) / 10,
            y: Math.round(local.y * 10) / 10,
          },
        },
        false
      );
    } else if (drag.mode === 'rotate') {
      const currAngle = (Math.atan2(world.y - drag.startWorldPos.y, world.x - drag.startWorldPos.x) * 180) / Math.PI;
      const nextRot = drag.startTransform.rotation + (currAngle - drag.startAngle);
      editor.updateNodeTransform(drag.nodeId, { rotation: Math.round(nextRot * 10) / 10 }, false);
    } else if (drag.mode === 'scale') {
      const dx = (world.x - drag.startWorldX) / 80;
      const dy = (world.y - drag.startWorldY) / 80;
      const sx = drag.axis === 'y' ? drag.startTransform.scale.x : Math.max(0.1, drag.startTransform.scale.x + dx);
      const sy = drag.axis === 'x' ? drag.startTransform.scale.y : Math.max(0.1, drag.startTransform.scale.y + (drag.axis === 'free' ? dx : dy));
      editor.updateNodeTransform(
        drag.nodeId,
        { scale: { x: Math.round(sx * 100) / 100, y: Math.round(sy * 100) / 100 } },
        false
      );
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    dragRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (isGameView) return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    editor.setCamera((prev) => ({
      ...prev,
      zoom: Math.max(0.2, Math.min(4, prev.zoom * factor)),
    }));
  };

  const handleDrop = (e: React.DragEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const assetId = e.dataTransfer.getData('application/x-nova-asset');
    if (!assetId) return;
    const world = screenToWorld(e.clientX, e.clientY);
    editor.addNode('Sprite2D', {
      parentId: editor.activeScene.nodes[0]?.id ?? null,
      assetId,
      x: snap(world.x),
      y: snap(world.y),
    });
    editor.notify('success', 'Sprite añadido desde Assets');
  };

  const quickTypes: NodeType[] = ['Node2D', 'Sprite2D', 'AnimatedSprite2D', 'RigidBody2D', 'StaticBody2D', 'Area2D', 'Camera2D', 'AudioPlayer2D'];

  return (
    <section className="h-full bg-[#0f0f13] flex flex-col min-w-0 select-none">
      {/* Center Workspace Tabs + Viewport Toolbar */}
      <div className="h-8 px-2 bg-[#1a1a22] border-b border-[#2a2a38] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-0.5 h-full">
          <button
            type="button"
            onClick={() => editor.setCenterTab('scene')}
            className={`h-full px-2.5 text-xs font-medium flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap ${
              editor.centerTab === 'scene'
                ? 'border-violet-500 text-white bg-[#14141c]'
                : 'border-transparent text-[#9898ab] hover:text-white'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            Scene
          </button>
          <button
            type="button"
            onClick={() => editor.setCenterTab('game')}
            className={`h-full px-2.5 text-xs font-medium flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap ${
              editor.centerTab === 'game'
                ? 'border-violet-500 text-white bg-[#14141c]'
                : 'border-transparent text-[#9898ab] hover:text-white'
            }`}
          >
            <Gamepad2 className="w-3.5 h-3.5" />
            Game
          </button>
          <button
            type="button"
            onClick={() => editor.setCenterTab('scripts')}
            className={`h-full px-2.5 text-xs font-medium flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap ${
              editor.centerTab === 'scripts'
                ? 'border-violet-500 text-white bg-[#14141c]'
                : 'border-transparent text-[#9898ab] hover:text-white'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            Scripts
          </button>
        </div>

        {/* Scene toolbar */}
        {!isScriptsView && (
          <div className="flex items-center gap-1 overflow-x-auto">
            {!isGameView && (
              <>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowQuickCreate((v) => !v)}
                    title="Crear objeto en centro"
                    className="h-6 px-2 text-[11px] bg-[#242434] hover:bg-violet-600 text-[#dedeea] hover:text-white rounded flex items-center gap-1 transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-3 h-3" />
                    <span className="hidden sm:inline">Objeto</span>
                  </button>
                  {showQuickCreate && (
                    <div className="absolute right-0 top-full mt-1 w-44 bg-[#1c1c26] border border-[#343448] rounded-md shadow-2xl py-1 z-50 animate-nova-in">
                      {quickTypes.map((nt) => (
                        <button
                          key={nt}
                          type="button"
                          onClick={() => {
                            editor.addNode(nt, {
                              parentId: editor.activeScene.nodes[0]?.id ?? null,
                              x: Math.round(editor.camera.x),
                              y: Math.round(editor.camera.y),
                            });
                            setShowQuickCreate(false);
                          }}
                          className="w-full px-3 py-1.5 text-left text-xs text-[#d6d6e4] hover:bg-violet-600/25 hover:text-white"
                        >
                          {nt}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => editor.setShowGrid(!editor.showGrid)}
                  title="Mostrar/ocultar cuadrícula"
                  className={`p-1 rounded transition-colors ${
                    editor.showGrid ? 'bg-violet-500/20 text-violet-300' : 'text-[#84849b] hover:text-white'
                  }`}
                >
                  <Grid3X3 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => editor.setShowGuides(!editor.showGuides)}
                  title="Mostrar/ocultar ejes"
                  className={`p-1 rounded transition-colors ${
                    editor.showGuides ? 'bg-violet-500/20 text-violet-300' : 'text-[#84849b] hover:text-white'
                  }`}
                >
                  <Crosshair className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => editor.setShowColliders(!editor.showColliders)}
                  title="Mostrar/ocultar colisionadores"
                  className={`p-1 rounded transition-colors ${
                    editor.showColliders ? 'bg-violet-500/20 text-violet-300' : 'text-[#84849b] hover:text-white'
                  }`}
                >
                  <Shield className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => editor.setSnapToGrid(!editor.snapToGrid)}
                  title="Ajustar a cuadrícula (Snap)"
                  className={`p-1 rounded transition-colors ${
                    editor.snapToGrid ? 'bg-violet-500/20 text-violet-300' : 'text-[#84849b] hover:text-white'
                  }`}
                >
                  <Magnet className="w-3.5 h-3.5" />
                </button>
                <div className="w-[1px] h-4 bg-[#2e2e40] mx-0.5" />
                <button
                  type="button"
                  onClick={() => editor.setCamera((c) => ({ ...c, zoom: Math.max(0.2, c.zoom * 0.85) }))}
                  title="Alejar"
                  className="p-1 text-[#9898ab] hover:text-white rounded"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="text-[11px] font-mono tabular-nums text-[#b4b4c9] w-10 text-center">
                  {Math.round(editor.camera.zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => editor.setCamera((c) => ({ ...c, zoom: Math.min(4, c.zoom * 1.18) }))}
                  title="Acercar"
                  className="p-1 text-[#9898ab] hover:text-white rounded"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => editor.setCamera({ x: 0, y: 0, zoom: 1 })}
                  title="Restablecer cámara (F)"
                  className="p-1 text-[#9898ab] hover:text-white rounded"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Main Content */}
      {isScriptsView ? (
        <div className="flex-1 min-h-0">
          <ScriptEditorView />
        </div>
      ) : (
        <div ref={containerRef} className="flex-1 min-h-0 relative overflow-hidden">
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onWheel={handleWheel}
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
            onContextMenu={(e) => e.preventDefault()}
            className="w-full h-full block cursor-crosshair"
          />

          {/* Compact non-intrusive HUD coordinates overlay */}
          <div className="pointer-events-none absolute bottom-2 left-2.5 px-2 py-1 rounded bg-[#14141c]/85 border border-[#2c2c3c] text-[11px] font-mono tabular-nums text-[#a6a6bd] flex items-center gap-2">
            <span>X {editor.cursorWorld.x}</span>
            <span className="text-[#4a4a60]">·</span>
            <span>Y {editor.cursorWorld.y}</span>
            {isGameView && (
              <>
                <span className="text-[#4a4a60]">·</span>
                <span className="font-sans text-[#c4b5fd]">
                  {editor.playState === 'playing'
                    ? 'Vista previa activa (A/D o flechas)'
                    : editor.playState === 'paused'
                      ? 'En pausa'
                      : 'Pulsa Play para probar física y movimiento'}
                </span>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
