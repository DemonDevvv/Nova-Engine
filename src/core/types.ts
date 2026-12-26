export type NodeType =
  | 'Node2D'
  | 'Sprite2D'
  | 'Camera2D'
  | 'AnimatedSprite2D'
  | 'RigidBody2D'
  | 'StaticBody2D'
  | 'Area2D'
  | 'AudioPlayer2D';

export type ComponentType =
  | 'SpriteRenderer'
  | 'Camera'
  | 'AnimatedSprite'
  | 'RigidBody2D'
  | 'StaticBody2D'
  | 'Area2D'
  | 'AudioPlayer2D'
  | 'ScriptAttachment'
  | 'Custom';

export interface Vec2 {
  x: number;
  y: number;
}

export interface Transform2D {
  position: Vec2;
  rotation: number; // degrees
  scale: Vec2;
}

export interface SpriteRendererProps {
  assetId: string | null;
  tint: string;
  width: number;
  height: number;
  opacity: number;
  flipX: boolean;
  flipY: boolean;
  zIndex: number;
}

export interface CameraProps {
  zoom: number;
  isMain: boolean;
  viewportWidth: number;
  viewportHeight: number;
  backgroundColor: string;
}

export interface AnimatedSpriteProps {
  assetId: string | null;
  frameCount: number;
  currentFrame: number;
  fps: number;
  playing: boolean;
  loop: boolean;
  width: number;
  height: number;
  tint: string;
}

export interface RigidBodyProps {
  mass: number;
  gravityScale: number;
  linearDrag: number;
  colliderType: 'box' | 'circle';
  colliderWidth: number;
  colliderHeight: number;
  colliderRadius: number;
  restitution: number;
  fixedRotation: boolean;
}

export interface StaticBodyProps {
  colliderType: 'box' | 'circle';
  colliderWidth: number;
  colliderHeight: number;
  colliderRadius: number;
  friction: number;
}

export interface AreaProps {
  shape: 'box' | 'circle';
  width: number;
  height: number;
  radius: number;
  monitoring: boolean;
  layer: string;
}

export interface AudioPlayerProps {
  volume: number;
  pitch: number;
  loop: boolean;
  autoplay: boolean;
  soundLabel: string;
  maxDistance: number;
}

export interface ScriptAttachmentProps {
  scriptId: string | null;
  enabled: boolean;
  previewSpeed: number;
  enableKeyboardPreview: boolean;
}

export interface CustomComponentField {
  key: string;
  type: 'string' | 'number' | 'boolean' | 'color';
  value: string | number | boolean;
}

export interface CustomComponentProps {
  customName: string;
  fields: CustomComponentField[];
}

export type ComponentData =
  | { id: string; type: 'SpriteRenderer'; enabled: boolean; props: SpriteRendererProps }
  | { id: string; type: 'Camera'; enabled: boolean; props: CameraProps }
  | { id: string; type: 'AnimatedSprite'; enabled: boolean; props: AnimatedSpriteProps }
  | { id: string; type: 'RigidBody2D'; enabled: boolean; props: RigidBodyProps }
  | { id: string; type: 'StaticBody2D'; enabled: boolean; props: StaticBodyProps }
  | { id: string; type: 'Area2D'; enabled: boolean; props: AreaProps }
  | { id: string; type: 'AudioPlayer2D'; enabled: boolean; props: AudioPlayerProps }
  | { id: string; type: 'ScriptAttachment'; enabled: boolean; props: ScriptAttachmentProps }
  | { id: string; type: 'Custom'; enabled: boolean; props: CustomComponentProps };

export interface SceneNode {
  id: string;
  name: string;
  type: NodeType;
  parentId: string | null;
  order: number;
  visible: boolean;
  locked: boolean;
  expanded: boolean;
  transform: Transform2D;
  components: ComponentData[];
}

export interface SceneData {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  backgroundColor: string;
  nodes: SceneNode[];
  assetRefs: string[]; // Asset IDs referenced by this scene
  animationClipIds: string[];
  visualGraphIds: string[];
}

export interface AssetFolder {
  id: string;
  name: string;
  parentId: string | null;
}

export interface AssetItem {
  id: string;
  name: string;
  kind: 'image';
  folderId: string | null;
  mimeType: string;
  width: number;
  height: number;
  sizeBytes: number;
  dataUrl: string;
  importedAt: string;
}

export interface ScriptFile {
  id: string;
  name: string;
  language: 'luau' | 'lua';
  content: string;
  updatedAt: string;
}

export type VisualNodeCategory =
  | 'event'
  | 'variable'
  | 'math'
  | 'condition'
  | 'loop'
  | 'function'
  | 'action';

export interface GraphPort {
  id: string;
  label: string;
  kind: 'exec' | 'value';
  valueType?: 'any' | 'number' | 'boolean' | 'string' | 'vec2';
}

export interface VisualScriptNode {
  id: string;
  category: VisualNodeCategory;
  kind: string;
  title: string;
  x: number;
  y: number;
  inputs: GraphPort[];
  outputs: GraphPort[];
  params: Record<string, string | number | boolean>;
}

export interface VisualScriptEdge {
  id: string;
  fromNodeId: string;
  fromPortId: string;
  toNodeId: string;
  toPortId: string;
  kind: 'exec' | 'value';
}

export interface VisualScriptGraph {
  id: string;
  name: string;
  targetNodeId: string | null;
  nodes: VisualScriptNode[];
  edges: VisualScriptEdge[];
}

export type AnimatableProperty =
  | 'position.x'
  | 'position.y'
  | 'rotation'
  | 'scale.x'
  | 'scale.y'
  | 'visible'
  | 'frame';

export interface AnimationKeyframe {
  id: string;
  time: number; // seconds
  value: number | boolean;
  easing: 'linear' | 'ease-in-out' | 'step';
}

export interface AnimationTrack {
  id: string;
  nodeId: string;
  property: AnimatableProperty;
  keyframes: AnimationKeyframe[];
}

export interface AnimationClip {
  id: string;
  name: string;
  duration: number;
  fps: number;
  loop: boolean;
  tracks: AnimationTrack[];
}

export interface ProjectSettings {
  windowWidth: number;
  windowHeight: number;
  gravityY: number;
  defaultScriptLang: 'luau' | 'lua';
  gridSize: number;
  snapToGrid: boolean;
}

export interface ProjectData {
  schemaVersion: string;
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  activeSceneId: string;
  settings: ProjectSettings;
  scenes: SceneData[];
  assetFolders: AssetFolder[];
  assets: AssetItem[];
  scripts: ScriptFile[];
  visualGraphs: VisualScriptGraph[];
  animations: AnimationClip[];
}

export type EditMode = 'select' | 'move' | 'rotate' | 'scale';
export type PlayState = 'stopped' | 'playing' | 'paused';
export type CenterTab = 'scene' | 'game' | 'scripts';
export type BottomTab = 'assets' | 'console' | 'output' | 'animation' | 'visual-scripting';

export interface ConsoleEntry {
  id: string;
  level: 'info' | 'warn' | 'error';
  source: string;
  message: string;
  timestamp: string;
}

export interface OutputEntry {
  id: string;
  timestamp: string;
  message: string;
}

export interface ToastNotification {
  id: string;
  kind: 'info' | 'success' | 'warn' | 'error';
  message: string;
}

export interface ViewportCamera {
  x: number;
  y: number;
  zoom: number;
}
