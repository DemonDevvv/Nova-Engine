import { createId } from './sceneUtils';
import type {
  AnimationClip,
  ComponentData,
  ComponentType,
  NodeType,
  ProjectData,
  SceneData,
  SceneNode,
  ScriptFile,
  VisualScriptGraph,
  VisualScriptNode,
} from './types';

export const EXAMPLE_PLAYER_LUAU = `local Player = {}

function Player:on_ready()
    self.speed = 250
end

function Player:on_update(delta)
    local axis = Input.get_axis("left", "right")
    self.position.x = self.position.x + axis * self.speed * delta
end

return Player`;

export function createComponent(type: ComponentType, customName = 'ComponentePersonalizado'): ComponentData {
  const id = createId('cmp');
  switch (type) {
    case 'SpriteRenderer':
      return {
        id,
        type: 'SpriteRenderer',
        enabled: true,
        props: {
          assetId: null,
          tint: '#8b5cf6',
          width: 64,
          height: 64,
          opacity: 1,
          flipX: false,
          flipY: false,
          zIndex: 0,
        },
      };
    case 'Camera':
      return {
        id,
        type: 'Camera',
        enabled: true,
        props: {
          zoom: 1,
          isMain: true,
          viewportWidth: 640,
          viewportHeight: 360,
          backgroundColor: '#111118',
        },
      };
    case 'AnimatedSprite':
      return {
        id,
        type: 'AnimatedSprite',
        enabled: true,
        props: {
          assetId: null,
          frameCount: 4,
          currentFrame: 0,
          fps: 8,
          playing: true,
          loop: true,
          width: 64,
          height: 64,
          tint: '#a78bfa',
        },
      };
    case 'RigidBody2D':
      return {
        id,
        type: 'RigidBody2D',
        enabled: true,
        props: {
          mass: 1,
          gravityScale: 1,
          linearDrag: 0.08,
          colliderType: 'box',
          colliderWidth: 64,
          colliderHeight: 64,
          colliderRadius: 32,
          restitution: 0.25,
          fixedRotation: false,
        },
      };
    case 'StaticBody2D':
      return {
        id,
        type: 'StaticBody2D',
        enabled: true,
        props: {
          colliderType: 'box',
          colliderWidth: 420,
          colliderHeight: 36,
          colliderRadius: 32,
          friction: 0.7,
        },
      };
    case 'Area2D':
      return {
        id,
        type: 'Area2D',
        enabled: true,
        props: {
          shape: 'box',
          width: 110,
          height: 110,
          radius: 56,
          monitoring: true,
          layer: 'triggers',
        },
      };
    case 'AudioPlayer2D':
      return {
        id,
        type: 'AudioPlayer2D',
        enabled: true,
        props: {
          volume: 0.8,
          pitch: 1.0,
          loop: false,
          autoplay: false,
          soundLabel: 'sin_audio_asignado',
          maxDistance: 500,
        },
      };
    case 'ScriptAttachment':
      return {
        id,
        type: 'ScriptAttachment',
        enabled: true,
        props: {
          scriptId: null,
          enabled: true,
          previewSpeed: 250,
          enableKeyboardPreview: true,
        },
      };
    case 'Custom':
    default:
      return {
        id,
        type: 'Custom',
        enabled: true,
        props: {
          customName,
          fields: [
            { key: 'vida', type: 'number', value: 100 },
            { key: 'etiqueta', type: 'string', value: 'actor' },
          ],
        },
      };
  }
}

export function createNode(
  type: NodeType,
  options: {
    name?: string;
    parentId?: string | null;
    order?: number;
    x?: number;
    y?: number;
    assetId?: string | null;
  } = {}
): SceneNode {
  const defaultNames: Record<NodeType, string> = {
    Node2D: 'Node2D',
    Sprite2D: 'Sprite2D',
    Camera2D: 'Camera2D',
    AnimatedSprite2D: 'AnimatedSprite2D',
    RigidBody2D: 'RigidBody2D',
    StaticBody2D: 'StaticBody2D',
    Area2D: 'Area2D',
    AudioPlayer2D: 'AudioPlayer2D',
  };

  const components: ComponentData[] = [];
  if (type === 'Sprite2D') {
    const sprite = createComponent('SpriteRenderer');
    if (sprite.type === 'SpriteRenderer' && options.assetId) {
      sprite.props.assetId = options.assetId;
    }
    components.push(sprite);
  } else if (type === 'Camera2D') {
    components.push(createComponent('Camera'));
  } else if (type === 'AnimatedSprite2D') {
    const anim = createComponent('AnimatedSprite');
    if (anim.type === 'AnimatedSprite' && options.assetId) {
      anim.props.assetId = options.assetId;
    }
    components.push(anim);
  } else if (type === 'RigidBody2D') {
    components.push(createComponent('RigidBody2D'));
  } else if (type === 'StaticBody2D') {
    components.push(createComponent('StaticBody2D'));
  } else if (type === 'Area2D') {
    components.push(createComponent('Area2D'));
  } else if (type === 'AudioPlayer2D') {
    components.push(createComponent('AudioPlayer2D'));
  }

  return {
    id: createId('node'),
    name: options.name ?? defaultNames[type],
    type,
    parentId: options.parentId ?? null,
    order: options.order ?? 0,
    visible: true,
    locked: false,
    expanded: true,
    transform: {
      position: { x: options.x ?? 0, y: options.y ?? 0 },
      rotation: 0,
      scale: { x: 1, y: 1 },
    },
    components,
  };
}

export function createEmptyScene(name = 'Nueva Escena'): SceneData {
  const now = new Date().toISOString();
  const root = createNode('Node2D', { name: 'Root', order: 0, x: 0, y: 0 });
  const cam = createNode('Camera2D', { name: 'MainCamera', parentId: root.id, order: 0, x: 0, y: 0 });
  return {
    id: createId('scene'),
    name,
    createdAt: now,
    updatedAt: now,
    backgroundColor: '#111118',
    nodes: [root, cam],
    assetRefs: [],
    animationClipIds: [],
    visualGraphIds: [],
  };
}

export const VISUAL_NODE_TEMPLATES: Array<{
  kind: string;
  category: VisualScriptNode['category'];
  title: string;
  inputs: VisualScriptNode['inputs'];
  outputs: VisualScriptNode['outputs'];
  params: VisualScriptNode['params'];
}> = [
  {
    kind: 'event_ready',
    category: 'event',
    title: 'Al Iniciar (on_ready)',
    inputs: [],
    outputs: [{ id: 'exec_out', label: 'Ejecutar', kind: 'exec' }],
    params: {},
  },
  {
    kind: 'event_update',
    category: 'event',
    title: 'Cada Frame (on_update)',
    inputs: [],
    outputs: [
      { id: 'exec_out', label: 'Ejecutar', kind: 'exec' },
      { id: 'delta', label: 'delta', kind: 'value', valueType: 'number' },
    ],
    params: {},
  },
  {
    kind: 'event_area',
    category: 'event',
    title: 'Al Entrar en Area2D',
    inputs: [],
    outputs: [
      { id: 'exec_out', label: 'Ejecutar', kind: 'exec' },
      { id: 'other', label: 'other', kind: 'value', valueType: 'any' },
    ],
    params: {},
  },
  {
    kind: 'var_get',
    category: 'variable',
    title: 'Leer Variable',
    inputs: [{ id: 'exec_in', label: 'Entrada', kind: 'exec' }],
    outputs: [
      { id: 'exec_out', label: 'Salida', kind: 'exec' },
      { id: 'value', label: 'valor', kind: 'value', valueType: 'any' },
    ],
    params: { name: 'speed' },
  },
  {
    kind: 'var_set',
    category: 'variable',
    title: 'Asignar Variable',
    inputs: [{ id: 'exec_in', label: 'Entrada', kind: 'exec' }],
    outputs: [{ id: 'exec_out', label: 'Salida', kind: 'exec' }],
    params: { name: 'speed', value: 250 },
  },
  {
    kind: 'math_add',
    category: 'math',
    title: 'Sumar (A + B)',
    inputs: [{ id: 'exec_in', label: 'Entrada', kind: 'exec' }],
    outputs: [
      { id: 'exec_out', label: 'Salida', kind: 'exec' },
      { id: 'result', label: 'resultado', kind: 'value', valueType: 'number' },
    ],
    params: { a: 10, b: 25 },
  },
  {
    kind: 'math_mul',
    category: 'math',
    title: 'Multiplicar (A * B)',
    inputs: [{ id: 'exec_in', label: 'Entrada', kind: 'exec' }],
    outputs: [
      { id: 'exec_out', label: 'Salida', kind: 'exec' },
      { id: 'result', label: 'resultado', kind: 'value', valueType: 'number' },
    ],
    params: { a: 2, b: 1.5 },
  },
  {
    kind: 'cond_branch',
    category: 'condition',
    title: 'Condición (If / Else)',
    inputs: [{ id: 'exec_in', label: 'Entrada', kind: 'exec' }],
    outputs: [
      { id: 'exec_true', label: 'Verdadero', kind: 'exec' },
      { id: 'exec_false', label: 'Falso', kind: 'exec' },
    ],
    params: { expression: 'self.position.x > 120' },
  },
  {
    kind: 'loop_repeat',
    category: 'loop',
    title: 'Bucle Repetir (For)',
    inputs: [{ id: 'exec_in', label: 'Entrada', kind: 'exec' }],
    outputs: [
      { id: 'exec_body', label: 'Cuerpo', kind: 'exec' },
      { id: 'exec_done', label: 'Al terminar', kind: 'exec' },
    ],
    params: { count: 3 },
  },
  {
    kind: 'func_custom',
    category: 'function',
    title: 'Llamar Función',
    inputs: [{ id: 'exec_in', label: 'Entrada', kind: 'exec' }],
    outputs: [{ id: 'exec_out', label: 'Salida', kind: 'exec' }],
    params: { fnName: 'actualizar_animacion' },
  },
  {
    kind: 'action_move',
    category: 'action',
    title: 'Mover Nodo 2D',
    inputs: [{ id: 'exec_in', label: 'Entrada', kind: 'exec' }],
    outputs: [{ id: 'exec_out', label: 'Salida', kind: 'exec' }],
    params: { dx: 120, dy: 0 },
  },
  {
    kind: 'action_rotate',
    category: 'action',
    title: 'Rotar Nodo 2D',
    inputs: [{ id: 'exec_in', label: 'Entrada', kind: 'exec' }],
    outputs: [{ id: 'exec_out', label: 'Salida', kind: 'exec' }],
    params: { degrees: 45 },
  },
  {
    kind: 'action_log',
    category: 'action',
    title: 'Imprimir en Consola',
    inputs: [{ id: 'exec_in', label: 'Entrada', kind: 'exec' }],
    outputs: [{ id: 'exec_out', label: 'Salida', kind: 'exec' }],
    params: { message: 'Jugador listo' },
  },
];

export function createVisualNodeFromTemplate(kind: string, x = 180, y = 120): VisualScriptNode {
  const tpl = VISUAL_NODE_TEMPLATES.find((t) => t.kind === kind) ?? VISUAL_NODE_TEMPLATES[0];
  return {
    id: createId('vnode'),
    category: tpl.category,
    kind: tpl.kind,
    title: tpl.title,
    x,
    y,
    inputs: tpl.inputs.map((p) => ({ ...p })),
    outputs: tpl.outputs.map((p) => ({ ...p })),
    params: { ...tpl.params },
  };
}

export function createDefaultProject(name = 'ProyectoDemo2D'): ProjectData {
  const now = new Date().toISOString();

  const scriptPlayer: ScriptFile = {
    id: createId('script'),
    name: 'Player.luau',
    language: 'luau',
    content: EXAMPLE_PLAYER_LUAU,
    updatedAt: now,
  };

  const root = createNode('Node2D', { name: 'MainScene', order: 0, x: 0, y: 0 });
  const camera = createNode('Camera2D', { name: 'MainCamera', parentId: root.id, order: 0, x: 0, y: -10 });

  const player = createNode('Sprite2D', { name: 'Player', parentId: root.id, order: 1, x: -90, y: -32 });
  const playerSprite = player.components.find((c) => c.type === 'SpriteRenderer');
  if (playerSprite && playerSprite.type === 'SpriteRenderer') {
    playerSprite.props.tint = '#8b5cf6';
    playerSprite.props.width = 56;
    playerSprite.props.height = 56;
  }
  const playerRb = createComponent('RigidBody2D');
  if (playerRb.type === 'RigidBody2D') {
    playerRb.props.colliderWidth = 56;
    playerRb.props.colliderHeight = 56;
    playerRb.props.gravityScale = 1;
    playerRb.props.restitution = 0.2;
  }
  const playerScript = createComponent('ScriptAttachment');
  if (playerScript.type === 'ScriptAttachment') {
    playerScript.props.scriptId = scriptPlayer.id;
    playerScript.props.previewSpeed = 250;
    playerScript.props.enableKeyboardPreview = true;
  }
  player.components.push(playerRb, playerScript);

  const badge = createNode('AnimatedSprite2D', {
    name: 'OrbIndicador',
    parentId: player.id,
    order: 0,
    x: 0,
    y: -52,
  });
  const badgeAnim = badge.components.find((c) => c.type === 'AnimatedSprite');
  if (badgeAnim && badgeAnim.type === 'AnimatedSprite') {
    badgeAnim.props.width = 22;
    badgeAnim.props.height = 22;
    badgeAnim.props.frameCount = 4;
    badgeAnim.props.fps = 6;
    badgeAnim.props.tint = '#c4b5fd';
  }

  const floor = createNode('StaticBody2D', { name: 'Suelo', parentId: root.id, order: 2, x: 0, y: 110 });
  const floorComp = floor.components.find((c) => c.type === 'StaticBody2D');
  if (floorComp && floorComp.type === 'StaticBody2D') {
    floorComp.props.colliderWidth = 520;
    floorComp.props.colliderHeight = 32;
  }

  const triggerZone = createNode('Area2D', { name: 'ZonaMeta', parentId: root.id, order: 3, x: 155, y: 38 });
  const triggerComp = triggerZone.components.find((c) => c.type === 'Area2D');
  if (triggerComp && triggerComp.type === 'Area2D') {
    triggerComp.props.width = 96;
    triggerComp.props.height = 108;
    triggerComp.props.layer = 'goals';
  }

  const audioNode = createNode('AudioPlayer2D', { name: 'FXAmbiente', parentId: root.id, order: 4, x: 155, y: -42 });

  const starterClip: AnimationClip = {
    id: createId('clip'),
    name: 'FlotarOrb',
    duration: 2.0,
    fps: 24,
    loop: true,
    tracks: [
      {
        id: createId('trk'),
        nodeId: badge.id,
        property: 'position.y',
        keyframes: [
          { id: createId('kf'), time: 0, value: -52, easing: 'ease-in-out' },
          { id: createId('kf'), time: 1.0, value: -68, easing: 'ease-in-out' },
          { id: createId('kf'), time: 2.0, value: -52, easing: 'ease-in-out' },
        ],
      },
      {
        id: createId('trk'),
        nodeId: badge.id,
        property: 'rotation',
        keyframes: [
          { id: createId('kf'), time: 0, value: 0, easing: 'linear' },
          { id: createId('kf'), time: 2.0, value: 360, easing: 'linear' },
        ],
      },
    ],
  };

  const evReady = createVisualNodeFromTemplate('event_ready', 60, 70);
  const actLog = createVisualNodeFromTemplate('action_log', 320, 70);
  actLog.params.message = 'Escena inicializada';
  const evUpdate = createVisualNodeFromTemplate('event_update', 60, 220);
  const condBranch = createVisualNodeFromTemplate('cond_branch', 320, 220);
  const actMove = createVisualNodeFromTemplate('action_move', 590, 190);
  actMove.params.dx = 80;

  const starterGraph: VisualScriptGraph = {
    id: createId('vgraph'),
    name: 'LogicaPlayer',
    targetNodeId: player.id,
    nodes: [evReady, actLog, evUpdate, condBranch, actMove],
    edges: [
      {
        id: createId('edge'),
        fromNodeId: evReady.id,
        fromPortId: 'exec_out',
        toNodeId: actLog.id,
        toPortId: 'exec_in',
        kind: 'exec',
      },
      {
        id: createId('edge'),
        fromNodeId: evUpdate.id,
        fromPortId: 'exec_out',
        toNodeId: condBranch.id,
        toPortId: 'exec_in',
        kind: 'exec',
      },
      {
        id: createId('edge'),
        fromNodeId: condBranch.id,
        fromPortId: 'exec_true',
        toNodeId: actMove.id,
        toPortId: 'exec_in',
        kind: 'exec',
      },
    ],
  };

  const mainScene: SceneData = {
    id: createId('scene'),
    name: 'EscenaPrincipal',
    createdAt: now,
    updatedAt: now,
    backgroundColor: '#111118',
    nodes: [root, camera, player, badge, floor, triggerZone, audioNode],
    assetRefs: [],
    animationClipIds: [starterClip.id],
    visualGraphIds: [starterGraph.id],
  };

  return {
    schemaVersion: '0.1.0',
    id: createId('proj'),
    name,
    createdAt: now,
    updatedAt: now,
    activeSceneId: mainScene.id,
    settings: {
      windowWidth: 1280,
      windowHeight: 720,
      gravityY: 620,
      defaultScriptLang: 'luau',
      gridSize: 32,
      snapToGrid: false,
    },
    scenes: [mainScene],
    // Importante: no inventamos archivos de imagen que el usuario no haya importado.
    assetFolders: [{ id: createId('fld'), name: 'Sprites', parentId: null }],
    assets: [],
    scripts: [scriptPlayer],
    visualGraphs: [starterGraph],
    animations: [starterClip],
  };
}
