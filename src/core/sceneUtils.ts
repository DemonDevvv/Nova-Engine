import type { AnimationClip, ComponentData, ProjectData, SceneData, SceneNode, Vec2 } from './types';

export function createId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export interface WorldTransform {
  x: number;
  y: number;
  rotation: number; // degrees
  scaleX: number;
  scaleY: number;
  visible: boolean;
}

/**
 * Computes hierarchical world transform (position, rotation, scale, visibility)
 * by composing ancestor transforms from root down to the node.
 */
export function getWorldTransform(nodeId: string, nodes: SceneNode[]): WorldTransform {
  const map = new Map<string, SceneNode>();
  for (const n of nodes) map.set(n.id, n);

  const chain: SceneNode[] = [];
  let current = map.get(nodeId);
  const visited = new Set<string>();
  while (current && !visited.has(current.id)) {
    visited.add(current.id);
    chain.push(current);
    current = current.parentId ? map.get(current.parentId) : undefined;
  }
  chain.reverse();

  let x = 0;
  let y = 0;
  let rotation = 0;
  let scaleX = 1;
  let scaleY = 1;
  let visible = true;

  for (const node of chain) {
    const rad = (rotation * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const lx = node.transform.position.x * scaleX;
    const ly = node.transform.position.y * scaleY;
    x += lx * cos - ly * sin;
    y += lx * sin + ly * cos;
    rotation += node.transform.rotation;
    scaleX *= node.transform.scale.x;
    scaleY *= node.transform.scale.y;
    visible = visible && node.visible;
  }

  return { x, y, rotation, scaleX, scaleY, visible };
}

/**
 * Converts a desired world position back into the node's local position space.
 */
export function worldToLocalPosition(worldPos: Vec2, parentId: string | null, nodes: SceneNode[]): Vec2 {
  if (!parentId) return { x: worldPos.x, y: worldPos.y };
  const parent = getWorldTransform(parentId, nodes);
  const dx = worldPos.x - parent.x;
  const dy = worldPos.y - parent.y;
  const rad = (-parent.rotation * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const rx = dx * cos - dy * sin;
  const ry = dx * sin + dy * cos;
  return {
    x: parent.scaleX !== 0 ? rx / parent.scaleX : rx,
    y: parent.scaleY !== 0 ? ry / parent.scaleY : ry,
  };
}

export function getDescendantIds(rootId: string, nodes: SceneNode[]): Set<string> {
  const result = new Set<string>();
  const stack = [rootId];
  while (stack.length > 0) {
    const id = stack.pop()!;
    for (const node of nodes) {
      if (node.parentId === id && !result.has(node.id)) {
        result.add(node.id);
        stack.push(node.id);
      }
    }
  }
  return result;
}

export function cloneSubtree(rootId: string, nodes: SceneNode[]): { clones: SceneNode[]; newRootId: string | null } {
  const root = nodes.find((n) => n.id === rootId);
  if (!root) return { clones: [], newRootId: null };

  const descendants = getDescendantIds(rootId, nodes);
  const originals = [root, ...nodes.filter((n) => descendants.has(n.id))];
  const idMap = new Map<string, string>();
  for (const n of originals) {
    idMap.set(n.id, createId('node'));
  }

  const clones: SceneNode[] = originals.map((orig) => {
    const newId = idMap.get(orig.id)!;
    const isRoot = orig.id === rootId;
    const mappedComps: ComponentData[] = orig.components.map((c) => ({
      ...JSON.parse(JSON.stringify(c)),
      id: createId('cmp'),
    }));
    return {
      ...orig,
      id: newId,
      name: isRoot ? `${orig.name} Copia` : orig.name,
      parentId: isRoot ? orig.parentId : orig.parentId ? idMap.get(orig.parentId) ?? null : null,
      order: isRoot ? orig.order + 1 : orig.order,
      transform: {
        position: {
          x: orig.transform.position.x + (isRoot ? 32 : 0),
          y: orig.transform.position.y + (isRoot ? 24 : 0),
        },
        rotation: orig.transform.rotation,
        scale: { ...orig.transform.scale },
      },
      components: mappedComps,
    };
  });

  return { clones, newRootId: idMap.get(rootId) ?? null };
}

export function collectSceneAssetRefs(scene: SceneData): string[] {
  const refs = new Set<string>();
  for (const node of scene.nodes) {
    for (const comp of node.components) {
      if ((comp.type === 'SpriteRenderer' || comp.type === 'AnimatedSprite') && comp.props.assetId) {
        refs.add(comp.props.assetId);
      }
    }
  }
  return Array.from(refs);
}

export function collectProjectUsedAssetIds(project: ProjectData): Set<string> {
  const used = new Set<string>();
  for (const scene of project.scenes) {
    for (const ref of collectSceneAssetRefs(scene)) {
      used.add(ref);
    }
  }
  return used;
}

export function getNodeDimensions(node: SceneNode): { width: number; height: number } {
  for (const comp of node.components) {
    if (comp.type === 'SpriteRenderer') {
      return { width: Math.max(16, comp.props.width), height: Math.max(16, comp.props.height) };
    }
    if (comp.type === 'AnimatedSprite') {
      return { width: Math.max(16, comp.props.width), height: Math.max(16, comp.props.height) };
    }
    if (comp.type === 'Camera') {
      return { width: 140, height: 90 };
    }
    if (comp.type === 'RigidBody2D') {
      return comp.props.colliderType === 'circle'
        ? { width: comp.props.colliderRadius * 2, height: comp.props.colliderRadius * 2 }
        : { width: comp.props.colliderWidth, height: comp.props.colliderHeight };
    }
    if (comp.type === 'StaticBody2D') {
      return comp.props.colliderType === 'circle'
        ? { width: comp.props.colliderRadius * 2, height: comp.props.colliderRadius * 2 }
        : { width: comp.props.colliderWidth, height: comp.props.colliderHeight };
    }
    if (comp.type === 'Area2D') {
      return comp.props.shape === 'circle'
        ? { width: comp.props.radius * 2, height: comp.props.radius * 2 }
        : { width: comp.props.width, height: comp.props.height };
    }
  }
  return { width: 44, height: 44 };
}

export function sortTreeSiblings(nodes: SceneNode[], parentId: string | null): SceneNode[] {
  return nodes
    .filter((n) => n.parentId === parentId)
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
}

export function applyAnimationAtTime(nodes: SceneNode[], clip: AnimationClip | null, time: number): SceneNode[] {
  if (!clip || clip.tracks.length === 0) return nodes;
  const clamped = Math.max(0, Math.min(clip.duration, time));

  const map = new Map<string, SceneNode>();
  for (const n of nodes) {
    map.set(n.id, n);
  }

  const cloneNode = (id: string): SceneNode | undefined => {
    const existing = map.get(id);
    if (!existing) return undefined;
    const copy: SceneNode = {
      ...existing,
      transform: {
        position: { ...existing.transform.position },
        rotation: existing.transform.rotation,
        scale: { ...existing.transform.scale },
      },
      components: existing.components.map((c) => ({
        ...c,
        props: { ...c.props },
      })) as ComponentData[],
    };
    map.set(id, copy);
    return copy;
  };

  for (const track of clip.tracks) {
    if (track.keyframes.length === 0) continue;
    const node = cloneNode(track.nodeId);
    if (!node) continue;

    const kfs = [...track.keyframes].sort((a, b) => a.time - b.time);
    let value: number | boolean;

    if (clamped <= kfs[0].time) {
      value = kfs[0].value;
    } else if (clamped >= kfs[kfs.length - 1].time) {
      value = kfs[kfs.length - 1].value;
    } else {
      let prev = kfs[0];
      let next = kfs[1];
      for (let i = 0; i < kfs.length - 1; i++) {
        if (clamped >= kfs[i].time && clamped <= kfs[i + 1].time) {
          prev = kfs[i];
          next = kfs[i + 1];
          break;
        }
      }
      if (typeof prev.value === 'boolean' || typeof next.value === 'boolean' || prev.easing === 'step') {
        value = prev.value;
      } else {
        const span = Math.max(0.0001, next.time - prev.time);
        let t = (clamped - prev.time) / span;
        if (prev.easing === 'ease-in-out') {
          t = t * t * (3 - 2 * t);
        }
        value = prev.value + (next.value - prev.value) * t;
      }
    }

    switch (track.property) {
      case 'position.x':
        if (typeof value === 'number') node.transform.position.x = value;
        break;
      case 'position.y':
        if (typeof value === 'number') node.transform.position.y = value;
        break;
      case 'rotation':
        if (typeof value === 'number') node.transform.rotation = value;
        break;
      case 'scale.x':
        if (typeof value === 'number') node.transform.scale.x = value;
        break;
      case 'scale.y':
        if (typeof value === 'number') node.transform.scale.y = value;
        break;
      case 'visible':
        if (typeof value === 'boolean') node.visible = value;
        break;
      case 'frame': {
        if (typeof value === 'number') {
          const animComp = node.components.find((c) => c.type === 'AnimatedSprite');
          if (animComp && animComp.type === 'AnimatedSprite') {
            animComp.props.currentFrame = Math.max(0, Math.round(value));
          }
        }
        break;
      }
    }
  }

  return nodes.map((n) => map.get(n.id) ?? n);
}
