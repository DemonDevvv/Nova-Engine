import type { ProjectData, SceneData, ViewportCamera } from './types';

/**
 * Interfaces de adaptadores diseñadas para desacoplar el editor de la
 * implementación web actual. En el motor nativo en Rust, estas mismas
 * fronteras corresponderán a crates independientes:
 * - StorageAdapter      -> Serde + RON (lectura/escritura en disco)
 * - RendererAdapter     -> wgpu + naga (2D batch renderer)
 * - RuntimeAdapter      -> bevy_ecs + Rapier2D + Kira + winit
 * - ScriptEngineAdapter -> Luau (predeterminado) / Lua 5.4
 */

export interface StorageAdapter {
  readonly id: string;
  readonly label: string;
  saveProject(project: ProjectData): Promise<void>;
  loadProject(): Promise<ProjectData | null>;
  exportProjectJson(project: ProjectData): string;
  importProjectJson(raw: string): ProjectData;
  exportSceneJson(scene: SceneData): string;
}

export interface RendererAdapter {
  readonly id: string;
  readonly label: string;
  readonly isNativeBackend: boolean;
  resize(width: number, height: number, dpr: number): void;
  getViewportInfo(camera: ViewportCamera): { zoomPercent: number; worldCenterX: number; worldCenterY: number };
}

export interface RuntimeDiagnostics {
  activeBodies: number;
  areaOverlaps: number;
  elapsedSeconds: number;
  fpsEstimate: number;
}

export interface RuntimeAdapter {
  readonly id: string;
  readonly label: string;
  readonly isNativeBackend: boolean;
  readonly capabilities: string[];
  step(scene: SceneData, deltaSeconds: number, pressedKeys: Set<string>, gravityY: number): {
    scene: SceneData;
    events: Array<{ level: 'info' | 'warn'; source: string; message: string }>;
    diagnostics: RuntimeDiagnostics;
  };
}

export interface ScriptDiagnostic {
  line: number;
  column: number;
  severity: 'error' | 'warn';
  message: string;
}

export interface ScriptEngineAdapter {
  readonly id: string;
  readonly label: string;
  readonly executesRuntime: boolean;
  validateSyntax(code: string, language: 'luau' | 'lua'): ScriptDiagnostic[];
}

export interface EngineArchitectureSpec {
  layer: string;
  webPrototype: string;
  nativeRustTarget: string;
  status: string;
}

export const NOVA_ARCHITECTURE_SPECS: EngineArchitectureSpec[] = [
  {
    layer: 'Núcleo ECS y Datos',
    webPrototype: 'TypeScript reducers + grafo serializable JSON',
    nativeRustTarget: 'bevy_ecs + Serde/RON',
    status: 'Adaptador web activo',
  },
  {
    layer: 'Renderizado 2D',
    webPrototype: 'HTML5 Canvas 2D (módulo independiente)',
    nativeRustTarget: 'wgpu + naga',
    status: 'Adaptador web activo',
  },
  {
    layer: 'Ventanas y Eventos',
    webPrototype: 'DOM Pointer/Keyboard events',
    nativeRustTarget: 'winit',
    status: 'Adaptador web activo',
  },
  {
    layer: 'Física 2D',
    webPrototype: 'Simulación básica de vista previa (gravedad / AABB)',
    nativeRustTarget: 'Rapier2D',
    status: 'Vista previa básica',
  },
  {
    layer: 'Audio',
    webPrototype: 'Web Audio API (tono de prueba opcional)',
    nativeRustTarget: 'Kira',
    status: 'No conectado a archivos reales',
  },
  {
    layer: 'Interfaz del Editor',
    webPrototype: 'React + TypeScript + Tailwind CSS',
    nativeRustTarget: 'egui + egui_dock',
    status: 'Prototipo de referencia',
  },
  {
    layer: 'Scripting',
    webPrototype: 'Editor con resaltado, autocompletado y análisis léxico básico',
    nativeRustTarget: 'Luau (predeterminado) / Lua 5.4',
    status: 'Sin ejecución Luau en navegador',
  },
];
