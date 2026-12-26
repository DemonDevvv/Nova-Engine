import type { StorageAdapter } from './adapters';
import type { ProjectData, SceneData, SceneNode } from './types';

export const STORAGE_KEY = 'nova_engine_project_v1';
const DATABASE_NAME = 'nova-engine';
const DATABASE_VERSION = 1;
const PROJECT_STORE = 'projects';
const CURRENT_PROJECT_KEY = 'current';
const CURRENT_SCHEMA_VERSION = '0.2.0';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validateSceneNodes(nodes: unknown, sceneName: string): SceneNode[] {
  if (!Array.isArray(nodes)) return [];
  const ids = new Set<string>();
  const result = nodes.map((entry, index) => {
    if (!isRecord(entry) || typeof entry.id !== 'string' || !entry.id) {
      throw new Error(`Escena "${sceneName}": el objeto ${index + 1} no tiene un identificador válido.`);
    }
    if (ids.has(entry.id)) throw new Error(`Escena "${sceneName}": identificador duplicado "${entry.id}".`);
    ids.add(entry.id);
    if (!isRecord(entry.transform) || !isRecord(entry.transform.position) || !isRecord(entry.transform.scale)) {
      throw new Error(`Escena "${sceneName}": transformación inválida en "${String(entry.name ?? entry.id)}".`);
    }
    const numeric = [
      entry.transform.position.x, entry.transform.position.y,
      entry.transform.rotation, entry.transform.scale.x, entry.transform.scale.y,
    ];
    if (!numeric.every((v) => typeof v === 'number' && Number.isFinite(v))) {
      throw new Error(`Escena "${sceneName}": hay una transformación con valores no numéricos.`);
    }
    return {
      ...entry,
      parentId: typeof entry.parentId === 'string' ? entry.parentId : null,
      components: Array.isArray(entry.components) ? entry.components : [],
    } as unknown as SceneNode;
  });

  const byId = new Map(result.map((node) => [node.id, node]));
  for (const node of result) {
    if (node.parentId && !byId.has(node.parentId)) {
      throw new Error(`Escena "${sceneName}": el padre de "${node.name}" no existe.`);
    }
    const visited = new Set<string>([node.id]);
    let parentId = node.parentId;
    while (parentId) {
      if (visited.has(parentId)) {
        throw new Error(`Escena "${sceneName}": se detectó un ciclo en la jerarquía de objetos.`);
      }
      visited.add(parentId);
      parentId = byId.get(parentId)?.parentId ?? null;
    }
  }
  return result;
}

/** Validates and migrates supported project JSON schemas without discarding assets. */
export function validateProjectShape(parsed: unknown): ProjectData {
  if (!isRecord(parsed)) throw new Error('El archivo no contiene un objeto de proyecto válido.');
  const obj = parsed as unknown as Partial<ProjectData>;
  if (typeof obj.name !== 'string' || !obj.name.trim() || !Array.isArray(obj.scenes) || obj.scenes.length === 0) {
    throw new Error('Estructura inválida: se requiere un nombre y al menos una escena.');
  }

  const scenes = obj.scenes.map((scene, index) => {
    if (!isRecord(scene) || typeof scene.id !== 'string' || !scene.id || typeof scene.name !== 'string') {
      throw new Error(`La escena ${index + 1} no tiene una estructura válida.`);
    }
    return {
      ...scene,
      nodes: validateSceneNodes(scene.nodes, scene.name),
      assetRefs: Array.isArray(scene.assetRefs) ? scene.assetRefs : [],
      animationClipIds: Array.isArray(scene.animationClipIds) ? scene.animationClipIds : [],
      visualGraphIds: Array.isArray(scene.visualGraphIds) ? scene.visualGraphIds : [],
      backgroundColor: typeof scene.backgroundColor === 'string' ? scene.backgroundColor : '#111118',
      createdAt: typeof scene.createdAt === 'string' ? scene.createdAt : new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    } as SceneData;
  });

  const activeSceneId = scenes.some((scene) => scene.id === obj.activeSceneId)
    ? obj.activeSceneId as string
    : scenes[0].id;
  const settings: Record<string, unknown> = isRecord(obj.settings) ? obj.settings : {};
  const finiteOr = (value: unknown, fallback: number) =>
    typeof value === 'number' && Number.isFinite(value) ? value : fallback;

  return {
    ...obj,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    id: typeof obj.id === 'string' && obj.id ? obj.id : `proj_${Date.now()}`,
    name: obj.name.trim(),
    createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    activeSceneId,
    settings: {
      windowWidth: Math.max(320, finiteOr(settings.windowWidth, 1280)),
      windowHeight: Math.max(240, finiteOr(settings.windowHeight, 720)),
      gravityY: finiteOr(settings.gravityY, 620),
      defaultScriptLang: settings.defaultScriptLang === 'lua' ? 'lua' : 'luau',
      gridSize: Math.max(1, finiteOr(settings.gridSize, 32)),
      snapToGrid: settings.snapToGrid === true,
    },
    scenes,
    assetFolders: Array.isArray(obj.assetFolders) ? obj.assetFolders : [],
    assets: Array.isArray(obj.assets) ? obj.assets : [],
    scripts: Array.isArray(obj.scripts) ? obj.scripts : [],
    visualGraphs: Array.isArray(obj.visualGraphs) ? obj.visualGraphs : [],
    animations: Array.isArray(obj.animations) ? obj.animations : [],
  } as ProjectData;
}

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') return Promise.reject(new Error('IndexedDB no está disponible.'));
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(PROJECT_STORE)) db.createObjectStore(PROJECT_STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('No se pudo abrir IndexedDB.'));
    request.onblocked = () => reject(new Error('La actualización de IndexedDB está bloqueada por otra pestaña.'));
  });
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Error de almacenamiento.'));
  });
}

async function saveToIndexedDb(project: ProjectData): Promise<void> {
  const db = await openDatabase();
  try {
    const tx = db.transaction(PROJECT_STORE, 'readwrite');
    tx.objectStore(PROJECT_STORE).put(project, CURRENT_PROJECT_KEY);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('No se pudo confirmar el guardado.'));
      tx.onabort = () => reject(tx.error ?? new Error('El guardado fue cancelado.'));
    });
  } finally {
    db.close();
  }
}

async function loadFromIndexedDb(): Promise<ProjectData | null> {
  const db = await openDatabase();
  try {
    const tx = db.transaction(PROJECT_STORE, 'readonly');
    const value = await requestResult<unknown>(tx.objectStore(PROJECT_STORE).get(CURRENT_PROJECT_KEY));
    return value ? validateProjectShape(value) : null;
  } finally {
    db.close();
  }
}

function loadLegacyLocalStorage(): ProjectData | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? validateProjectShape(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export const webStorageAdapter: StorageAdapter = {
  id: 'web-indexeddb',
  label: 'IndexedDB con migración compatible desde LocalStorage',

  async saveProject(project: ProjectData): Promise<void> {
    const normalized = validateProjectShape(project);
    try {
      await saveToIndexedDb(normalized);
    } catch (indexedDbError) {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
      } catch (fallbackError) {
        const detail = fallbackError instanceof Error ? fallbackError.message : 'cuota o permisos insuficientes';
        throw new Error(`No se pudo guardar en IndexedDB ni en LocalStorage: ${detail}`);
      }
      if (indexedDbError instanceof Error) {
        console.warn('[Nova Engine] IndexedDB no disponible; se utilizó LocalStorage.', indexedDbError);
      }
    }
  },

  async loadProject(): Promise<ProjectData | null> {
    try {
      const stored = await loadFromIndexedDb();
      if (stored) return stored;
    } catch (error) {
      console.warn('[Nova Engine] No se pudo leer IndexedDB; se comprobará el almacenamiento anterior.', error);
    }

    const legacy = loadLegacyLocalStorage();
    if (!legacy) return null;
    try {
      await saveToIndexedDb(legacy);
    } catch (error) {
      console.warn('[Nova Engine] La migración a IndexedDB no se completó; el proyecto antiguo permanece intacto.', error);
    }
    return legacy;
  },

  exportProjectJson(project: ProjectData): string {
    return JSON.stringify(project, null, 2);
  },

  importProjectJson(raw: string): ProjectData {
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new Error('El archivo no contiene JSON válido.');
    }
    return validateProjectShape(parsed);
  },

  exportSceneJson(scene: SceneData): string {
    return JSON.stringify(scene, null, 2);
  },
};

export function triggerJsonDownload(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Preview only; native serialization will be implemented by Serde + RON in Rust. */
export function formatSceneAsRonPreview(scene: SceneData): string {
  const quote = (value: string) => JSON.stringify(value);
  const indent = (n: number) => '  '.repeat(n);
  const nodesText = scene.nodes.map((node) => {
    const components = node.components.map((component) => quote(component.type)).join(', ');
    return [
      `${indent(2)}(`,
      `${indent(3)}id: ${quote(node.id)},`,
      `${indent(3)}name: ${quote(node.name)},`,
      `${indent(3)}node_type: ${node.type},`,
      `${indent(3)}parent: ${node.parentId ? `Some(${quote(node.parentId)})` : 'None'},`,
      `${indent(3)}visible: ${node.visible},`,
      `${indent(3)}transform: (position: (${node.transform.position.x.toFixed(1)}, ${node.transform.position.y.toFixed(1)}), rotation: ${node.transform.rotation.toFixed(1)}, scale: (${node.transform.scale.x.toFixed(2)}, ${node.transform.scale.y.toFixed(2)})),`,
      `${indent(3)}components: [${components}],`,
      `${indent(2)})`,
    ].join('\n');
  }).join(',\n');
  return [
    '// Vista previa ilustrativa; no es serialización RON ejecutable.',
    'SceneData(',
    `${indent(1)}id: ${quote(scene.id)},`,
    `${indent(1)}name: ${quote(scene.name)},`,
    `${indent(1)}background_color: ${quote(scene.backgroundColor)},`,
    `${indent(1)}nodes: [`,
    nodesText,
    `${indent(1)}],`,
    ')',
  ].join('\n');
}
