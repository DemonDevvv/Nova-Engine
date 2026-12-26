import React, { useMemo, useState } from 'react';
import {
  Pause,
  Play,
  Plus,
  Repeat,
  Square,
  Trash2,
} from 'lucide-react';
import type { AnimatableProperty } from '../core/types';
import { useEditor } from '../store/editorStore';

const ANIMATABLE_PROPS: Array<{ key: AnimatableProperty; label: string }> = [
  { key: 'position.x', label: 'Position X' },
  { key: 'position.y', label: 'Position Y' },
  { key: 'rotation', label: 'Rotation' },
  { key: 'scale.x', label: 'Scale X' },
  { key: 'scale.y', label: 'Scale Y' },
  { key: 'visible', label: 'Visible' },
  { key: 'frame', label: 'Sprite Frame' },
];

export const AnimationPanel: React.FC = () => {
  const editor = useEditor();
  const [newTrackProp, setNewTrackProp] = useState<AnimatableProperty>('position.x');
  const [newClipName, setNewClipName] = useState('');
  const [showNewClip, setShowNewClip] = useState(false);

  const clip = useMemo(
    () =>
      editor.project.animations.find((c) => c.id === editor.activeClipId) ??
      editor.project.animations[0] ??
      null,
    [editor.project.animations, editor.activeClipId]
  );

  const readCurrentValue = (nodeId: string, prop: AnimatableProperty): number | boolean => {
    const node = editor.activeScene.nodes.find((n) => n.id === nodeId);
    if (!node) return 0;
    switch (prop) {
      case 'position.x':
        return node.transform.position.x;
      case 'position.y':
        return node.transform.position.y;
      case 'rotation':
        return node.transform.rotation;
      case 'scale.x':
        return node.transform.scale.x;
      case 'scale.y':
        return node.transform.scale.y;
      case 'visible':
        return node.visible;
      case 'frame': {
        const ac = node.components.find((c) => c.type === 'AnimatedSprite');
        return ac && ac.type === 'AnimatedSprite' ? ac.props.currentFrame : 0;
      }
    }
  };

  const ticks = useMemo(() => {
    if (!clip) return [];
    const count = Math.max(2, Math.round(clip.duration * 4));
    const arr: number[] = [];
    for (let i = 0; i <= count; i++) {
      arr.push((clip.duration * i) / count);
    }
    return arr;
  }, [clip]);

  const handleRulerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!clip) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    editor.setAnimTime(Number((ratio * clip.duration).toFixed(2)));
  };

  return (
    <div className="h-full flex flex-col bg-[#121218] min-h-0 select-none">
      {/* Toolbar */}
      <div className="h-9 px-2.5 border-b border-[#242432] bg-[#16161e] flex items-center justify-between gap-2 shrink-0 overflow-x-auto">
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={!clip}
            onClick={() => editor.setAnimPlaying(!editor.animPlaying)}
            title={editor.animPlaying ? 'Pausar' : 'Reproducir'}
            className={`p-1 rounded transition-colors ${
              editor.animPlaying
                ? 'bg-violet-600 text-white'
                : 'bg-[#232333] hover:bg-violet-600 text-[#d8d8e6] hover:text-white disabled:opacity-40'
            }`}
          >
            {editor.animPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            disabled={!clip}
            onClick={() => {
              editor.setAnimPlaying(false);
              editor.setAnimTime(0);
            }}
            title="Detener y volver a 0s"
            className="p-1 rounded bg-[#232333] hover:bg-[#323246] text-[#c8c8dc] disabled:opacity-40"
          >
            <Square className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!clip}
            onClick={() => clip && editor.updateAnimationClip(clip.id, { loop: !clip.loop })}
            title="Repetir (Loop)"
            className={`p-1 rounded transition-colors ${
              clip?.loop ? 'bg-violet-500/25 text-violet-300' : 'text-[#7e7e98] hover:text-white'
            }`}
          >
            <Repeat className="w-3.5 h-3.5" />
          </button>

          <span className="text-[11px] font-mono tabular-nums text-[#cfcfdf] pl-1 min-w-[78px]">
            {editor.animTime.toFixed(2)}s / {(clip?.duration ?? 0).toFixed(2)}s
          </span>

          <div className="w-[1px] h-4 bg-[#2c2c3d] mx-1" />

          <select
            value={clip?.id ?? ''}
            onChange={(e) => {
              editor.setActiveClipId(e.target.value || null);
              editor.setAnimTime(0);
              editor.setAnimPlaying(false);
            }}
            className="h-6 px-1.5 bg-[#0f0f14] border border-[#2c2c3c] rounded text-[11px] text-[#e6e6f2] outline-none"
          >
            {editor.project.animations.length === 0 && <option value="">Sin clips</option>}
            {editor.project.animations.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowNewClip((v) => !v)}
            title="Nuevo clip de animación"
            className="h-6 px-2 bg-[#232333] hover:bg-violet-600 text-[11px] text-[#dedeea] hover:text-white rounded flex items-center gap-1"
          >
            <Plus className="w-3 h-3" />
            Clip
          </button>
          {showNewClip && (
            <div className="flex items-center gap-1">
              <input
                type="text"
                autoFocus
                value={newClipName}
                onChange={(e) => setNewClipName(e.target.value)}
                placeholder="Nombre"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    editor.createAnimationClip(newClipName || 'NuevaAnim');
                    setNewClipName('');
                    setShowNewClip(false);
                  }
                }}
                className="w-28 h-6 px-1.5 bg-[#0f0f14] border border-violet-500 rounded text-[11px] text-white outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  editor.createAnimationClip(newClipName || 'NuevaAnim');
                  setNewClipName('');
                  setShowNewClip(false);
                }}
                className="h-6 px-2 bg-violet-600 text-white rounded text-[11px]"
              >
                Crear
              </button>
            </div>
          )}
        </div>

        {/* Duration / FPS / Add Track */}
        {clip && (
          <div className="flex items-center gap-2 shrink-0">
            <label className="flex items-center gap-1 text-[11px] text-[#9696ac]">
              Duración
              <input
                type="number"
                step={0.5}
                min={0.5}
                max={60}
                value={clip.duration}
                onChange={(e) =>
                  editor.updateAnimationClip(clip.id, {
                    duration: Math.max(0.5, Math.min(60, parseFloat(e.target.value) || 1)),
                  })
                }
                className="w-14 h-6 px-1.5 bg-[#0f0f14] border border-[#2c2c3c] rounded text-[11px] font-mono tabular-nums text-white outline-none"
              />
              s
            </label>
            <label className="flex items-center gap-1 text-[11px] text-[#9696ac]">
              FPS
              <input
                type="number"
                min={1}
                max={120}
                value={clip.fps}
                onChange={(e) =>
                  editor.updateAnimationClip(clip.id, {
                    fps: Math.max(1, Math.min(120, Math.round(parseFloat(e.target.value) || 24))),
                  })
                }
                className="w-12 h-6 px-1.5 bg-[#0f0f14] border border-[#2c2c3c] rounded text-[11px] font-mono tabular-nums text-white outline-none"
              />
            </label>

            <div className="w-[1px] h-4 bg-[#2c2c3d]" />

            <select
              value={newTrackProp}
              onChange={(e) => setNewTrackProp(e.target.value as AnimatableProperty)}
              className="h-6 px-1.5 bg-[#0f0f14] border border-[#2c2c3c] rounded text-[11px] text-[#e6e6f2] outline-none"
            >
              {ANIMATABLE_PROPS.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!editor.primarySelectedNode}
              onClick={() => {
                if (!editor.primarySelectedNode) return;
                editor.addAnimationTrack(clip.id, editor.primarySelectedNode.id, newTrackProp);
              }}
              title="Añadir pista para el objeto seleccionado"
              className="h-6 px-2 bg-violet-600 hover:bg-violet-500 disabled:opacity-40 text-white rounded text-[11px] font-medium whitespace-nowrap"
            >
              + Pista
            </button>
            <button
              type="button"
              onClick={() => editor.deleteAnimationClip(clip.id)}
              title="Eliminar clip actual"
              className="p-1 text-[#7e7e98] hover:text-rose-400"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Timeline area */}
      {!clip ? (
        <div className="flex-1 flex items-center justify-center text-xs text-[#7c7c94]">
          Crea un clip de animación para añadir pistas y fotogramas clave.
        </div>
      ) : (
        <div className="flex-1 overflow-auto min-h-0 flex flex-col">
          {/* Ruler row */}
          <div className="flex border-b border-[#242432] bg-[#15151d] shrink-0">
            <div className="w-56 px-3 h-7 flex items-center text-[11px] text-[#8d8da4] border-r border-[#242432] shrink-0">
              Pista / Propiedad
            </div>
            <div
              className="flex-1 h-7 relative cursor-pointer min-w-[360px]"
              onClick={handleRulerClick}
            >
              {ticks.map((t, i) => {
                const left = (t / clip.duration) * 100;
                return (
                  <div
                    key={i}
                    style={{ left: `${left}%` }}
                    className="absolute top-0 bottom-0 flex flex-col justify-end pointer-events-none"
                  >
                    <span className="text-[9px] font-mono tabular-nums text-[#787890] -translate-x-1/2 mb-0.5">
                      {t.toFixed(1)}s
                    </span>
                    <div className="w-[1px] h-2 bg-[#36364a]" />
                  </div>
                );
              })}
              {/* Playhead marker */}
              <div
                style={{ left: `${Math.min(100, (editor.animTime / clip.duration) * 100)}%` }}
                className="absolute top-0 bottom-0 w-[2px] bg-violet-400 pointer-events-none z-10"
              />
            </div>
          </div>

          {/* Tracks */}
          <div className="flex-1 divide-y divide-[#1e1e29]">
            {clip.tracks.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-[#76768d]">
                Selecciona un objeto en la jerarquía y pulsa "+ Pista" para animar una propiedad.
              </div>
            ) : (
              clip.tracks.map((track) => {
                const node = editor.activeScene.nodes.find((n) => n.id === track.nodeId);
                return (
                  <div key={track.id} className="flex h-9 items-stretch hover:bg-[#171720]">
                    <div className="w-56 px-2.5 border-r border-[#242432] flex items-center justify-between gap-1 shrink-0">
                      <div className="min-w-0">
                        <div className="text-[11px] text-[#dedeea] truncate">
                          {node ? node.name : 'Nodo eliminado'}
                        </div>
                        <div className="text-[10px] font-mono text-violet-300 truncate">
                          {track.property}
                        </div>
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            const val = readCurrentValue(track.nodeId, track.property);
                            editor.upsertKeyframe(clip.id, track.id, editor.animTime, val, 'ease-in-out');
                            editor.notify('info', `Keyframe en ${editor.animTime.toFixed(2)}s`);
                          }}
                          title="Insertar keyframe con valor actual"
                          className="px-1.5 py-0.5 text-[10px] bg-violet-600/20 hover:bg-violet-600 text-violet-200 hover:text-white rounded"
                        >
                          +KF
                        </button>
                        <button
                          type="button"
                          onClick={() => editor.deleteAnimationTrack(clip.id, track.id)}
                          title="Eliminar pista"
                          className="p-1 text-[#787890] hover:text-rose-400"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    <div
                      className="flex-1 relative min-w-[360px] cursor-crosshair"
                      onDoubleClick={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                        const t = Number((ratio * clip.duration).toFixed(2));
                        const val = readCurrentValue(track.nodeId, track.property);
                        editor.upsertKeyframe(clip.id, track.id, t, val, 'linear');
                      }}
                    >
                      {/* Playhead line */}
                      <div
                        style={{ left: `${Math.min(100, (editor.animTime / clip.duration) * 100)}%` }}
                        className="absolute top-0 bottom-0 w-[1px] bg-violet-500/60 pointer-events-none"
                      />

                      {track.keyframes.map((kf) => {
                        const left = Math.min(100, Math.max(0, (kf.time / clip.duration) * 100));
                        return (
                          <button
                            key={kf.id}
                            type="button"
                            onClick={() => editor.setAnimTime(kf.time)}
                            onContextMenu={(e) => {
                              e.preventDefault();
                              editor.deleteKeyframe(clip.id, track.id, kf.id);
                            }}
                            style={{ left: `${left}%` }}
                            title={`${kf.time.toFixed(2)}s = ${String(kf.value)} (clic derecho para eliminar)`}
                            className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-3 h-3 rotate-45 bg-violet-400 hover:bg-white border border-[#121218] transition-colors z-10"
                          />
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
