import type { StorageAdapter } from './adapters';
import type { ProjectData, SceneData } from './types';

export const STORAGE_KEY = 'nova_engine_project_v1';

function validateProjectShape(parsed: unknown): ProjectData {
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('El archivo JSON no contiene un objeto de proyecto válido.');
  }
  const obj = parsed as Partial<ProjectData>;
  if (!obj.name || !Array.isArray(obj.scenes) || obj.scenes.length === 0) {
    throw new Error('Estructura inválida: se requiere "name" y al menos una escena en "scenes".');
  }
  if (!obj.activeSceneId || !obj.scenes.some((s) => s.id === obj.activeSceneId)) {
    obj.activeSceneId = obj.scenes[0].id;
  }
  return {
    schemaVersion: obj.schemaVersion || '0.1.0',
    id: obj.id || `proj_${Date.now()}`,
    name: String(obj.name),
    createdAt: obj.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    activeSceneId: obj.activeSceneId,
    settings: {
      windowWidth: obj.settings?.windowWidth ?? 1280,
      windowHeight: obj.settings?.windowHeight ?? 720,
      gravityY: obj.settings?.gravityY ?? 620,
      defaultScriptLang: obj.settings?.defaultScriptLang ?? 'luau',
      gridSize: obj.settings?.gridSize ?? 32,
      snapToGrid: obj.settings?.snapToGrid ?? false,
    },
    scenes: obj.scenes.map((s) => ({
      ...s,
      nodes: Array.isArray(s.nodes) ? s.nodes : [],
      assetRefs: Array.isArray(s.assetRefs) ? s.assetRefs : [],
      animationClipIds: Array.isArray(s.animationClipIds) ? s.animationClipIds : [],
      visualGraphIds: Array.isArray(s.visualGraphIds) ? s.visualGraphIds : [],
    })),
    assetFolders: Array.isArray(obj.assetFolders) ? obj.assetFolders : [],
    assets: Array.isArray(obj.assets) ? obj.assets : [],
    scripts: Array.isArray(obj.scripts) ? obj.scripts : [],
    visualGraphs: Array.isArray(obj.visualGraphs) ? obj.visualGraphs : [],
    animations: Array.isArray(obj.animations) ? obj.animations : [],
  };
}

export const webStorageAdapter: StorageAdapter = {
  id: 'web-local-storage',
  label: 'LocalStorage + JSON (sustituible por Serde/RON)',

  async saveProject(project: ProjectData): Promise<void> {
    try {
      const serialized = JSON.stringify(project);
      window.localStorage.setItem(STORAGE_KEY, serialized);
    } catch (error) {
      throw new Error(
        error instanceof Error
          ? `No se pudo guardar en localStorage (posible límite de cuota por imágenes grandes): ${error.message}`
          : 'No se pudo guardar el proyecto localmente.'
      );
    }
  },

  async loadProject(): Promise<ProjectData | null> {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return validateProjectShape(JSON.parse(raw));
    } catch {
      return null;
    }
  },

  exportProjectJson(project: ProjectData): string {
    return JSON.stringify(project, null, 2);
  },

  importProjectJson(raw: string): ProjectData {
    const parsed = JSON.parse(raw);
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
  URL.revokeObjectURL(url);
}

/**
 * Genera una representación RON (Rusty Object Notation) de solo lectura para
 * previsualizar cómo se mapearía una escena hacia el formato nativo con Serde/RON.
 */
export function formatSceneAsRonPreview(scene: SceneData): string {
  const indent = (n: number) => '  '.repeat(n);
  const nodesText = scene.nodes
    .map((n) => {
      const comps = n.components.map((c) => `"${c.type}"`).join(', ');
      return [
        `${indent(2)}(`,
        `${indent(3)}id: "${n.id}",`,
        `${indent(3)}name: "${n.name.replace(/"/g, '\\"')}",`,
        `${indent(3)}node_type: ${n.type},`,
        `${indent(3)}parent: ${n.parentId ? `Some("${n.parentId}")` : 'None'},`,
        `${indent(3)}visible: ${n.visible},`,
        `${indent(3)}transform: (position: (${n.transform.position.x.toFixed(1)}, ${n.transform.position.y.toFixed(1)}), rotation: ${n.transform.rotation.toFixed(1)}, scale: (${n.transform.scale.x.toFixed(2)}, ${n.transform.scale.y.toFixed(2)})),`,
        `${indent(3)}components: [${comps}],`,
        `${indent(2)})`,
      ].join('\n');
    })
    .join(',\n');

  return [
    '// Vista previa ilustrativa para futura serialización Rust (Serde + RON)',
    'SceneData(',
    `${indent(1)}id: "${scene.id}",`,
    `${indent(1)}name: "${scene.name.replace(/"/g, '\\"')}",`,
    `${indent(1)}background_color: "${scene.backgroundColor}",`,
    `${indent(1)}nodes: [`,
    nodesText,
    `${indent(1)}],`,
    ')',
  ].join('\n');
}
