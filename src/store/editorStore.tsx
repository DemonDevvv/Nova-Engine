import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  createComponent,
  createDefaultProject,
  createEmptyScene,
  createNode,
  createVisualNodeFromTemplate,
} from '../core/factories';
import {
  applyAnimationAtTime,
  cloneSubtree,
  collectSceneAssetRefs,
  createId,
  getDescendantIds,
} from '../core/sceneUtils';
import type {
  AnimatableProperty,
  AnimationClip,
  AnimationKeyframe,
  AssetItem,
  BottomTab,
  CenterTab,
  ComponentData,
  ComponentType,
  ConsoleEntry,
  EditMode,
  NodeType,
  OutputEntry,
  PlayState,
  ProjectData,
  ProjectSettings,
  SceneData,
  SceneNode,
  ScriptFile,
  ToastNotification,
  Transform2D,
  ViewportCamera,
  VisualScriptEdge,
  VisualScriptGraph,
  VisualScriptNode,
} from '../core/types';
import { WebPreviewRuntime } from '../core/webPreviewRuntime';
import { validateVisualScriptEdge } from '../core/visualGraphValidation';
import { triggerJsonDownload, webStorageAdapter } from '../core/webStorage';

const MAX_HISTORY = 50;

export type ActiveModal =
  | null
  | 'new-project'
  | 'scenes'
  | 'settings'
  | 'shortcuts'
  | 'about'
  | 'custom-component';

interface EditorContextValue {
  project: ProjectData;
  activeScene: SceneData;
  displayScene: SceneData;
  selectedNodeIds: string[];
  primarySelectedNode: SceneNode | null;
  editMode: EditMode;
  playState: PlayState;
  centerTab: CenterTab;
  bottomTab: BottomTab;
  showGrid: boolean;
  showGuides: boolean;
  snapToGrid: boolean;
  showColliders: boolean;
  camera: ViewportCamera;
  isDirty: boolean;
  lastSavedAt: string | null;
  canUndo: boolean;
  canRedo: boolean;
  consoleEntries: ConsoleEntry[];
  outputEntries: OutputEntry[];
  toasts: ToastNotification[];
  activeModal: ActiveModal;
  activeScriptId: string | null;
  activeGraphId: string | null;
  activeClipId: string | null;
  animTime: number;
  animPlaying: boolean;
  bottomOpen: boolean;
  cursorWorld: { x: number; y: number };

  setEditMode: (mode: EditMode) => void;
  setCenterTab: (tab: CenterTab) => void;
  setBottomTab: (tab: BottomTab) => void;
  setBottomOpen: (open: boolean) => void;
  setShowGrid: (v: boolean) => void;
  setShowGuides: (v: boolean) => void;
  setSnapToGrid: (v: boolean) => void;
  setShowColliders: (v: boolean) => void;
  setCamera: React.Dispatch<React.SetStateAction<ViewportCamera>>;
  setActiveModal: (modal: ActiveModal) => void;
  setActiveScriptId: (id: string | null) => void;
  setActiveGraphId: (id: string | null) => void;
  setActiveClipId: (id: string | null) => void;
  setAnimTime: (t: number) => void;
  setAnimPlaying: (p: boolean) => void;
  setCursorWorld: (pos: { x: number; y: number }) => void;

  logConsole: (level: ConsoleEntry['level'], source: string, message: string) => void;
  logOutput: (message: string) => void;
  clearConsole: () => void;
  clearOutput: () => void;
  notify: (kind: ToastNotification['kind'], message: string) => void;
  dismissToast: (id: string) => void;

  undo: () => void;
  redo: () => void;
  saveProjectLocal: (silent?: boolean) => Promise<void>;
  exportProjectJson: () => void;
  exportActiveSceneJson: () => void;
  importProjectFromFile: (file: File) => Promise<void>;
  createNewProject: (name: string) => void;
  updateProjectSettings: (patch: Partial<ProjectSettings>, newName?: string) => void;

  // Scene operations
  createScene: (name: string) => void;
  loadScene: (sceneId: string) => void;
  duplicateScene: (sceneId: string) => void;
  renameScene: (sceneId: string, name: string) => void;
  deleteScene: (sceneId: string) => void;
  updateSceneBg: (color: string) => void;

  // Play / Pause / Stop
  play: () => void;
  pause: () => void;
  stop: () => void;

  // Selection & Node operations
  selectNodes: (ids: string[], mode?: 'replace' | 'toggle' | 'add') => void;
  addNode: (type: NodeType, options?: { parentId?: string | null; name?: string; x?: number; y?: number; assetId?: string | null }) => SceneNode;
  deleteNodes: (ids: string[]) => void;
  duplicateNodes: (ids: string[]) => void;
  renameNode: (id: string, name: string) => void;
  toggleNodeVisible: (id: string) => void;
  toggleNodeLocked: (id: string) => void;
  toggleNodeExpanded: (id: string) => void;
  reparentNode: (nodeId: string, newParentId: string | null) => void;
  updateNodeTransform: (id: string, patch: Partial<Transform2D>, recordHistory?: boolean) => void;
  updateNodesTransformBatch: (updates: Array<{ id: string; transform: Transform2D }>, recordHistory?: boolean) => void;
  pushUndoSnapshot: () => void;

  // Components
  addComponentToNode: (nodeId: string, type: ComponentType, customName?: string) => void;
  removeComponentFromNode: (nodeId: string, componentId: string) => void;
  updateComponentProps: (nodeId: string, componentId: string, updater: (comp: ComponentData) => ComponentData) => void;
  toggleComponentEnabled: (nodeId: string, componentId: string) => void;

  // Assets
  importAssets: (files: FileList | File[], folderId: string | null) => Promise<void>;
  createAssetFolder: (name: string, parentId: string | null) => void;
  renameAssetFolder: (id: string, name: string) => void;
  deleteAssetFolder: (id: string) => void;
  deleteAsset: (id: string) => void;
  moveAssetToFolder: (assetId: string, folderId: string | null) => void;

  // Scripts
  createScript: (name: string, language: 'luau' | 'lua') => void;
  updateScriptContent: (id: string, content: string) => void;
  renameScript: (id: string, name: string) => void;
  deleteScript: (id: string) => void;
  attachScriptToSelected: (scriptId: string) => void;

  // Visual Scripting
  createVisualGraph: (name: string) => void;
  deleteVisualGraph: (id: string) => void;
  addVisualNode: (graphId: string, kind: string, x?: number, y?: number) => void;
  updateVisualNode: (graphId: string, nodeId: string, patch: Partial<VisualScriptNode>) => void;
  deleteVisualNode: (graphId: string, nodeId: string) => void;
  connectVisualPorts: (graphId: string, edge: Omit<VisualScriptEdge, 'id'>) => void;
  deleteVisualEdge: (graphId: string, edgeId: string) => void;

  // Animations
  createAnimationClip: (name: string) => void;
  updateAnimationClip: (clipId: string, patch: Partial<AnimationClip>) => void;
  deleteAnimationClip: (clipId: string) => void;
  addAnimationTrack: (clipId: string, nodeId: string, property: AnimatableProperty) => void;
  deleteAnimationTrack: (clipId: string, trackId: string) => void;
  upsertKeyframe: (clipId: string, trackId: string, time: number, value: number | boolean, easing?: AnimationKeyframe['easing']) => void;
  deleteKeyframe: (clipId: string, trackId: string, keyframeId: string) => void;
}

const EditorContext = createContext<EditorContextValue | null>(null);

function nowTimeStr(): string {
  const d = new Date();
  return d.toLocaleTimeString('es-ES', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export const EditorProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [project, setProject] = useState<ProjectData>(() => createDefaultProject('ProyectoDemo2D'));
  const [hydrated, setHydrated] = useState(false);

  const [selectedNodeIds, setSelectedNodeIds] = useState<string[]>([]);
  const [editMode, setEditMode] = useState<EditMode>('select');
  const [playState, setPlayState] = useState<PlayState>('stopped');
  const [centerTab, setCenterTab] = useState<CenterTab>('scene');
  const [bottomTab, setBottomTab] = useState<BottomTab>('assets');
  const [bottomOpen, setBottomOpen] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const [showGuides, setShowGuides] = useState(true);
  const [snapToGrid, setSnapToGrid] = useState(false);
  const [showColliders, setShowColliders] = useState(true);
  const [camera, setCamera] = useState<ViewportCamera>({ x: 0, y: 0, zoom: 1 });
  const [cursorWorld, setCursorWorld] = useState({ x: 0, y: 0 });

  const [isDirty, setIsDirty] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [activeScriptId, setActiveScriptId] = useState<string | null>(null);
  const [activeGraphId, setActiveGraphId] = useState<string | null>(null);
  const [activeClipId, setActiveClipId] = useState<string | null>(null);
  const [animTime, setAnimTime] = useState(0);
  const [animPlaying, setAnimPlaying] = useState(false);

  const [historyPast, setHistoryPast] = useState<ProjectData[]>([]);
  const [historyFuture, setHistoryFuture] = useState<ProjectData[]>([]);

  const [consoleEntries, setConsoleEntries] = useState<ConsoleEntry[]>([
    {
      id: createId('log'),
      level: 'info',
      source: 'Editor',
      message: 'Nova Engine (prototipo web) iniciado. Backend actual: React + Canvas 2D + localStorage.',
      timestamp: nowTimeStr(),
    },
    {
      id: createId('log'),
      level: 'warn',
      source: 'Scripting',
      message: 'El editor Luau/Lua incluye resaltado y análisis estático; el runtime Luau aún no se ejecuta en el navegador.',
      timestamp: nowTimeStr(),
    },
  ]);
  const [outputEntries, setOutputEntries] = useState<OutputEntry[]>([
    { id: createId('out'), timestamp: nowTimeStr(), message: 'Espacio de trabajo listo. Usa Archivo -> Exportar JSON para respaldar el proyecto.' },
  ]);
  const [toasts, setToasts] = useState<ToastNotification[]>([]);

  // Runtime preview state
  const runtimeRef = useRef(new WebPreviewRuntime());
  const pressedKeysRef = useRef<Set<string>>(new Set());
  const [runtimeScene, setRuntimeScene] = useState<SceneData | null>(null);

  const projectRef = useRef(project);
  projectRef.current = project;

  const logConsole = useCallback((level: ConsoleEntry['level'], source: string, message: string) => {
    setConsoleEntries((prev) => [
      ...prev.slice(-199),
      { id: createId('log'), level, source, message, timestamp: nowTimeStr() },
    ]);
  }, []);

  const logOutput = useCallback((message: string) => {
    setOutputEntries((prev) => [...prev.slice(-149), { id: createId('out'), timestamp: nowTimeStr(), message }]);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((kind: ToastNotification['kind'], message: string) => {
    const id = createId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, kind, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  // Load saved project from localStorage once on mount
  useEffect(() => {
    let mounted = true;
    webStorageAdapter.loadProject().then((loaded) => {
      if (!mounted) return;
      if (loaded) {
        setProject(loaded);
        setSnapToGrid(loaded.settings.snapToGrid);
        const firstScene = loaded.scenes.find((s) => s.id === loaded.activeSceneId) ?? loaded.scenes[0];
        const firstSelect = firstScene.nodes.find((n) => n.name === 'Player') ?? firstScene.nodes[0];
        if (firstSelect) setSelectedNodeIds([firstSelect.id]);
        setActiveScriptId(loaded.scripts[0]?.id ?? null);
        setActiveGraphId(loaded.visualGraphs[0]?.id ?? null);
        setActiveClipId(loaded.animations[0]?.id ?? null);
        setLastSavedAt(nowTimeStr());
        logOutput(`Proyecto "${loaded.name}" cargado desde almacenamiento local.`);
      } else {
        const init = projectRef.current;
        const sc = init.scenes[0];
        const player = sc.nodes.find((n) => n.name === 'Player') ?? sc.nodes[0];
        if (player) setSelectedNodeIds([player.id]);
        setActiveScriptId(init.scripts[0]?.id ?? null);
        setActiveGraphId(init.visualGraphs[0]?.id ?? null);
        setActiveClipId(init.animations[0]?.id ?? null);
      }
      setHydrated(true);
    });
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keyboard tracking for web preview runtime
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => pressedKeysRef.current.add(e.key);
    const onUp = (e: KeyboardEvent) => pressedKeysRef.current.delete(e.key);
    const onBlur = () => pressedKeysRef.current.clear();
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  const activeScene = useMemo(() => {
    return project.scenes.find((s) => s.id === project.activeSceneId) ?? project.scenes[0];
  }, [project]);

  const activeClip = useMemo(() => {
    return project.animations.find((c) => c.id === activeClipId) ?? null;
  }, [project.animations, activeClipId]);

  // Display scene: runtime snapshot when playing/paused, or timeline preview when scrubbing/playing anim
  const displayScene = useMemo(() => {
    if (playState !== 'stopped' && runtimeScene) {
      return runtimeScene;
    }
    if (bottomOpen && bottomTab === 'animation' && activeClip && (animPlaying || animTime > 0)) {
      return {
        ...activeScene,
        nodes: applyAnimationAtTime(activeScene.nodes, activeClip, animTime),
      };
    }
    return activeScene;
  }, [playState, runtimeScene, bottomOpen, bottomTab, activeClip, animPlaying, animTime, activeScene]);

  // Runtime loop when Play is active
  useEffect(() => {
    if (playState !== 'playing') return;
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      setRuntimeScene((prev) => {
        const base = prev ?? activeScene;
        const result = runtimeRef.current.step(
          base,
          dt,
          pressedKeysRef.current,
          projectRef.current.settings.gravityY
        );
        if (result.events.length > 0) {
          result.events.forEach((ev) => logConsole(ev.level, ev.source, ev.message));
        }
        return result.scene;
      });

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [playState, activeScene, logConsole]);

  // Animation timeline playback loop
  useEffect(() => {
    if (!animPlaying || !activeClip) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setAnimTime((prev) => {
        const next = prev + dt;
        if (next >= activeClip.duration) {
          if (activeClip.loop) return next % activeClip.duration;
          setAnimPlaying(false);
          return activeClip.duration;
        }
        return next;
      });
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [animPlaying, activeClip]);

  const primarySelectedNode = useMemo(() => {
    if (selectedNodeIds.length === 0) return null;
    return activeScene.nodes.find((n) => n.id === selectedNodeIds[0]) ?? null;
  }, [activeScene.nodes, selectedNodeIds]);

  const pushUndoSnapshot = useCallback(() => {
    setHistoryPast((prev) => [...prev.slice(-(MAX_HISTORY - 1)), projectRef.current]);
    setHistoryFuture([]);
  }, []);

  const commitProject = useCallback(
    (updater: (prev: ProjectData) => ProjectData, recordHistory = true) => {
      setProject((prev) => {
        if (recordHistory) {
          setHistoryPast((hp) => [...hp.slice(-(MAX_HISTORY - 1)), prev]);
          setHistoryFuture([]);
        }
        const next = updater(prev);
        return {
          ...next,
          updatedAt: new Date().toISOString(),
        };
      });
      setIsDirty(true);
    },
    []
  );

  const commitActiveScene = useCallback(
    (updater: (scene: SceneData) => SceneData, recordHistory = true) => {
      commitProject((prev) => {
        const scenes = prev.scenes.map((s) => {
          if (s.id !== prev.activeSceneId) return s;
          const updated = updater(s);
          return {
            ...updated,
            assetRefs: collectSceneAssetRefs(updated),
            updatedAt: new Date().toISOString(),
          };
        });
        return { ...prev, scenes };
      }, recordHistory);
    },
    [commitProject]
  );

  const undo = useCallback(() => {
    if (historyPast.length === 0) return;
    const previous = historyPast[historyPast.length - 1];
    setHistoryPast((prev) => prev.slice(0, -1));
    setHistoryFuture((prev) => [projectRef.current, ...prev.slice(0, MAX_HISTORY - 1)]);
    setProject(previous);
    setIsDirty(true);
    notify('info', 'Deshacer aplicado');
  }, [historyPast, notify]);

  const redo = useCallback(() => {
    if (historyFuture.length === 0) return;
    const next = historyFuture[0];
    setHistoryFuture((prev) => prev.slice(1));
    setHistoryPast((prev) => [...prev.slice(-(MAX_HISTORY - 1)), projectRef.current]);
    setProject(next);
    setIsDirty(true);
    notify('info', 'Rehacer aplicado');
  }, [historyFuture, notify]);

  const saveProjectLocal = useCallback(
    async (silent = false) => {
      try {
        await webStorageAdapter.saveProject(projectRef.current);
        setIsDirty(false);
        setLastSavedAt(nowTimeStr());
        if (!silent) {
          logOutput(`Proyecto "${projectRef.current.name}" guardado localmente.`);
          notify('success', 'Proyecto guardado localmente');
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Error al guardar proyecto.';
        logConsole('error', 'Almacenamiento', msg);
        notify('error', msg);
      }
    },
    [logConsole, logOutput, notify]
  );

  // Debounced autosave
  useEffect(() => {
    if (!hydrated || !isDirty || playState !== 'stopped') return;
    const timer = window.setTimeout(() => {
      saveProjectLocal(true);
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [hydrated, isDirty, playState, project, saveProjectLocal]);

  const exportProjectJson = useCallback(() => {
    const json = webStorageAdapter.exportProjectJson(projectRef.current);
    const filename = `${projectRef.current.name.replace(/[^a-z0-9_-]/gi, '_').toLowerCase()}.nova.json`;
    triggerJsonDownload(filename, json);
    logOutput(`Proyecto exportado a ${filename}`);
    notify('success', `Exportado ${filename}`);
  }, [logOutput, notify]);

  const exportActiveSceneJson = useCallback(() => {
    const sc = projectRef.current.scenes.find((s) => s.id === projectRef.current.activeSceneId);
    if (!sc) return;
    const json = webStorageAdapter.exportSceneJson(sc);
    const filename = `${sc.name.replace(/[^a-z0-9_-]/gi, '_').toLowerCase()}.scene.json`;
    triggerJsonDownload(filename, json);
    logOutput(`Escena exportada a ${filename}`);
    notify('success', `Escena exportada: ${filename}`);
  }, [logOutput, notify]);

  const importProjectFromFile = useCallback(
    async (file: File) => {
      try {
        const raw = await file.text();
        const loaded = webStorageAdapter.importProjectJson(raw);
        pushUndoSnapshot();
        setProject(loaded);
        setPlayState('stopped');
        setRuntimeScene(null);
        setSnapToGrid(loaded.settings.snapToGrid);
        const sc = loaded.scenes.find((s) => s.id === loaded.activeSceneId) ?? loaded.scenes[0];
        setSelectedNodeIds(sc.nodes[0] ? [sc.nodes[0].id] : []);
        setActiveScriptId(loaded.scripts[0]?.id ?? null);
        setActiveGraphId(loaded.visualGraphs[0]?.id ?? null);
        setActiveClipId(loaded.animations[0]?.id ?? null);
        setIsDirty(true);
        logOutput(`Proyecto importado desde "${file.name}".`);
        notify('success', `Proyecto "${loaded.name}" importado`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Archivo JSON inválido.';
        logConsole('error', 'Importación', msg);
        notify('error', msg);
      }
    },
    [logConsole, logOutput, notify, pushUndoSnapshot]
  );

  const createNewProject = useCallback(
    (name: string) => {
      const clean = name.trim() || 'NuevoProyecto';
      const next = createDefaultProject(clean);
      pushUndoSnapshot();
      setProject(next);
      setPlayState('stopped');
      setRuntimeScene(null);
      setAnimPlaying(false);
      setAnimTime(0);
      const sc = next.scenes[0];
      const player = sc.nodes.find((n) => n.name === 'Player') ?? sc.nodes[0];
      setSelectedNodeIds(player ? [player.id] : []);
      setActiveScriptId(next.scripts[0]?.id ?? null);
      setActiveGraphId(next.visualGraphs[0]?.id ?? null);
      setActiveClipId(next.animations[0]?.id ?? null);
      setCamera({ x: 0, y: 0, zoom: 1 });
      setIsDirty(true);
      logOutput(`Nuevo proyecto "${clean}" creado.`);
      notify('success', `Proyecto "${clean}" creado`);
    },
    [logOutput, notify, pushUndoSnapshot]
  );

  const updateProjectSettings = useCallback(
    (patch: Partial<ProjectSettings>, newName?: string) => {
      commitProject((prev) => ({
        ...prev,
        name: newName && newName.trim() ? newName.trim() : prev.name,
        settings: { ...prev.settings, ...patch },
      }));
      if (typeof patch.snapToGrid === 'boolean') setSnapToGrid(patch.snapToGrid);
      notify('success', 'Ajustes del proyecto actualizados');
    },
    [commitProject, notify]
  );

  // Scene CRUD
  const createScene = useCallback(
    (name: string) => {
      const scene = createEmptyScene(name.trim() || `Escena_${projectRef.current.scenes.length + 1}`);
      commitProject((prev) => ({
        ...prev,
        scenes: [...prev.scenes, scene],
        activeSceneId: scene.id,
      }));
      setPlayState('stopped');
      setRuntimeScene(null);
      setSelectedNodeIds(scene.nodes[0] ? [scene.nodes[0].id] : []);
      logOutput(`Escena "${scene.name}" creada.`);
      notify('success', `Escena "${scene.name}" creada`);
    },
    [commitProject, logOutput, notify]
  );

  const loadScene = useCallback(
    (sceneId: string) => {
      const target = projectRef.current.scenes.find((s) => s.id === sceneId);
      if (!target) return;
      setPlayState('stopped');
      setRuntimeScene(null);
      setAnimPlaying(false);
      setAnimTime(0);
      setProject((prev) => ({ ...prev, activeSceneId: sceneId }));
      setSelectedNodeIds(target.nodes[0] ? [target.nodes[0].id] : []);
      logOutput(`Escena "${target.name}" cargada.`);
      notify('info', `Escena activa: ${target.name}`);
    },
    [logOutput, notify]
  );

  const duplicateScene = useCallback(
    (sceneId: string) => {
      const orig = projectRef.current.scenes.find((s) => s.id === sceneId);
      if (!orig) return;
      const now = new Date().toISOString();
      const idMap = new Map<string, string>();
      orig.nodes.forEach((n) => idMap.set(n.id, createId('node')));
      const copy: SceneData = {
        ...orig,
        id: createId('scene'),
        name: `${orig.name} Copia`,
        createdAt: now,
        updatedAt: now,
        nodes: orig.nodes.map((n) => ({
          ...JSON.parse(JSON.stringify(n)),
          id: idMap.get(n.id)!,
          parentId: n.parentId ? idMap.get(n.parentId) ?? null : null,
          components: n.components.map((c) => ({ ...JSON.parse(JSON.stringify(c)), id: createId('cmp') })),
        })),
      };
      commitProject((prev) => ({ ...prev, scenes: [...prev.scenes, copy], activeSceneId: copy.id }));
      setSelectedNodeIds(copy.nodes[0] ? [copy.nodes[0].id] : []);
      notify('success', `Escena duplicada: ${copy.name}`);
    },
    [commitProject, notify]
  );

  const renameScene = useCallback(
    (sceneId: string, name: string) => {
      const clean = name.trim();
      if (!clean) return;
      commitProject((prev) => ({
        ...prev,
        scenes: prev.scenes.map((s) => (s.id === sceneId ? { ...s, name: clean, updatedAt: new Date().toISOString() } : s)),
      }));
    },
    [commitProject]
  );

  const deleteScene = useCallback(
    (sceneId: string) => {
      if (projectRef.current.scenes.length <= 1) {
        notify('warn', 'El proyecto debe conservar al menos una escena.');
        return;
      }
      commitProject((prev) => {
        const remaining = prev.scenes.filter((s) => s.id !== sceneId);
        const nextActive = prev.activeSceneId === sceneId ? remaining[0].id : prev.activeSceneId;
        return { ...prev, scenes: remaining, activeSceneId: nextActive };
      });
      notify('info', 'Escena eliminada');
    },
    [commitProject, notify]
  );

  const updateSceneBg = useCallback(
    (color: string) => {
      commitActiveScene((s) => ({ ...s, backgroundColor: color }), false);
    },
    [commitActiveScene]
  );

  // Play / Pause / Stop
  const play = useCallback(() => {
    if (playState === 'paused') {
      setPlayState('playing');
      logConsole('info', 'Vista Previa', 'Ejecución reanudada.');
      return;
    }
    setAnimPlaying(false);
    runtimeRef.current.reset();
    setRuntimeScene(JSON.parse(JSON.stringify(activeScene)));
    setPlayState('playing');
    setCenterTab('game');
    logConsole('info', 'Vista Previa', 'Vista previa web iniciada (gravedad básica y flechas/A-D en nodos con Script).');
    notify('info', 'Vista previa iniciada');
  }, [activeScene, logConsole, notify, playState]);

  const pause = useCallback(() => {
    if (playState === 'playing') {
      setPlayState('paused');
      logConsole('info', 'Vista Previa', 'Ejecución en pausa.');
    }
  }, [logConsole, playState]);

  const stop = useCallback(() => {
    if (playState !== 'stopped') {
      setPlayState('stopped');
      setRuntimeScene(null);
      runtimeRef.current.reset();
      setCenterTab('scene');
      logConsole('info', 'Vista Previa', 'Ejecución detenida; escena restaurada.');
    }
  }, [logConsole, playState]);

  // Selection & Nodes
  const selectNodes = useCallback((ids: string[], mode: 'replace' | 'toggle' | 'add' = 'replace') => {
    setSelectedNodeIds((prev) => {
      if (mode === 'replace') return Array.from(new Set(ids));
      if (mode === 'add') return Array.from(new Set([...prev, ...ids]));
      const next = new Set(prev);
      for (const id of ids) {
        if (next.has(id)) next.delete(id);
        else next.add(id);
      }
      return Array.from(next);
    });
  }, []);

  const addNode = useCallback(
    (
      type: NodeType,
      options: { parentId?: string | null; name?: string; x?: number; y?: number; assetId?: string | null } = {}
    ) => {
      const siblingCount = activeScene.nodes.filter((n) => n.parentId === (options.parentId ?? null)).length;
      const existingNames = new Set(activeScene.nodes.map((n) => n.name));
      let baseName = options.name ?? type;
      if (options.assetId) {
        const asset = projectRef.current.assets.find((a) => a.id === options.assetId);
        if (asset) baseName = asset.name.replace(/\.[^.]+$/, '');
      }
      let finalName = baseName;
      let idx = 1;
      while (existingNames.has(finalName)) {
        finalName = `${baseName}${idx}`;
        idx++;
      }

      const node = createNode(type, {
        name: finalName,
        parentId: options.parentId ?? null,
        order: siblingCount,
        x: options.x ?? 0,
        y: options.y ?? 0,
        assetId: options.assetId ?? null,
      });

      if (options.assetId) {
        const asset = projectRef.current.assets.find((a) => a.id === options.assetId);
        const sprite = node.components.find((c) => c.type === 'SpriteRenderer');
        if (asset && sprite && sprite.type === 'SpriteRenderer') {
          const maxDim = 180;
          const ratio = Math.min(1, maxDim / Math.max(asset.width, asset.height));
          sprite.props.width = Math.max(24, Math.round(asset.width * ratio));
          sprite.props.height = Math.max(24, Math.round(asset.height * ratio));
        }
      }

      commitActiveScene((scene) => {
        const nodes = scene.nodes.map((n) =>
          n.id === options.parentId ? { ...n, expanded: true } : n
        );
        return { ...scene, nodes: [...nodes, node] };
      });
      setSelectedNodeIds([node.id]);
      logOutput(`Objeto creado: ${node.name} (${node.type})`);
      return node;
    },
    [activeScene.nodes, commitActiveScene, logOutput]
  );

  const deleteNodes = useCallback(
    (ids: string[]) => {
      if (ids.length === 0) return;
      const toRemove = new Set<string>(ids);
      for (const id of ids) {
        getDescendantIds(id, activeScene.nodes).forEach((d) => toRemove.add(d));
      }
      commitActiveScene((scene) => ({
        ...scene,
        nodes: scene.nodes.filter((n) => !toRemove.has(n.id)),
      }));
      setSelectedNodeIds((prev) => prev.filter((id) => !toRemove.has(id)));
      notify('info', `${toRemove.size} objeto${toRemove.size === 1 ? '' : 's'} eliminado${toRemove.size === 1 ? '' : 's'}`);
    },
    [activeScene.nodes, commitActiveScene, notify]
  );

  const duplicateNodes = useCallback(
    (ids: string[]) => {
      if (ids.length === 0) return;
      const selectedSet = new Set(ids);
      const topIds = ids.filter((id) => {
        const n = activeScene.nodes.find((x) => x.id === id);
        if (!n) return false;
        let curr = n.parentId;
        while (curr) {
          if (selectedSet.has(curr)) return false;
          const p = activeScene.nodes.find((x) => x.id === curr);
          curr = p?.parentId ?? null;
        }
        return true;
      });

      const created: SceneNode[] = [];
      const newSelection: string[] = [];
      for (const id of topIds) {
        const { clones, newRootId } = cloneSubtree(id, activeScene.nodes);
        created.push(...clones);
        if (newRootId) newSelection.push(newRootId);
      }
      if (created.length === 0) return;

      commitActiveScene((scene) => ({
        ...scene,
        nodes: [...scene.nodes, ...created],
      }));
      setSelectedNodeIds(newSelection);
      notify('success', `${newSelection.length} objeto${newSelection.length === 1 ? '' : 's'} duplicado${newSelection.length === 1 ? '' : 's'}`);
    },
    [activeScene.nodes, commitActiveScene, notify]
  );

  const renameNode = useCallback(
    (id: string, name: string) => {
      const clean = name.trim();
      if (!clean) return;
      commitActiveScene((scene) => ({
        ...scene,
        nodes: scene.nodes.map((n) => (n.id === id ? { ...n, name: clean } : n)),
      }));
    },
    [commitActiveScene]
  );

  const toggleNodeVisible = useCallback(
    (id: string) => {
      commitActiveScene((scene) => ({
        ...scene,
        nodes: scene.nodes.map((n) => (n.id === id ? { ...n, visible: !n.visible } : n)),
      }));
    },
    [commitActiveScene]
  );

  const toggleNodeLocked = useCallback(
    (id: string) => {
      commitActiveScene((scene) => ({
        ...scene,
        nodes: scene.nodes.map((n) => (n.id === id ? { ...n, locked: !n.locked } : n)),
      }));
    },
    [commitActiveScene]
  );

  const toggleNodeExpanded = useCallback(
    (id: string) => {
      commitActiveScene(
        (scene) => ({
          ...scene,
          nodes: scene.nodes.map((n) => (n.id === id ? { ...n, expanded: !n.expanded } : n)),
        }),
        false
      );
    },
    [commitActiveScene]
  );

  const reparentNode = useCallback(
    (nodeId: string, newParentId: string | null) => {
      if (nodeId === newParentId) return;
      const descendants = getDescendantIds(nodeId, activeScene.nodes);
      if (newParentId && descendants.has(newParentId)) {
        notify('warn', 'No puedes mover un objeto dentro de uno de sus propios hijos.');
        return;
      }
      commitActiveScene((scene) => {
        const order = scene.nodes.filter((n) => n.parentId === newParentId).length;
        return {
          ...scene,
          nodes: scene.nodes.map((n) => {
            if (n.id === nodeId) return { ...n, parentId: newParentId, order };
            if (n.id === newParentId) return { ...n, expanded: true };
            return n;
          }),
        };
      });
    },
    [activeScene.nodes, commitActiveScene, notify]
  );

  const updateNodeTransform = useCallback(
    (id: string, patch: Partial<Transform2D>, recordHistory = true) => {
      commitActiveScene(
        (scene) => ({
          ...scene,
          nodes: scene.nodes.map((n) =>
            n.id === id
              ? {
                  ...n,
                  transform: {
                    position: patch.position ?? n.transform.position,
                    rotation: patch.rotation ?? n.transform.rotation,
                    scale: patch.scale ?? n.transform.scale,
                  },
                }
              : n
          ),
        }),
        recordHistory
      );
    },
    [commitActiveScene]
  );

  const updateNodesTransformBatch = useCallback(
    (updates: Array<{ id: string; transform: Transform2D }>, recordHistory = false) => {
      const map = new Map(updates.map((u) => [u.id, u.transform]));
      commitActiveScene(
        (scene) => ({
          ...scene,
          nodes: scene.nodes.map((n) => {
            const t = map.get(n.id);
            return t ? { ...n, transform: t } : n;
          }),
        }),
        recordHistory
      );
    },
    [commitActiveScene]
  );

  // Components
  const addComponentToNode = useCallback(
    (nodeId: string, type: ComponentType, customName?: string) => {
      const comp = createComponent(type, customName);
      commitActiveScene((scene) => ({
        ...scene,
        nodes: scene.nodes.map((n) => (n.id === nodeId ? { ...n, components: [...n.components, comp] } : n)),
      }));
      notify('success', `Componente ${type === 'Custom' ? customName || 'Custom' : type} añadido`);
    },
    [commitActiveScene, notify]
  );

  const removeComponentFromNode = useCallback(
    (nodeId: string, componentId: string) => {
      commitActiveScene((scene) => ({
        ...scene,
        nodes: scene.nodes.map((n) =>
          n.id === nodeId ? { ...n, components: n.components.filter((c) => c.id !== componentId) } : n
        ),
      }));
    },
    [commitActiveScene]
  );

  const updateComponentProps = useCallback(
    (nodeId: string, componentId: string, updater: (comp: ComponentData) => ComponentData) => {
      commitActiveScene((scene) => ({
        ...scene,
        nodes: scene.nodes.map((n) =>
          n.id === nodeId
            ? {
                ...n,
                components: n.components.map((c) => (c.id === componentId ? updater(c) : c)),
              }
            : n
        ),
      }));
    },
    [commitActiveScene]
  );

  const toggleComponentEnabled = useCallback(
    (nodeId: string, componentId: string) => {
      commitActiveScene((scene) => ({
        ...scene,
        nodes: scene.nodes.map((n) =>
          n.id === nodeId
            ? {
                ...n,
                components: n.components.map((c) => (c.id === componentId ? { ...c, enabled: !c.enabled } : c)),
              }
            : n
        ),
      }));
    },
    [commitActiveScene]
  );

  // Assets
  const importAssets = useCallback(
    async (files: FileList | File[], folderId: string | null) => {
      const list = Array.from(files).filter((f) => f.type.startsWith('image/'));
      if (list.length === 0) {
        notify('warn', 'Selecciona al menos un archivo de imagen (PNG, JPG, WebP, SVG, GIF).');
        return;
      }

      const imported: AssetItem[] = [];
      for (const file of list) {
        try {
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(new Error(`No se pudo leer ${file.name}`));
            reader.readAsDataURL(file);
          });
          const dims = await new Promise<{ width: number; height: number }>((resolve) => {
            const img = new Image();
            img.onload = () => resolve({ width: img.naturalWidth || 64, height: img.naturalHeight || 64 });
            img.onerror = () => resolve({ width: 64, height: 64 });
            img.src = dataUrl;
          });
          imported.push({
            id: createId('asset'),
            name: file.name,
            kind: 'image',
            folderId,
            mimeType: file.type || 'image/png',
            width: dims.width,
            height: dims.height,
            sizeBytes: file.size,
            dataUrl,
            importedAt: new Date().toISOString(),
          });
        } catch (err) {
          logConsole('error', 'Assets', err instanceof Error ? err.message : 'Error al importar imagen');
        }
      }

      if (imported.length > 0) {
        commitProject((prev) => ({
          ...prev,
          assets: [...prev.assets, ...imported],
        }));
        logOutput(`${imported.length} imagen${imported.length === 1 ? '' : 'es'} importada${imported.length === 1 ? '' : 's'}.`);
        notify('success', `${imported.length} recurso${imported.length === 1 ? '' : 's'} importado${imported.length === 1 ? '' : 's'}`);
      }
    },
    [commitProject, logConsole, logOutput, notify]
  );

  const createAssetFolder = useCallback(
    (name: string, parentId: string | null) => {
      const clean = name.trim();
      if (!clean) return;
      commitProject((prev) => ({
        ...prev,
        assetFolders: [...prev.assetFolders, { id: createId('fld'), name: clean, parentId }],
      }));
    },
    [commitProject]
  );

  const renameAssetFolder = useCallback(
    (id: string, name: string) => {
      const clean = name.trim();
      if (!clean) return;
      commitProject((prev) => ({
        ...prev,
        assetFolders: prev.assetFolders.map((f) => (f.id === id ? { ...f, name: clean } : f)),
      }));
    },
    [commitProject]
  );

  const deleteAssetFolder = useCallback(
    (id: string) => {
      commitProject((prev) => ({
        ...prev,
        assetFolders: prev.assetFolders.filter((f) => f.id !== id && f.parentId !== id),
        assets: prev.assets.map((a) => (a.folderId === id ? { ...a, folderId: null } : a)),
      }));
    },
    [commitProject]
  );

  const deleteAsset = useCallback(
    (id: string) => {
      commitProject((prev) => ({
        ...prev,
        assets: prev.assets.filter((a) => a.id !== id),
        scenes: prev.scenes.map((scene) => ({
          ...scene,
          assetRefs: scene.assetRefs.filter((r) => r !== id),
          nodes: scene.nodes.map((node) => ({
            ...node,
            components: node.components.map((comp) => {
              if (comp.type === 'SpriteRenderer' && comp.props.assetId === id) {
                return { ...comp, props: { ...comp.props, assetId: null } };
              }
              if (comp.type === 'AnimatedSprite' && comp.props.assetId === id) {
                return { ...comp, props: { ...comp.props, assetId: null } };
              }
              return comp;
            }),
          })),
        })),
      }));
      notify('info', 'Referencia de recurso eliminada');
    },
    [commitProject, notify]
  );

  const moveAssetToFolder = useCallback(
    (assetId: string, folderId: string | null) => {
      commitProject((prev) => ({
        ...prev,
        assets: prev.assets.map((a) => (a.id === assetId ? { ...a, folderId } : a)),
      }));
    },
    [commitProject]
  );

  // Scripts
  const createScript = useCallback(
    (name: string, language: 'luau' | 'lua') => {
      const ext = `.${language}`;
      const cleanBase = name.trim().replace(/\.(luau|lua)$/i, '') || 'NuevoScript';
      const moduleName = cleanBase.replace(/[^A-Za-z0-9_]/g, '_') || 'Script';
      const file: ScriptFile = {
        id: createId('script'),
        name: `${cleanBase}${ext}`,
        language,
        content: `local ${moduleName} = {}\n\nfunction ${moduleName}:on_ready()\n    -- Inicialización del nodo\nend\n\nfunction ${moduleName}:on_update(delta)\n    -- Actualización por frame\nend\n\nreturn ${moduleName}\n`,
        updatedAt: new Date().toISOString(),
      };
      commitProject((prev) => ({ ...prev, scripts: [...prev.scripts, file] }));
      setActiveScriptId(file.id);
      setCenterTab('scripts');
      notify('success', `Script ${file.name} creado`);
    },
    [commitProject, notify]
  );

  const updateScriptContent = useCallback(
    (id: string, content: string) => {
      commitProject(
        (prev) => ({
          ...prev,
          scripts: prev.scripts.map((s) => (s.id === id ? { ...s, content, updatedAt: new Date().toISOString() } : s)),
        }),
        false
      );
    },
    [commitProject]
  );

  const renameScript = useCallback(
    (id: string, name: string) => {
      const clean = name.trim();
      if (!clean) return;
      const lang: 'luau' | 'lua' = clean.toLowerCase().endsWith('.lua') ? 'lua' : 'luau';
      commitProject((prev) => ({
        ...prev,
        scripts: prev.scripts.map((s) => (s.id === id ? { ...s, name: clean, language: lang } : s)),
      }));
    },
    [commitProject]
  );

  const deleteScript = useCallback(
    (id: string) => {
      commitProject((prev) => ({
        ...prev,
        scripts: prev.scripts.filter((s) => s.id !== id),
        scenes: prev.scenes.map((sc) => ({
          ...sc,
          nodes: sc.nodes.map((n) => ({
            ...n,
            components: n.components.map((c) =>
              c.type === 'ScriptAttachment' && c.props.scriptId === id
                ? { ...c, props: { ...c.props, scriptId: null } }
                : c
            ),
          })),
        })),
      }));
      setActiveScriptId((prev) => (prev === id ? null : prev));
    },
    [commitProject]
  );

  const attachScriptToSelected = useCallback(
    (scriptId: string) => {
      const node = primarySelectedNode;
      if (!node) {
        notify('warn', 'Selecciona primero un objeto en la jerarquía.');
        return;
      }
      const existing = node.components.find((c) => c.type === 'ScriptAttachment');
      if (existing) {
        updateComponentProps(node.id, existing.id, (c) =>
          c.type === 'ScriptAttachment' ? { ...c, props: { ...c.props, scriptId } } : c
        );
      } else {
        const comp = createComponent('ScriptAttachment');
        if (comp.type === 'ScriptAttachment') comp.props.scriptId = scriptId;
        commitActiveScene((scene) => ({
          ...scene,
          nodes: scene.nodes.map((n) => (n.id === node.id ? { ...n, components: [...n.components, comp] } : n)),
        }));
      }
      notify('success', `Script vinculado a "${node.name}"`);
    },
    [commitActiveScene, notify, primarySelectedNode, updateComponentProps]
  );

  // Visual Scripting
  const createVisualGraph = useCallback(
    (name: string) => {
      const graph: VisualScriptGraph = {
        id: createId('vgraph'),
        name: name.trim() || `Grafo_${projectRef.current.visualGraphs.length + 1}`,
        targetNodeId: primarySelectedNode?.id ?? null,
        nodes: [createVisualNodeFromTemplate('event_ready', 80, 90)],
        edges: [],
      };
      commitProject((prev) => ({
        ...prev,
        visualGraphs: [...prev.visualGraphs, graph],
      }));
      setActiveGraphId(graph.id);
      notify('success', `Grafo "${graph.name}" creado`);
    },
    [commitProject, notify, primarySelectedNode]
  );

  const deleteVisualGraph = useCallback(
    (id: string) => {
      commitProject((prev) => ({
        ...prev,
        visualGraphs: prev.visualGraphs.filter((g) => g.id !== id),
      }));
      setActiveGraphId((prev) => (prev === id ? null : prev));
    },
    [commitProject]
  );

  const addVisualNode = useCallback(
    (graphId: string, kind: string, x = 220, y = 140) => {
      const node = createVisualNodeFromTemplate(kind, x, y);
      commitProject((prev) => ({
        ...prev,
        visualGraphs: prev.visualGraphs.map((g) => (g.id === graphId ? { ...g, nodes: [...g.nodes, node] } : g)),
      }));
    },
    [commitProject]
  );

  const updateVisualNode = useCallback(
    (graphId: string, nodeId: string, patch: Partial<VisualScriptNode>) => {
      commitProject(
        (prev) => ({
          ...prev,
          visualGraphs: prev.visualGraphs.map((g) =>
            g.id === graphId
              ? { ...g, nodes: g.nodes.map((n) => (n.id === nodeId ? { ...n, ...patch } : n)) }
              : g
          ),
        }),
        false
      );
    },
    [commitProject]
  );

  const deleteVisualNode = useCallback(
    (graphId: string, nodeId: string) => {
      commitProject((prev) => ({
        ...prev,
        visualGraphs: prev.visualGraphs.map((g) =>
          g.id === graphId
            ? {
                ...g,
                nodes: g.nodes.filter((n) => n.id !== nodeId),
                edges: g.edges.filter((e) => e.fromNodeId !== nodeId && e.toNodeId !== nodeId),
              }
            : g
        ),
      }));
    },
    [commitProject]
  );

  const connectVisualPorts = useCallback(
    (graphId: string, edge: Omit<VisualScriptEdge, 'id'>) => {
      const graph = projectRef.current.visualGraphs.find((item) => item.id === graphId);
      if (!graph) {
        notify('warn', 'No se puede conectar: el grafo ya no existe.');
        return;
      }
      const issue = validateVisualScriptEdge(graph, edge);
      if (issue) {
        notify('warn', issue.message);
        return;
      }
      commitProject((prev) => ({
        ...prev,
        visualGraphs: prev.visualGraphs.map((item) =>
          item.id === graphId
            ? { ...item, edges: [...item.edges, { ...edge, id: createId('edge') }] }
            : item
        ),
      }));
    },
    [commitProject, notify]
  );

  const deleteVisualEdge = useCallback(
    (graphId: string, edgeId: string) => {
      commitProject((prev) => ({
        ...prev,
        visualGraphs: prev.visualGraphs.map((g) =>
          g.id === graphId ? { ...g, edges: g.edges.filter((e) => e.id !== edgeId) } : g
        ),
      }));
    },
    [commitProject]
  );

  // Animations
  const createAnimationClip = useCallback(
    (name: string) => {
      const clip: AnimationClip = {
        id: createId('clip'),
        name: name.trim() || `Animacion_${projectRef.current.animations.length + 1}`,
        duration: 2.0,
        fps: 24,
        loop: true,
        tracks: [],
      };
      commitProject((prev) => ({ ...prev, animations: [...prev.animations, clip] }));
      setActiveClipId(clip.id);
      setAnimTime(0);
      notify('success', `Animación "${clip.name}" creada`);
    },
    [commitProject, notify]
  );

  const updateAnimationClip = useCallback(
    (clipId: string, patch: Partial<AnimationClip>) => {
      commitProject((prev) => ({
        ...prev,
        animations: prev.animations.map((c) => (c.id === clipId ? { ...c, ...patch } : c)),
      }));
    },
    [commitProject]
  );

  const deleteAnimationClip = useCallback(
    (clipId: string) => {
      commitProject((prev) => ({
        ...prev,
        animations: prev.animations.filter((c) => c.id !== clipId),
      }));
      setActiveClipId((prev) => (prev === clipId ? null : prev));
      setAnimPlaying(false);
      setAnimTime(0);
    },
    [commitProject]
  );

  const addAnimationTrack = useCallback(
    (clipId: string, nodeId: string, property: AnimatableProperty) => {
      const node = activeScene.nodes.find((n) => n.id === nodeId);
      if (!node) return;
      let initialVal: number | boolean = 0;
      if (property === 'position.x') initialVal = node.transform.position.x;
      else if (property === 'position.y') initialVal = node.transform.position.y;
      else if (property === 'rotation') initialVal = node.transform.rotation;
      else if (property === 'scale.x') initialVal = node.transform.scale.x;
      else if (property === 'scale.y') initialVal = node.transform.scale.y;
      else if (property === 'visible') initialVal = node.visible;
      else if (property === 'frame') initialVal = 0;

      commitProject((prev) => ({
        ...prev,
        animations: prev.animations.map((c) => {
          if (c.id !== clipId) return c;
          if (c.tracks.some((t) => t.nodeId === nodeId && t.property === property)) return c;
          return {
            ...c,
            tracks: [
              ...c.tracks,
              {
                id: createId('trk'),
                nodeId,
                property,
                keyframes: [{ id: createId('kf'), time: 0, value: initialVal, easing: 'linear' }],
              },
            ],
          };
        }),
      }));
    },
    [activeScene.nodes, commitProject]
  );

  const deleteAnimationTrack = useCallback(
    (clipId: string, trackId: string) => {
      commitProject((prev) => ({
        ...prev,
        animations: prev.animations.map((c) =>
          c.id === clipId ? { ...c, tracks: c.tracks.filter((t) => t.id !== trackId) } : c
        ),
      }));
    },
    [commitProject]
  );

  const upsertKeyframe = useCallback(
    (
      clipId: string,
      trackId: string,
      time: number,
      value: number | boolean,
      easing: AnimationKeyframe['easing'] = 'linear'
    ) => {
      const snapped = Math.round(time * 100) / 100;
      commitProject((prev) => ({
        ...prev,
        animations: prev.animations.map((c) => {
          if (c.id !== clipId) return c;
          return {
            ...c,
            tracks: c.tracks.map((t) => {
              if (t.id !== trackId) return t;
              const existing = t.keyframes.find((k) => Math.abs(k.time - snapped) < 0.02);
              const nextKfs = existing
                ? t.keyframes.map((k) => (k.id === existing.id ? { ...k, value, easing } : k))
                : [...t.keyframes, { id: createId('kf'), time: snapped, value, easing }];
              nextKfs.sort((a, b) => a.time - b.time);
              return { ...t, keyframes: nextKfs };
            }),
          };
        }),
      }));
    },
    [commitProject]
  );

  const deleteKeyframe = useCallback(
    (clipId: string, trackId: string, keyframeId: string) => {
      commitProject((prev) => ({
        ...prev,
        animations: prev.animations.map((c) =>
          c.id === clipId
            ? {
                ...c,
                tracks: c.tracks.map((t) =>
                  t.id === trackId ? { ...t, keyframes: t.keyframes.filter((k) => k.id !== keyframeId) } : t
                ),
              }
            : c
        ),
      }));
    },
    [commitProject]
  );

  const value: EditorContextValue = {
    project,
    activeScene,
    displayScene,
    selectedNodeIds,
    primarySelectedNode,
    editMode,
    playState,
    centerTab,
    bottomTab,
    showGrid,
    showGuides,
    snapToGrid,
    showColliders,
    camera,
    isDirty,
    lastSavedAt,
    canUndo: historyPast.length > 0,
    canRedo: historyFuture.length > 0,
    consoleEntries,
    outputEntries,
    toasts,
    activeModal,
    activeScriptId,
    activeGraphId,
    activeClipId,
    animTime,
    animPlaying,
    bottomOpen,
    cursorWorld,

    setEditMode,
    setCenterTab,
    setBottomTab,
    setBottomOpen,
    setShowGrid,
    setShowGuides,
    setSnapToGrid,
    setShowColliders,
    setCamera,
    setActiveModal,
    setActiveScriptId,
    setActiveGraphId,
    setActiveClipId,
    setAnimTime,
    setAnimPlaying,
    setCursorWorld,

    logConsole,
    logOutput,
    clearConsole: () => setConsoleEntries([]),
    clearOutput: () => setOutputEntries([]),
    notify,
    dismissToast,

    undo,
    redo,
    saveProjectLocal,
    exportProjectJson,
    exportActiveSceneJson,
    importProjectFromFile,
    createNewProject,
    updateProjectSettings,

    createScene,
    loadScene,
    duplicateScene,
    renameScene,
    deleteScene,
    updateSceneBg,

    play,
    pause,
    stop,

    selectNodes,
    addNode,
    deleteNodes,
    duplicateNodes,
    renameNode,
    toggleNodeVisible,
    toggleNodeLocked,
    toggleNodeExpanded,
    reparentNode,
    updateNodeTransform,
    updateNodesTransformBatch,
    pushUndoSnapshot,

    addComponentToNode,
    removeComponentFromNode,
    updateComponentProps,
    toggleComponentEnabled,

    importAssets,
    createAssetFolder,
    renameAssetFolder,
    deleteAssetFolder,
    deleteAsset,
    moveAssetToFolder,

    createScript,
    updateScriptContent,
    renameScript,
    deleteScript,
    attachScriptToSelected,

    createVisualGraph,
    deleteVisualGraph,
    addVisualNode,
    updateVisualNode,
    deleteVisualNode,
    connectVisualPorts,
    deleteVisualEdge,

    createAnimationClip,
    updateAnimationClip,
    deleteAnimationClip,
    addAnimationTrack,
    deleteAnimationTrack,
    upsertKeyframe,
    deleteKeyframe,
  };

  return <EditorContext.Provider value={value}>{children}</EditorContext.Provider>;
};

export function useEditor(): EditorContextValue {
  const ctx = useContext(EditorContext);
  if (!ctx) throw new Error('useEditor debe usarse dentro de EditorProvider');
  return ctx;
}
