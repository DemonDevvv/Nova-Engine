import { getNodeDimensions, getWorldTransform } from '../../core/sceneUtils';
import type { AssetItem, EditMode, SceneData, SceneNode, ViewportCamera } from '../../core/types';

export interface RenderOptions {
  width: number;
  height: number;
  dpr: number;
  scene: SceneData;
  assets: AssetItem[];
  camera: ViewportCamera;
  selectedNodeIds: string[];
  editMode: EditMode;
  showGrid: boolean;
  showGuides: boolean;
  showColliders: boolean;
  gridSize: number;
  isGameView: boolean;
  imageCache: Map<string, HTMLImageElement>;
  onImageLoaded?: () => void;
}

/**
 * Módulo de renderizado Canvas 2D completamente desacoplado de React.
 * Representa la frontera que en el motor nativo en Rust será reemplazada por
 * un renderer 2D basado en wgpu + naga.
 */
export function renderSceneCanvas(ctx: CanvasRenderingContext2D, opts: RenderOptions): void {
  const { width, height, dpr, scene, camera, showGrid, showGuides, isGameView } = opts;

  ctx.save();
  ctx.scale(dpr, dpr);

  // Determine effective camera (MainCamera node in Game View, editor camera in Scene View)
  let effectiveCam = camera;
  let mainCamSize: { w: number; h: number } | null = null;
  if (isGameView) {
    const camNode = scene.nodes.find((n) =>
      n.components.some((c) => c.type === 'Camera' && c.enabled && c.props.isMain)
    );
    if (camNode) {
      const camComp = camNode.components.find((c) => c.type === 'Camera' && c.enabled && c.props.isMain);
      const wt = getWorldTransform(camNode.id, scene.nodes);
      if (camComp && camComp.type === 'Camera') {
        const fitScale = Math.min(
          (width - 48) / camComp.props.viewportWidth,
          (height - 48) / camComp.props.viewportHeight
        );
        effectiveCam = {
          x: wt.x,
          y: wt.y,
          zoom: Math.max(0.2, Math.min(fitScale, 1.8) * camComp.props.zoom),
        };
        mainCamSize = { w: camComp.props.viewportWidth, h: camComp.props.viewportHeight };
      }
    }
  }

  // Background fill
  ctx.fillStyle = isGameView ? '#09090d' : scene.backgroundColor || '#111118';
  ctx.fillRect(0, 0, width, height);

  // World transform
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.scale(effectiveCam.zoom, effectiveCam.zoom);
  ctx.translate(-effectiveCam.x, -effectiveCam.y);

  // If Game View has camera frame, clip to camera viewport background
  if (isGameView && mainCamSize) {
    ctx.fillStyle = scene.backgroundColor || '#111118';
    ctx.fillRect(-mainCamSize.w / 2 + effectiveCam.x, -mainCamSize.h / 2 + effectiveCam.y, mainCamSize.w, mainCamSize.h);
  }

  // Grid & Axes (Scene View only)
  if (!isGameView && showGrid) {
    drawGrid(ctx, width, height, effectiveCam, Math.max(8, opts.gridSize));
  }
  if (!isGameView && showGuides) {
    drawAxes(ctx, width, height, effectiveCam);
  }

  // Sort nodes by zIndex for clean sprite layering
  const assetMap = new Map<string, AssetItem>();
  for (const a of opts.assets) assetMap.set(a.id, a);

  const ordered = [...scene.nodes].sort((a, b) => {
    const za = getNodeZIndex(a);
    const zb = getNodeZIndex(b);
    return za - zb || a.order - b.order;
  });

  // Draw Nodes
  for (const node of ordered) {
    const wt = getWorldTransform(node.id, scene.nodes);
    if (!wt.visible) continue;

    ctx.save();
    ctx.translate(wt.x, wt.y);
    ctx.rotate((wt.rotation * Math.PI) / 180);
    ctx.scale(wt.scaleX, wt.scaleY);

    drawNodeVisuals(ctx, node, assetMap, opts.imageCache, !isGameView && opts.showColliders, isGameView, opts.onImageLoaded);

    ctx.restore();
  }

  // Draw Selection Bounds & Gizmos (Scene View only)
  if (!isGameView && opts.selectedNodeIds.length > 0) {
    for (const id of opts.selectedNodeIds) {
      const node = scene.nodes.find((n) => n.id === id);
      if (!node) continue;
      const wt = getWorldTransform(node.id, scene.nodes);
      const dim = getNodeDimensions(node);
      drawSelectionOutline(ctx, wt.x, wt.y, wt.rotation, wt.scaleX, wt.scaleY, dim.width, dim.height, effectiveCam.zoom);
    }

    const primary = scene.nodes.find((n) => n.id === opts.selectedNodeIds[0]);
    if (primary) {
      const wt = getWorldTransform(primary.id, scene.nodes);
      drawGizmo(ctx, wt.x, wt.y, effectiveCam.zoom, opts.editMode);
    }
  }

  // Draw Game View Frame
  if (isGameView && mainCamSize) {
    ctx.strokeStyle = 'rgba(139, 92, 246, 0.5)';
    ctx.lineWidth = 1.5 / effectiveCam.zoom;
    ctx.strokeRect(
      effectiveCam.x - mainCamSize.w / 2,
      effectiveCam.y - mainCamSize.h / 2,
      mainCamSize.w,
      mainCamSize.h
    );
  }

  ctx.restore();
  ctx.restore();
}

function getNodeZIndex(node: SceneNode): number {
  const sr = node.components.find((c) => c.type === 'SpriteRenderer');
  if (sr && sr.type === 'SpriteRenderer') return sr.props.zIndex;
  if (node.type === 'StaticBody2D') return -2;
  if (node.type === 'Area2D') return -1;
  return 0;
}

function drawGrid(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  camera: ViewportCamera,
  gridSize: number
): void {
  const halfW = width / (2 * camera.zoom);
  const halfH = height / (2 * camera.zoom);
  const minX = Math.floor((camera.x - halfW) / gridSize) * gridSize;
  const maxX = Math.ceil((camera.x + halfW) / gridSize) * gridSize;
  const minY = Math.floor((camera.y - halfH) / gridSize) * gridSize;
  const maxY = Math.ceil((camera.y + halfH) / gridSize) * gridSize;

  const step = camera.zoom < 0.45 ? gridSize * 4 : gridSize;
  const major = step * 4;

  // Minor grid
  ctx.beginPath();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
  ctx.lineWidth = 1 / camera.zoom;
  for (let x = minX; x <= maxX; x += step) {
    if (x % major === 0) continue;
    ctx.moveTo(x, minY);
    ctx.lineTo(x, maxY);
  }
  for (let y = minY; y <= maxY; y += step) {
    if (y % major === 0) continue;
    ctx.moveTo(minX, y);
    ctx.lineTo(maxX, y);
  }
  ctx.stroke();

  // Major grid
  ctx.beginPath();
  ctx.strokeStyle = 'rgba(167, 139, 250, 0.095)';
  ctx.lineWidth = 1 / camera.zoom;
  const majorMinX = Math.floor(minX / major) * major;
  const majorMinY = Math.floor(minY / major) * major;
  for (let x = majorMinX; x <= maxX; x += major) {
    ctx.moveTo(x, minY);
    ctx.lineTo(x, maxY);
  }
  for (let y = majorMinY; y <= maxY; y += major) {
    ctx.moveTo(minX, y);
    ctx.lineTo(maxX, y);
  }
  ctx.stroke();
}

function drawAxes(ctx: CanvasRenderingContext2D, width: number, height: number, camera: ViewportCamera): void {
  const halfW = width / (2 * camera.zoom);
  const halfH = height / (2 * camera.zoom);

  // X Axis
  ctx.beginPath();
  ctx.strokeStyle = 'rgba(244, 63, 94, 0.45)';
  ctx.lineWidth = 1.4 / camera.zoom;
  ctx.moveTo(camera.x - halfW, 0);
  ctx.lineTo(camera.x + halfW, 0);
  ctx.stroke();

  // Y Axis
  ctx.beginPath();
  ctx.strokeStyle = 'rgba(16, 185, 129, 0.45)';
  ctx.lineWidth = 1.4 / camera.zoom;
  ctx.moveTo(0, camera.y - halfH);
  ctx.lineTo(0, camera.y + halfH);
  ctx.stroke();

  // Origin marker
  ctx.fillStyle = '#c4b5fd';
  ctx.beginPath();
  ctx.arc(0, 0, 3.2 / camera.zoom, 0, Math.PI * 2);
  ctx.fill();
}

function drawNodeVisuals(
  ctx: CanvasRenderingContext2D,
  node: SceneNode,
  assetMap: Map<string, AssetItem>,
  imageCache: Map<string, HTMLImageElement>,
  showColliders: boolean,
  isGameView: boolean,
  onImageLoaded?: () => void
): void {
  let drewVisual = false;

  for (const comp of node.components) {
    if (!comp.enabled) continue;

    if (comp.type === 'SpriteRenderer') {
      drewVisual = true;
      const { width: w, height: h, tint, opacity, flipX, flipY, assetId } = comp.props;
      ctx.save();
      ctx.globalAlpha = opacity;
      ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);

      const asset = assetId ? assetMap.get(assetId) : undefined;
      if (asset) {
        let img = imageCache.get(asset.id);
        if (!img) {
          img = new Image();
          img.onload = () => onImageLoaded?.();
          img.src = asset.dataUrl;
          imageCache.set(asset.id, img);
        }
        if (img.complete && img.naturalWidth > 0) {
          ctx.drawImage(img, -w / 2, -h / 2, w, h);
        } else {
          drawProceduralSprite(ctx, w, h, tint);
        }
      } else {
        drawProceduralSprite(ctx, w, h, tint);
      }
      ctx.restore();
    }

    if (comp.type === 'AnimatedSprite') {
      drewVisual = true;
      const { width: w, height: h, tint, assetId, frameCount, currentFrame } = comp.props;
      const asset = assetId ? assetMap.get(assetId) : undefined;
      if (asset) {
        let img = imageCache.get(asset.id);
        if (!img) {
          img = new Image();
          img.onload = () => onImageLoaded?.();
          img.src = asset.dataUrl;
          imageCache.set(asset.id, img);
        }
        if (img.complete && img.naturalWidth > 0) {
          const fw = img.naturalWidth / Math.max(1, frameCount);
          const idx = currentFrame % Math.max(1, frameCount);
          ctx.drawImage(img, idx * fw, 0, fw, img.naturalHeight, -w / 2, -h / 2, w, h);
        } else {
          drawAnimatedPlaceholder(ctx, w, h, tint, currentFrame, frameCount);
        }
      } else {
        drawAnimatedPlaceholder(ctx, w, h, tint, currentFrame, frameCount);
      }
    }

    if (comp.type === 'StaticBody2D') {
      const { colliderType, colliderWidth: w, colliderHeight: h, colliderRadius: r } = comp.props;
      drewVisual = true;
      ctx.save();
      ctx.fillStyle = 'rgba(100, 116, 139, 0.28)';
      ctx.strokeStyle = showColliders ? '#94a3b8' : 'rgba(148, 163, 184, 0.5)';
      ctx.lineWidth = 1.5;
      if (colliderType === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillRect(-w / 2, -h / 2, w, h);
        ctx.strokeRect(-w / 2, -h / 2, w, h);
      }
      ctx.restore();
    }

    if (comp.type === 'RigidBody2D' && showColliders) {
      const { colliderType, colliderWidth: w, colliderHeight: h, colliderRadius: r } = comp.props;
      ctx.save();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([5, 4]);
      if (colliderType === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.strokeRect(-w / 2, -h / 2, w, h);
      }
      ctx.restore();
    }

    if (comp.type === 'Area2D' && !isGameView) {
      drewVisual = true;
      const { shape, width: w, height: h, radius: r, layer } = comp.props;
      ctx.save();
      ctx.fillStyle = 'rgba(16, 185, 129, 0.12)';
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([6, 4]);
      if (shape === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillRect(-w / 2, -h / 2, w, h);
        ctx.strokeRect(-w / 2, -h / 2, w, h);
      }
      ctx.setLineDash([]);
      ctx.fillStyle = '#6ee7b7';
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(layer || 'area', 0, shape === 'circle' ? -r - 5 : -h / 2 - 5);
      ctx.restore();
    }

    if (comp.type === 'Camera' && !isGameView) {
      drewVisual = true;
      const { viewportWidth: w, viewportHeight: h, isMain } = comp.props;
      ctx.save();
      ctx.strokeStyle = isMain ? 'rgba(56, 189, 248, 0.72)' : 'rgba(56, 189, 248, 0.35)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([8, 6]);
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      ctx.setLineDash([]);
      // Camera icon reticle
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-9, -6, 14, 12);
      ctx.beginPath();
      ctx.moveTo(5, -3);
      ctx.lineTo(12, -7);
      ctx.lineTo(12, 7);
      ctx.lineTo(5, 3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    if (comp.type === 'AudioPlayer2D' && !isGameView) {
      drewVisual = true;
      ctx.save();
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(34, 211, 238, 0.25)';
      ctx.fill();
      ctx.strokeStyle = '#22d3ee';
      ctx.beginPath();
      ctx.moveTo(-4, -3);
      ctx.lineTo(-1, -3);
      ctx.lineTo(3, -6);
      ctx.lineTo(3, 6);
      ctx.lineTo(-1, 3);
      ctx.lineTo(-4, 3);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }
  }

  // Generic Node2D pivot marker
  if (!drewVisual && !isGameView) {
    ctx.save();
    ctx.strokeStyle = '#a78bfa';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.lineTo(8, 0);
    ctx.moveTo(0, -8);
    ctx.lineTo(0, 8);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#8b5cf6';
    ctx.fill();
    ctx.restore();
  }
}

function drawProceduralSprite(ctx: CanvasRenderingContext2D, w: number, h: number, tint: string): void {
  const r = Math.min(8, w * 0.14, h * 0.14);
  ctx.fillStyle = tint;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, r);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Subtle inner geometric mark so rotation is clearly readable
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.beginPath();
  ctx.moveTo(0, -h * 0.26);
  ctx.lineTo(w * 0.2, h * 0.16);
  ctx.lineTo(-w * 0.2, h * 0.16);
  ctx.closePath();
  ctx.fill();
}

function drawAnimatedPlaceholder(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  tint: string,
  frame: number,
  total: number
): void {
  const ratio = total > 1 ? (frame % total) / total : 0;
  ctx.save();
  ctx.rotate(ratio * Math.PI * 2);
  ctx.fillStyle = tint;
  ctx.beginPath();
  ctx.arc(0, 0, Math.min(w, h) / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#141419';
  ctx.beginPath();
  ctx.arc(w * 0.18, 0, Math.max(2, w * 0.12), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSelectionOutline(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rotDeg: number,
  scaleX: number,
  scaleY: number,
  w: number,
  h: number,
  zoom: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((rotDeg * Math.PI) / 180);
  ctx.scale(scaleX, scaleY);
  ctx.strokeStyle = '#a78bfa';
  ctx.lineWidth = 1.8 / (zoom * Math.max(0.25, Math.min(Math.abs(scaleX), Math.abs(scaleY))));
  const pad = 4;
  ctx.strokeRect(-w / 2 - pad, -h / 2 - pad, w + pad * 2, h + pad * 2);
  ctx.restore();
}

function drawGizmo(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  zoom: number,
  editMode: EditMode
): void {
  const len = 54 / zoom;
  ctx.save();
  ctx.translate(x, y);

  if (editMode === 'move' || editMode === 'select') {
    // X axis arrow (red)
    ctx.strokeStyle = '#f43f5e';
    ctx.fillStyle = '#f43f5e';
    ctx.lineWidth = 2.2 / zoom;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(len, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(len + 8 / zoom, 0);
    ctx.lineTo(len - 2 / zoom, -5 / zoom);
    ctx.lineTo(len - 2 / zoom, 5 / zoom);
    ctx.closePath();
    ctx.fill();

    // Y axis arrow (emerald)
    ctx.strokeStyle = '#10b981';
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, len);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, len + 8 / zoom);
    ctx.lineTo(-5 / zoom, len - 2 / zoom);
    ctx.lineTo(5 / zoom, len - 2 / zoom);
    ctx.closePath();
    ctx.fill();

    // Center handle
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#7c3aed';
    ctx.lineWidth = 1.6 / zoom;
    ctx.beginPath();
    ctx.arc(0, 0, 4.5 / zoom, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (editMode === 'rotate') {
    ctx.strokeStyle = '#a78bfa';
    ctx.lineWidth = 2.2 / zoom;
    ctx.beginPath();
    ctx.arc(0, 0, len * 0.85, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#c4b5fd';
    ctx.beginPath();
    ctx.arc(len * 0.85, 0, 5 / zoom, 0, Math.PI * 2);
    ctx.fill();
  } else if (editMode === 'scale') {
    const s = 8 / zoom;
    ctx.strokeStyle = '#f43f5e';
    ctx.fillStyle = '#f43f5e';
    ctx.lineWidth = 2 / zoom;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(len, 0);
    ctx.stroke();
    ctx.fillRect(len - s / 2, -s / 2, s, s);

    ctx.strokeStyle = '#10b981';
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, len);
    ctx.stroke();
    ctx.fillRect(-s / 2, len - s / 2, s, s);

    ctx.fillStyle = '#a78bfa';
    ctx.fillRect(-s / 2, -s / 2, s, s);
  }

  ctx.restore();
}

export function hitTestNode(
  worldX: number,
  worldY: number,
  scene: SceneData
): SceneNode | null {
  // Reverse order so top-most nodes are selected first
  const candidates = [...scene.nodes].reverse();
  for (const node of candidates) {
    if (node.locked) continue;
    const wt = getWorldTransform(node.id, scene.nodes);
    if (!wt.visible) continue;
    const dim = getNodeDimensions(node);
    const dx = worldX - wt.x;
    const dy = worldY - wt.y;
    const rad = (-wt.rotation * Math.PI) / 180;
    const lx = dx * Math.cos(rad) - dy * Math.sin(rad);
    const ly = dx * Math.sin(rad) + dy * Math.cos(rad);
    const hw = Math.max(18, (dim.width * Math.abs(wt.scaleX)) / 2);
    const hh = Math.max(18, (dim.height * Math.abs(wt.scaleY)) / 2);
    if (Math.abs(lx) <= hw && Math.abs(ly) <= hh) {
      return node;
    }
  }
  return null;
}

export function hitTestGizmo(
  worldX: number,
  worldY: number,
  node: SceneNode,
  scene: SceneData,
  zoom: number,
  editMode: EditMode
): 'x' | 'y' | 'free' | 'rotate' | null {
  const wt = getWorldTransform(node.id, scene.nodes);
  const dx = worldX - wt.x;
  const dy = worldY - wt.y;
  const len = 54 / zoom;
  const tol = 12 / zoom;

  if (editMode === 'rotate') {
    const dist = Math.hypot(dx, dy);
    if (Math.abs(dist - len * 0.85) < tol) return 'rotate';
    return null;
  }

  if (Math.hypot(dx, dy) < tol) return 'free';
  if (dx >= 0 && dx <= len + tol && Math.abs(dy) < tol) return 'x';
  if (dy >= 0 && dy <= len + tol && Math.abs(dx) < tol) return 'y';
  return null;
}
