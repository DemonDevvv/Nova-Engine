import type { RuntimeAdapter, RuntimeDiagnostics } from './adapters';
import { getNodeDimensions, getWorldTransform } from './sceneUtils';
import type { SceneData, SceneNode } from './types';

interface BodyVelocity {
  vx: number;
  vy: number;
}

/**
 * Implementación web mínima para vista previa en el navegador.
 * NO implementa Rapier2D, Kira ni Luau reales; su único objetivo es validar
 * el ciclo de vida Play/Pause/Stop y demostrar movimiento por teclado,
 * gravedad sencilla y detección básica de solapamientos Area2D.
 */
export class WebPreviewRuntime implements RuntimeAdapter {
  readonly id = 'web-preview-runtime';
  readonly label = 'Vista Previa Web (no es el runtime Rust/Rapier2D/Luau)';
  readonly isNativeBackend = false;
  readonly capabilities = [
    'Gravedad básica para RigidBody2D',
    'Colisión simple contra StaticBody2D (AABB)',
    'Detección de entrada en Area2D',
    'Movimiento horizontal opcional con flechas / A-D en nodos con Script',
    'Avance de fotogramas en AnimatedSprite2D',
  ];

  private velocities = new Map<string, BodyVelocity>();
  private activeOverlaps = new Set<string>();
  private elapsedSeconds = 0;

  reset(): void {
    this.velocities.clear();
    this.activeOverlaps.clear();
    this.elapsedSeconds = 0;
  }

  step(
    scene: SceneData,
    deltaSeconds: number,
    pressedKeys: Set<string>,
    gravityY: number
  ): {
    scene: SceneData;
    events: Array<{ level: 'info' | 'warn'; source: string; message: string }>;
    diagnostics: RuntimeDiagnostics;
  } {
    const dt = Math.min(0.05, Math.max(0.001, deltaSeconds));
    this.elapsedSeconds += dt;
    const events: Array<{ level: 'info' | 'warn'; source: string; message: string }> = [];

    const nodes: SceneNode[] = scene.nodes.map((n) => ({
      ...n,
      transform: {
        position: { ...n.transform.position },
        rotation: n.transform.rotation,
        scale: { ...n.transform.scale },
      },
      components: n.components.map((c) => ({ ...c, props: { ...c.props } })) as SceneNode['components'],
    }));

    // Keyboard horizontal axis (left/right or A/D)
    const left = pressedKeys.has('ArrowLeft') || pressedKeys.has('a') || pressedKeys.has('A');
    const right = pressedKeys.has('ArrowRight') || pressedKeys.has('d') || pressedKeys.has('D');
    const up = pressedKeys.has('ArrowUp') || pressedKeys.has('w') || pressedKeys.has('W');
    const axisX = (right ? 1 : 0) - (left ? 1 : 0);

    // Collect static bodies in world space
    const staticBoxes = nodes
      .map((n) => {
        const sb = n.components.find((c) => c.type === 'StaticBody2D' && c.enabled);
        if (!sb || sb.type !== 'StaticBody2D') return null;
        const wt = getWorldTransform(n.id, nodes);
        const w =
          (sb.props.colliderType === 'circle' ? sb.props.colliderRadius * 2 : sb.props.colliderWidth) *
          Math.abs(wt.scaleX);
        const h =
          (sb.props.colliderType === 'circle' ? sb.props.colliderRadius * 2 : sb.props.colliderHeight) *
          Math.abs(wt.scaleY);
        return {
          id: n.id,
          left: wt.x - w / 2,
          right: wt.x + w / 2,
          top: wt.y - h / 2,
          bottom: wt.y + h / 2,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    let activeBodies = 0;

    for (const node of nodes) {
      // AnimatedSprite frame advance
      const anim = node.components.find((c) => c.type === 'AnimatedSprite' && c.enabled);
      if (anim && anim.type === 'AnimatedSprite' && anim.props.playing && anim.props.frameCount > 1) {
        const total = anim.props.frameCount;
        const frameFloat = (this.elapsedSeconds * anim.props.fps) % total;
        anim.props.currentFrame = anim.props.loop
          ? Math.floor(frameFloat)
          : Math.min(total - 1, Math.floor(this.elapsedSeconds * anim.props.fps));
      }

      // Optional preview keyboard movement for nodes with attached script
      const scriptComp = node.components.find((c) => c.type === 'ScriptAttachment' && c.enabled);
      if (
        scriptComp &&
        scriptComp.type === 'ScriptAttachment' &&
        scriptComp.props.enabled &&
        scriptComp.props.enableKeyboardPreview &&
        axisX !== 0
      ) {
        node.transform.position.x += axisX * scriptComp.props.previewSpeed * dt;
      }

      // Basic RigidBody2D simulation
      const rb = node.components.find((c) => c.type === 'RigidBody2D' && c.enabled);
      if (rb && rb.type === 'RigidBody2D') {
        activeBodies++;
        const vel = this.velocities.get(node.id) ?? { vx: 0, vy: 0 };
        vel.vy += gravityY * rb.props.gravityScale * dt;
        vel.vx *= Math.max(0, 1 - rb.props.linearDrag * dt);
        vel.vy *= Math.max(0, 1 - rb.props.linearDrag * dt);

        // Simple jump preview when pressing W / ArrowUp and resting
        if (up && Math.abs(vel.vy) < 12 && scriptComp && scriptComp.type === 'ScriptAttachment' && scriptComp.props.enableKeyboardPreview) {
          vel.vy = -290;
        }

        node.transform.position.x += vel.vx * dt;
        node.transform.position.y += vel.vy * dt;

        const wt = getWorldTransform(node.id, nodes);
        const dim = getNodeDimensions(node);
        const halfW = (dim.width * Math.abs(wt.scaleX)) / 2;
        const halfH = (dim.height * Math.abs(wt.scaleY)) / 2;

        for (const box of staticBoxes) {
          const overlapsX = wt.x + halfW > box.left && wt.x - halfW < box.right;
          const overlapsY = wt.y + halfH > box.top && wt.y - halfH < box.bottom;
          if (overlapsX && overlapsY && vel.vy >= 0 && wt.y < box.top + 28) {
            const penetration = wt.y + halfH - box.top;
            node.transform.position.y -= penetration;
            if (Math.abs(vel.vy) > 60 && rb.props.restitution > 0) {
              vel.vy = -vel.vy * rb.props.restitution;
            } else {
              vel.vy = 0;
            }
          }
        }

        // Prevent falling endlessly during preview
        if (node.transform.position.y > 460) {
          node.transform.position.y = -40;
          vel.vy = 0;
        }

        this.velocities.set(node.id, vel);
      }
    }

    // Check Area2D overlaps
    const areas = nodes.filter((n) => n.components.some((c) => c.type === 'Area2D' && c.enabled));
    const currentOverlaps = new Set<string>();
    for (const areaNode of areas) {
      const areaComp = areaNode.components.find((c) => c.type === 'Area2D' && c.enabled);
      if (!areaComp || areaComp.type !== 'Area2D' || !areaComp.props.monitoring) continue;
      const awt = getWorldTransform(areaNode.id, nodes);
      const aw = (areaComp.props.shape === 'circle' ? areaComp.props.radius * 2 : areaComp.props.width) * Math.abs(awt.scaleX);
      const ah = (areaComp.props.shape === 'circle' ? areaComp.props.radius * 2 : areaComp.props.height) * Math.abs(awt.scaleY);

      for (const other of nodes) {
        if (other.id === areaNode.id) continue;
        if (!other.components.some((c) => c.type === 'RigidBody2D' || c.type === 'SpriteRenderer')) continue;
        const owt = getWorldTransform(other.id, nodes);
        const odim = getNodeDimensions(other);
        const ow = odim.width * Math.abs(owt.scaleX);
        const oh = odim.height * Math.abs(owt.scaleY);

        const hit =
          awt.x - aw / 2 < owt.x + ow / 2 &&
          awt.x + aw / 2 > owt.x - ow / 2 &&
          awt.y - ah / 2 < owt.y + oh / 2 &&
          awt.y + ah / 2 > owt.y - oh / 2;

        if (hit) {
          const key = `${areaNode.id}:${other.id}`;
          currentOverlaps.add(key);
          if (!this.activeOverlaps.has(key)) {
            events.push({
              level: 'info',
              source: 'Area2D',
              message: `"${other.name}" entró en "${areaNode.name}" (capa: ${areaComp.props.layer}).`,
            });
          }
        }
      }
    }
    this.activeOverlaps = currentOverlaps;

    return {
      scene: { ...scene, nodes },
      events,
      diagnostics: {
        activeBodies,
        areaOverlaps: currentOverlaps.size,
        elapsedSeconds: this.elapsedSeconds,
        fpsEstimate: Math.round(1 / dt),
      },
    };
  }
}
