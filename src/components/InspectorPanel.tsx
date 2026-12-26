import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Plus,
  Trash2,
} from 'lucide-react';
import type { ComponentData, ComponentType, CustomComponentField } from '../core/types';
import { useEditor } from '../store/editorStore';
import { NodeTypeIcon } from './HierarchyPanel';

const COMPONENT_CATALOG: Array<{ type: ComponentType; label: string; desc: string }> = [
  { type: 'SpriteRenderer', label: 'SpriteRenderer', desc: 'Renderiza imagen o primitiva 2D' },
  { type: 'AnimatedSprite', label: 'AnimatedSprite', desc: 'Sprite por hoja de fotogramas' },
  { type: 'Camera', label: 'Camera', desc: 'Encuadre y zoom de vista de juego' },
  { type: 'RigidBody2D', label: 'RigidBody2D', desc: 'Cuerpo dinámico con gravedad' },
  { type: 'StaticBody2D', label: 'StaticBody2D', desc: 'Colisionador estático' },
  { type: 'Area2D', label: 'Area2D', desc: 'Zona de detección / trigger' },
  { type: 'AudioPlayer2D', label: 'AudioPlayer2D', desc: 'Emisor de audio posicional' },
  { type: 'ScriptAttachment', label: 'ScriptAttachment', desc: 'Vincular archivo .luau / .lua' },
  { type: 'Custom', label: 'Personalizado...', desc: 'Componente extensible propio' },
];

const NumField: React.FC<{
  label: string;
  value: number;
  step?: number;
  min?: number;
  max?: number;
  onChange: (val: number) => void;
}> = ({ label, value, step = 1, min, max, onChange }) => (
  <label className="flex items-center gap-1.5 min-w-0">
    <span className="text-[11px] text-[#8d8da4] shrink-0">{label}</span>
    <input
      type="number"
      step={step}
      min={min}
      max={max}
      value={Number.isFinite(value) ? Number(value.toFixed(2)) : 0}
      onChange={(e) => {
        const parsed = parseFloat(e.target.value);
        if (Number.isFinite(parsed)) onChange(parsed);
      }}
      className="w-full min-w-0 h-6 px-1.5 bg-[#0f0f14] border border-[#2c2c3c] focus:border-violet-500 rounded text-[11px] font-mono tabular-nums text-[#ececf1] outline-none"
    />
  </label>
);

const RowLabel: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="grid grid-cols-[96px_1fr] items-center gap-2">
    <span className="text-[11px] text-[#9898ab] truncate">{label}</span>
    <div className="min-w-0">{children}</div>
  </div>
);

export const InspectorPanel: React.FC = () => {
  const editor = useEditor();
  const node = editor.primarySelectedNode;
  const [showAddComp, setShowAddComp] = useState(false);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [newFieldKey, setNewFieldKey] = useState('');
  const [newFieldType, setNewFieldType] = useState<CustomComponentField['type']>('number');

  const toggleCollapse = (id: string) => setCollapsed((p) => ({ ...p, [id]: !p[id] }));

  if (!node) {
    return (
      <aside className="h-full bg-[#141419] flex flex-col select-none">
        <div className="h-8 px-2.5 bg-[#1a1a22] border-b border-[#2a2a38] flex items-center justify-between shrink-0">
          <span className="text-[11px] font-semibold tracking-wide text-[#d4d4e3]">Inspector</span>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center px-5 text-center gap-2">
          <p className="text-xs text-[#8f8fa6]">Ningún objeto seleccionado</p>
          <p className="text-[11px] text-[#64647a] leading-relaxed">
            Selecciona un nodo en Scene Hierarchy o en el viewport 2D para editar sus propiedades y componentes.
          </p>
        </div>
      </aside>
    );
  }

  const updateTransform = (patch: Partial<typeof node.transform>) => {
    editor.updateNodeTransform(node.id, patch, true);
  };

  const renderComponentEditor = (comp: ComponentData) => {
    const update = (fn: (c: ComponentData) => ComponentData) =>
      editor.updateComponentProps(node.id, comp.id, fn);

    switch (comp.type) {
      case 'SpriteRenderer':
        return (
          <div className="space-y-2">
            <RowLabel label="Textura / Asset">
              <select
                value={comp.props.assetId ?? ''}
                onChange={(e) =>
                  update((c) =>
                    c.type === 'SpriteRenderer'
                      ? { ...c, props: { ...c.props, assetId: e.target.value || null } }
                      : c
                  )
                }
                className="w-full h-6 px-1.5 bg-[#0f0f14] border border-[#2c2c3c] focus:border-violet-500 rounded text-[11px] text-[#ececf1] outline-none"
              >
                <option value="">Ninguna (primitiva Nova)</option>
                {editor.project.assets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.width}×{a.height})
                  </option>
                ))}
              </select>
            </RowLabel>
            <RowLabel label="Tamaño">
              <div className="grid grid-cols-2 gap-1.5">
                <NumField
                  label="W"
                  min={4}
                  value={comp.props.width}
                  onChange={(v) =>
                    update((c) =>
                      c.type === 'SpriteRenderer' ? { ...c, props: { ...c.props, width: Math.max(4, v) } } : c
                    )
                  }
                />
                <NumField
                  label="H"
                  min={4}
                  value={comp.props.height}
                  onChange={(v) =>
                    update((c) =>
                      c.type === 'SpriteRenderer' ? { ...c, props: { ...c.props, height: Math.max(4, v) } } : c
                    )
                  }
                />
              </div>
            </RowLabel>
            <RowLabel label="Color / Tinte">
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={comp.props.tint}
                  onChange={(e) =>
                    update((c) =>
                      c.type === 'SpriteRenderer' ? { ...c, props: { ...c.props, tint: e.target.value } } : c
                    )
                  }
                  className="w-6 h-6 bg-transparent border border-[#343448] rounded cursor-pointer p-0"
                />
                <span className="text-[11px] font-mono text-[#a6a6bd]">{comp.props.tint}</span>
              </div>
            </RowLabel>
            <RowLabel label="Opacidad">
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={comp.props.opacity}
                  onChange={(e) =>
                    update((c) =>
                      c.type === 'SpriteRenderer'
                        ? { ...c, props: { ...c.props, opacity: parseFloat(e.target.value) } }
                        : c
                    )
                  }
                  className="nova-range flex-1"
                />
                <span className="text-[11px] font-mono tabular-nums text-[#a6a6bd] w-8 text-right">
                  {Math.round(comp.props.opacity * 100)}%
                </span>
              </div>
            </RowLabel>
            <RowLabel label="Orden Z">
              <NumField
                label="Z"
                value={comp.props.zIndex}
                onChange={(v) =>
                  update((c) =>
                    c.type === 'SpriteRenderer' ? { ...c, props: { ...c.props, zIndex: Math.round(v) } } : c
                  )
                }
              />
            </RowLabel>
            <RowLabel label="Voltear">
              <div className="flex items-center gap-3 text-[11px] text-[#c7c7d9]">
                <label className="flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={comp.props.flipX}
                    onChange={(e) =>
                      update((c) =>
                        c.type === 'SpriteRenderer' ? { ...c, props: { ...c.props, flipX: e.target.checked } } : c
                      )
                    }
                    className="accent-violet-500"
                  />
                  Flip X
                </label>
                <label className="flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={comp.props.flipY}
                    onChange={(e) =>
                      update((c) =>
                        c.type === 'SpriteRenderer' ? { ...c, props: { ...c.props, flipY: e.target.checked } } : c
                      )
                    }
                    className="accent-violet-500"
                  />
                  Flip Y
                </label>
              </div>
            </RowLabel>
          </div>
        );

      case 'AnimatedSprite':
        return (
          <div className="space-y-2">
            <RowLabel label="Spritesheet">
              <select
                value={comp.props.assetId ?? ''}
                onChange={(e) =>
                  update((c) =>
                    c.type === 'AnimatedSprite'
                      ? { ...c, props: { ...c.props, assetId: e.target.value || null } }
                      : c
                  )
                }
                className="w-full h-6 px-1.5 bg-[#0f0f14] border border-[#2c2c3c] rounded text-[11px] text-[#ececf1] outline-none"
              >
                <option value="">Ninguno (indicador procedural)</option>
                {editor.project.assets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </RowLabel>
            <RowLabel label="Tamaño">
              <div className="grid grid-cols-2 gap-1.5">
                <NumField
                  label="W"
                  min={8}
                  value={comp.props.width}
                  onChange={(v) =>
                    update((c) => (c.type === 'AnimatedSprite' ? { ...c, props: { ...c.props, width: v } } : c))
                  }
                />
                <NumField
                  label="H"
                  min={8}
                  value={comp.props.height}
                  onChange={(v) =>
                    update((c) => (c.type === 'AnimatedSprite' ? { ...c, props: { ...c.props, height: v } } : c))
                  }
                />
              </div>
            </RowLabel>
            <RowLabel label="Frames / FPS">
              <div className="grid grid-cols-2 gap-1.5">
                <NumField
                  label="N"
                  min={1}
                  value={comp.props.frameCount}
                  onChange={(v) =>
                    update((c) =>
                      c.type === 'AnimatedSprite' ? { ...c, props: { ...c.props, frameCount: Math.max(1, Math.round(v)) } } : c
                    )
                  }
                />
                <NumField
                  label="FPS"
                  min={1}
                  value={comp.props.fps}
                  onChange={(v) =>
                    update((c) =>
                      c.type === 'AnimatedSprite' ? { ...c, props: { ...c.props, fps: Math.max(1, v) } } : c
                    )
                  }
                />
              </div>
            </RowLabel>
            <RowLabel label="Frame actual">
              <NumField
                label="#"
                min={0}
                max={Math.max(0, comp.props.frameCount - 1)}
                value={comp.props.currentFrame}
                onChange={(v) =>
                  update((c) =>
                    c.type === 'AnimatedSprite'
                      ? { ...c, props: { ...c.props, currentFrame: Math.max(0, Math.round(v)) } }
                      : c
                  )
                }
              />
            </RowLabel>
            <RowLabel label="Opciones">
              <div className="flex items-center gap-3 text-[11px] text-[#c7c7d9]">
                <label className="flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={comp.props.playing}
                    onChange={(e) =>
                      update((c) =>
                        c.type === 'AnimatedSprite' ? { ...c, props: { ...c.props, playing: e.target.checked } } : c
                      )
                    }
                    className="accent-violet-500"
                  />
                  Autoplay
                </label>
                <label className="flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={comp.props.loop}
                    onChange={(e) =>
                      update((c) =>
                        c.type === 'AnimatedSprite' ? { ...c, props: { ...c.props, loop: e.target.checked } } : c
                      )
                    }
                    className="accent-violet-500"
                  />
                  Loop
                </label>
              </div>
            </RowLabel>
          </div>
        );

      case 'Camera':
        return (
          <div className="space-y-2">
            <RowLabel label="Zoom">
              <NumField
                label="×"
                min={0.2}
                max={5}
                step={0.1}
                value={comp.props.zoom}
                onChange={(v) =>
                  update((c) =>
                    c.type === 'Camera' ? { ...c, props: { ...c.props, zoom: Math.max(0.2, Math.min(5, v)) } } : c
                  )
                }
              />
            </RowLabel>
            <RowLabel label="Resolución">
              <div className="grid grid-cols-2 gap-1.5">
                <NumField
                  label="W"
                  min={160}
                  value={comp.props.viewportWidth}
                  onChange={(v) =>
                    update((c) =>
                      c.type === 'Camera' ? { ...c, props: { ...c.props, viewportWidth: Math.max(160, v) } } : c
                    )
                  }
                />
                <NumField
                  label="H"
                  min={120}
                  value={comp.props.viewportHeight}
                  onChange={(v) =>
                    update((c) =>
                      c.type === 'Camera' ? { ...c, props: { ...c.props, viewportHeight: Math.max(120, v) } } : c
                    )
                  }
                />
              </div>
            </RowLabel>
            <RowLabel label="Principal">
              <label className="flex items-center gap-1.5 text-[11px] text-[#c7c7d9] cursor-pointer">
                <input
                  type="checkbox"
                  checked={comp.props.isMain}
                  onChange={(e) =>
                    update((c) => (c.type === 'Camera' ? { ...c, props: { ...c.props, isMain: e.target.checked } } : c))
                  }
                  className="accent-violet-500"
                />
                Usar en Game View
              </label>
            </RowLabel>
          </div>
        );

      case 'RigidBody2D':
        return (
          <div className="space-y-2">
            <RowLabel label="Masa / Gravedad">
              <div className="grid grid-cols-2 gap-1.5">
                <NumField
                  label="M"
                  min={0.1}
                  step={0.1}
                  value={comp.props.mass}
                  onChange={(v) =>
                    update((c) => (c.type === 'RigidBody2D' ? { ...c, props: { ...c.props, mass: Math.max(0.1, v) } } : c))
                  }
                />
                <NumField
                  label="G"
                  step={0.1}
                  value={comp.props.gravityScale}
                  onChange={(v) =>
                    update((c) => (c.type === 'RigidBody2D' ? { ...c, props: { ...c.props, gravityScale: v } } : c))
                  }
                />
              </div>
            </RowLabel>
            <RowLabel label="Rebote / Arr.">
              <div className="grid grid-cols-2 gap-1.5">
                <NumField
                  label="R"
                  min={0}
                  max={1}
                  step={0.05}
                  value={comp.props.restitution}
                  onChange={(v) =>
                    update((c) =>
                      c.type === 'RigidBody2D' ? { ...c, props: { ...c.props, restitution: Math.max(0, Math.min(1, v)) } } : c
                    )
                  }
                />
                <NumField
                  label="D"
                  min={0}
                  step={0.02}
                  value={comp.props.linearDrag}
                  onChange={(v) =>
                    update((c) => (c.type === 'RigidBody2D' ? { ...c, props: { ...c.props, linearDrag: Math.max(0, v) } } : c))
                  }
                />
              </div>
            </RowLabel>
            <RowLabel label="Colisionador">
              <select
                value={comp.props.colliderType}
                onChange={(e) =>
                  update((c) =>
                    c.type === 'RigidBody2D'
                      ? { ...c, props: { ...c.props, colliderType: e.target.value as 'box' | 'circle' } }
                      : c
                  )
                }
                className="w-full h-6 px-1.5 bg-[#0f0f14] border border-[#2c2c3c] rounded text-[11px] text-[#ececf1] outline-none"
              >
                <option value="box">Caja (AABB)</option>
                <option value="circle">Círculo</option>
              </select>
            </RowLabel>
            {comp.props.colliderType === 'box' ? (
              <RowLabel label="Dimensiones">
                <div className="grid grid-cols-2 gap-1.5">
                  <NumField
                    label="W"
                    min={8}
                    value={comp.props.colliderWidth}
                    onChange={(v) =>
                      update((c) =>
                        c.type === 'RigidBody2D' ? { ...c, props: { ...c.props, colliderWidth: Math.max(8, v) } } : c
                      )
                    }
                  />
                  <NumField
                    label="H"
                    min={8}
                    value={comp.props.colliderHeight}
                    onChange={(v) =>
                      update((c) =>
                        c.type === 'RigidBody2D' ? { ...c, props: { ...c.props, colliderHeight: Math.max(8, v) } } : c
                      )
                    }
                  />
                </div>
              </RowLabel>
            ) : (
              <RowLabel label="Radio">
                <NumField
                  label="r"
                  min={4}
                  value={comp.props.colliderRadius}
                  onChange={(v) =>
                    update((c) =>
                      c.type === 'RigidBody2D' ? { ...c, props: { ...c.props, colliderRadius: Math.max(4, v) } } : c
                    )
                  }
                />
              </RowLabel>
            )}
          </div>
        );

      case 'StaticBody2D':
        return (
          <div className="space-y-2">
            <RowLabel label="Colisionador">
              <select
                value={comp.props.colliderType}
                onChange={(e) =>
                  update((c) =>
                    c.type === 'StaticBody2D'
                      ? { ...c, props: { ...c.props, colliderType: e.target.value as 'box' | 'circle' } }
                      : c
                  )
                }
                className="w-full h-6 px-1.5 bg-[#0f0f14] border border-[#2c2c3c] rounded text-[11px] text-[#ececf1] outline-none"
              >
                <option value="box">Caja</option>
                <option value="circle">Círculo</option>
              </select>
            </RowLabel>
            {comp.props.colliderType === 'box' ? (
              <RowLabel label="Dimensiones">
                <div className="grid grid-cols-2 gap-1.5">
                  <NumField
                    label="W"
                    min={8}
                    value={comp.props.colliderWidth}
                    onChange={(v) =>
                      update((c) =>
                        c.type === 'StaticBody2D' ? { ...c, props: { ...c.props, colliderWidth: Math.max(8, v) } } : c
                      )
                    }
                  />
                  <NumField
                    label="H"
                    min={8}
                    value={comp.props.colliderHeight}
                    onChange={(v) =>
                      update((c) =>
                        c.type === 'StaticBody2D' ? { ...c, props: { ...c.props, colliderHeight: Math.max(8, v) } } : c
                      )
                    }
                  />
                </div>
              </RowLabel>
            ) : (
              <RowLabel label="Radio">
                <NumField
                  label="r"
                  min={4}
                  value={comp.props.colliderRadius}
                  onChange={(v) =>
                    update((c) =>
                      c.type === 'StaticBody2D' ? { ...c, props: { ...c.props, colliderRadius: Math.max(4, v) } } : c
                    )
                  }
                />
              </RowLabel>
            )}
            <RowLabel label="Fricción">
              <NumField
                label="µ"
                min={0}
                max={2}
                step={0.05}
                value={comp.props.friction}
                onChange={(v) =>
                  update((c) =>
                    c.type === 'StaticBody2D' ? { ...c, props: { ...c.props, friction: Math.max(0, v) } } : c
                  )
                }
              />
            </RowLabel>
          </div>
        );

      case 'Area2D':
        return (
          <div className="space-y-2">
            <RowLabel label="Forma">
              <select
                value={comp.props.shape}
                onChange={(e) =>
                  update((c) =>
                    c.type === 'Area2D'
                      ? { ...c, props: { ...c.props, shape: e.target.value as 'box' | 'circle' } }
                      : c
                  )
                }
                className="w-full h-6 px-1.5 bg-[#0f0f14] border border-[#2c2c3c] rounded text-[11px] text-[#ececf1] outline-none"
              >
                <option value="box">Caja</option>
                <option value="circle">Círculo</option>
              </select>
            </RowLabel>
            {comp.props.shape === 'box' ? (
              <RowLabel label="Dimensiones">
                <div className="grid grid-cols-2 gap-1.5">
                  <NumField
                    label="W"
                    min={8}
                    value={comp.props.width}
                    onChange={(v) =>
                      update((c) => (c.type === 'Area2D' ? { ...c, props: { ...c.props, width: Math.max(8, v) } } : c))
                    }
                  />
                  <NumField
                    label="H"
                    min={8}
                    value={comp.props.height}
                    onChange={(v) =>
                      update((c) => (c.type === 'Area2D' ? { ...c, props: { ...c.props, height: Math.max(8, v) } } : c))
                    }
                  />
                </div>
              </RowLabel>
            ) : (
              <RowLabel label="Radio">
                <NumField
                  label="r"
                  min={8}
                  value={comp.props.radius}
                  onChange={(v) =>
                    update((c) => (c.type === 'Area2D' ? { ...c, props: { ...c.props, radius: Math.max(8, v) } } : c))
                  }
                />
              </RowLabel>
            )}
            <RowLabel label="Capa">
              <input
                type="text"
                value={comp.props.layer}
                onChange={(e) =>
                  update((c) => (c.type === 'Area2D' ? { ...c, props: { ...c.props, layer: e.target.value } } : c))
                }
                className="w-full h-6 px-1.5 bg-[#0f0f14] border border-[#2c2c3c] rounded text-[11px] text-[#ececf1] outline-none"
              />
            </RowLabel>
            <RowLabel label="Monitoreo">
              <label className="flex items-center gap-1.5 text-[11px] text-[#c7c7d9] cursor-pointer">
                <input
                  type="checkbox"
                  checked={comp.props.monitoring}
                  onChange={(e) =>
                    update((c) => (c.type === 'Area2D' ? { ...c, props: { ...c.props, monitoring: e.target.checked } } : c))
                  }
                  className="accent-violet-500"
                />
                Detectar entradas en vista previa
              </label>
            </RowLabel>
          </div>
        );

      case 'AudioPlayer2D':
        return (
          <div className="space-y-2">
            <RowLabel label="Referencia">
              <input
                type="text"
                value={comp.props.soundLabel}
                onChange={(e) =>
                  update((c) =>
                    c.type === 'AudioPlayer2D' ? { ...c, props: { ...c.props, soundLabel: e.target.value } } : c
                  )
                }
                className="w-full h-6 px-1.5 bg-[#0f0f14] border border-[#2c2c3c] rounded text-[11px] text-[#ececf1] outline-none"
              />
            </RowLabel>
            <RowLabel label="Volumen">
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={comp.props.volume}
                  onChange={(e) =>
                    update((c) =>
                      c.type === 'AudioPlayer2D'
                        ? { ...c, props: { ...c.props, volume: parseFloat(e.target.value) } }
                        : c
                    )
                  }
                  className="nova-range flex-1"
                />
                <span className="text-[11px] font-mono tabular-nums text-[#a6a6bd] w-8 text-right">
                  {Math.round(comp.props.volume * 100)}%
                </span>
              </div>
            </RowLabel>
            <RowLabel label="Pitch / Dist.">
              <div className="grid grid-cols-2 gap-1.5">
                <NumField
                  label="P"
                  min={0.25}
                  max={4}
                  step={0.1}
                  value={comp.props.pitch}
                  onChange={(v) =>
                    update((c) =>
                      c.type === 'AudioPlayer2D' ? { ...c, props: { ...c.props, pitch: Math.max(0.25, v) } } : c
                    )
                  }
                />
                <NumField
                  label="D"
                  min={10}
                  value={comp.props.maxDistance}
                  onChange={(v) =>
                    update((c) =>
                      c.type === 'AudioPlayer2D' ? { ...c, props: { ...c.props, maxDistance: Math.max(10, v) } } : c
                    )
                  }
                />
              </div>
            </RowLabel>
            <p className="text-[10px] text-[#7a7a92] leading-snug">
              Backend nativo previsto: Kira. La reproducción real de archivos de audio aún no está implementada en este prototipo.
            </p>
          </div>
        );

      case 'ScriptAttachment':
        return (
          <div className="space-y-2">
            <RowLabel label="Script">
              <div className="flex gap-1">
                <select
                  value={comp.props.scriptId ?? ''}
                  onChange={(e) =>
                    update((c) =>
                      c.type === 'ScriptAttachment'
                        ? { ...c, props: { ...c.props, scriptId: e.target.value || null } }
                        : c
                    )
                  }
                  className="flex-1 min-w-0 h-6 px-1.5 bg-[#0f0f14] border border-[#2c2c3c] rounded text-[11px] text-[#ececf1] outline-none"
                >
                  <option value="">Sin script</option>
                  {editor.project.scripts.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                {comp.props.scriptId && (
                  <button
                    type="button"
                    onClick={() => {
                      editor.setActiveScriptId(comp.props.scriptId);
                      editor.setCenterTab('scripts');
                    }}
                    className="px-2 h-6 bg-[#242434] hover:bg-violet-600 text-[11px] rounded text-[#dcdce8] hover:text-white transition-colors"
                  >
                    Abrir
                  </button>
                )}
              </div>
            </RowLabel>
            <RowLabel label="Vel. preview">
              <NumField
                label="px/s"
                min={0}
                value={comp.props.previewSpeed}
                onChange={(v) =>
                  update((c) =>
                    c.type === 'ScriptAttachment' ? { ...c, props: { ...c.props, previewSpeed: Math.max(0, v) } } : c
                  )
                }
              />
            </RowLabel>
            <RowLabel label="Vista previa">
              <label className="flex items-center gap-1.5 text-[11px] text-[#c7c7d9] cursor-pointer">
                <input
                  type="checkbox"
                  checked={comp.props.enableKeyboardPreview}
                  onChange={(e) =>
                    update((c) =>
                      c.type === 'ScriptAttachment'
                        ? { ...c, props: { ...c.props, enableKeyboardPreview: e.target.checked } }
                        : c
                    )
                  }
                  className="accent-violet-500"
                />
                Mover con flechas / A-D en Play
              </label>
            </RowLabel>
            <p className="text-[10px] text-[#7a7a92] leading-snug">
              Nota: El runtime Luau real no se ejecuta en web; este ajuste activa solo una simulación básica de vista previa.
            </p>
          </div>
        );

      case 'Custom':
        return (
          <div className="space-y-2">
            {comp.props.fields.map((f, idx) => (
              <div key={`${f.key}-${idx}`} className="grid grid-cols-[88px_1fr_auto] items-center gap-1.5">
                <span className="text-[11px] font-mono text-[#9d9db4] truncate">{f.key}</span>
                {f.type === 'boolean' ? (
                  <input
                    type="checkbox"
                    checked={Boolean(f.value)}
                    onChange={(e) =>
                      update((c) => {
                        if (c.type !== 'Custom') return c;
                        const next = [...c.props.fields];
                        next[idx] = { ...f, value: e.target.checked };
                        return { ...c, props: { ...c.props, fields: next } };
                      })
                    }
                    className="accent-violet-500 justify-self-start"
                  />
                ) : f.type === 'number' ? (
                  <input
                    type="number"
                    value={Number(f.value)}
                    onChange={(e) =>
                      update((c) => {
                        if (c.type !== 'Custom') return c;
                        const next = [...c.props.fields];
                        next[idx] = { ...f, value: parseFloat(e.target.value) || 0 };
                        return { ...c, props: { ...c.props, fields: next } };
                      })
                    }
                    className="h-6 px-1.5 bg-[#0f0f14] border border-[#2c2c3c] rounded text-[11px] font-mono tabular-nums text-[#ececf1] outline-none"
                  />
                ) : f.type === 'color' ? (
                  <input
                    type="color"
                    value={String(f.value || '#8b5cf6')}
                    onChange={(e) =>
                      update((c) => {
                        if (c.type !== 'Custom') return c;
                        const next = [...c.props.fields];
                        next[idx] = { ...f, value: e.target.value };
                        return { ...c, props: { ...c.props, fields: next } };
                      })
                    }
                    className="w-8 h-6 bg-transparent border border-[#343448] rounded p-0 cursor-pointer"
                  />
                ) : (
                  <input
                    type="text"
                    value={String(f.value)}
                    onChange={(e) =>
                      update((c) => {
                        if (c.type !== 'Custom') return c;
                        const next = [...c.props.fields];
                        next[idx] = { ...f, value: e.target.value };
                        return { ...c, props: { ...c.props, fields: next } };
                      })
                    }
                    className="h-6 px-1.5 bg-[#0f0f14] border border-[#2c2c3c] rounded text-[11px] text-[#ececf1] outline-none"
                  />
                )}
                <button
                  type="button"
                  onClick={() =>
                    update((c) =>
                      c.type === 'Custom'
                        ? { ...c, props: { ...c.props, fields: c.props.fields.filter((_, i) => i !== idx) } }
                        : c
                    )
                  }
                  className="p-1 text-[#707087] hover:text-rose-400"
                  title="Quitar campo"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
            <div className="pt-1.5 border-t border-[#242432] flex items-center gap-1">
              <input
                type="text"
                value={newFieldKey}
                onChange={(e) => setNewFieldKey(e.target.value)}
                placeholder="clave"
                className="flex-1 min-w-0 h-6 px-1.5 bg-[#0f0f14] border border-[#2c2c3c] rounded text-[11px] text-[#ececf1] outline-none"
              />
              <select
                value={newFieldType}
                onChange={(e) => setNewFieldType(e.target.value as CustomComponentField['type'])}
                className="h-6 px-1 bg-[#0f0f14] border border-[#2c2c3c] rounded text-[10px] text-[#cfcfde] outline-none"
              >
                <option value="number">num</option>
                <option value="string">str</option>
                <option value="boolean">bool</option>
                <option value="color">color</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  const key = newFieldKey.trim();
                  if (!key) return;
                  const defaultVal =
                    newFieldType === 'number' ? 0 : newFieldType === 'boolean' ? false : newFieldType === 'color' ? '#8b5cf6' : '';
                  update((c) =>
                    c.type === 'Custom'
                      ? { ...c, props: { ...c.props, fields: [...c.props.fields, { key, type: newFieldType, value: defaultVal }] } }
                      : c
                  );
                  setNewFieldKey('');
                }}
                className="h-6 px-2 bg-[#252536] hover:bg-violet-600 text-[11px] rounded text-white"
              >
                +
              </button>
            </div>
          </div>
        );
    }
  };

  return (
    <aside className="h-full bg-[#141419] flex flex-col min-w-0 select-none">
      {/* Header */}
      <div className="h-8 px-2.5 bg-[#1a1a22] border-b border-[#2a2a38] flex items-center justify-between shrink-0">
        <span className="text-[11px] font-semibold tracking-wide text-[#d4d4e3]">Inspector</span>
        <span className="text-[11px] font-mono text-[#7d7d94] truncate max-w-[120px]">{node.type}</span>
      </div>

      {/* Scrollable Inspector Body */}
      <div className="flex-1 overflow-y-auto divide-y divide-[#232330]">
        {/* Node Identity */}
        <div className="p-3 space-y-2.5">
          <div className="flex items-center gap-2">
            <NodeTypeIcon type={node.type} className="w-4 h-4 shrink-0" />
            <input
              type="text"
              value={node.name}
              onChange={(e) => editor.renameNode(node.id, e.target.value)}
              className="flex-1 min-w-0 h-7 px-2 bg-[#0f0f14] border border-[#2c2c3c] focus:border-violet-500 rounded text-xs font-medium text-white outline-none"
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-[#c7c7d9]">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={node.visible}
                onChange={() => editor.toggleNodeVisible(node.id)}
                className="accent-violet-500"
              />
              Visible
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={node.locked}
                onChange={() => editor.toggleNodeLocked(node.id)}
                className="accent-violet-500"
              />
              Bloqueado
            </label>
            <span className="text-[10px] font-mono text-[#6a6a80] truncate max-w-[90px]" title={node.id}>
              #{node.id.slice(-5)}
            </span>
          </div>
          {editor.selectedNodeIds.length > 1 && (
            <p className="text-[11px] text-violet-300">
              {editor.selectedNodeIds.length} objetos seleccionados (editando el principal).
            </p>
          )}
        </div>

        {/* Transform2D */}
        <div className="p-3 space-y-2.5">
          <div className="text-[11px] font-semibold text-[#d2d2e2]">Transform2D</div>
          <RowLabel label="Position">
            <div className="grid grid-cols-2 gap-1.5">
              <NumField
                label="X"
                value={node.transform.position.x}
                onChange={(v) => updateTransform({ position: { ...node.transform.position, x: v } })}
              />
              <NumField
                label="Y"
                value={node.transform.position.y}
                onChange={(v) => updateTransform({ position: { ...node.transform.position, y: v } })}
              />
            </div>
          </RowLabel>
          <RowLabel label="Rotation">
            <div className="flex items-center gap-1.5">
              <NumField
                label="°"
                step={1}
                value={node.transform.rotation}
                onChange={(v) => updateTransform({ rotation: v })}
              />
              <button
                type="button"
                onClick={() => updateTransform({ rotation: 0 })}
                title="Restablecer rotación"
                className="h-6 px-1.5 text-[10px] bg-[#20202d] hover:bg-[#2d2d3f] text-[#9898ab] hover:text-white rounded"
              >
                0°
              </button>
            </div>
          </RowLabel>
          <RowLabel label="Scale">
            <div className="grid grid-cols-2 gap-1.5">
              <NumField
                label="X"
                step={0.1}
                value={node.transform.scale.x}
                onChange={(v) => updateTransform({ scale: { ...node.transform.scale, x: v } })}
              />
              <NumField
                label="Y"
                step={0.1}
                value={node.transform.scale.y}
                onChange={(v) => updateTransform({ scale: { ...node.transform.scale, y: v } })}
              />
            </div>
          </RowLabel>
        </div>

        {/* Components */}
        <div className="p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#d2d2e2]">
              Componentes ({node.components.length})
            </span>
          </div>

          {node.components.length === 0 && (
            <p className="text-[11px] text-[#6d6d83]">
              Este nodo no tiene componentes adicionales.
            </p>
          )}

          {node.components.map((comp) => {
            const isCollapsed = collapsed[comp.id] ?? false;
            const title = comp.type === 'Custom' ? comp.props.customName : comp.type;
            return (
              <div
                key={comp.id}
                className="border border-[#282836] rounded bg-[#181820] overflow-hidden"
              >
                <div className="h-7 px-2 bg-[#1e1e28] flex items-center justify-between gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggleCollapse(comp.id)}
                    className="flex items-center gap-1 flex-1 min-w-0 text-left text-[11px] font-medium text-[#dcdce8]"
                  >
                    {isCollapsed ? (
                      <ChevronRight className="w-3 h-3 text-[#7e7e94] shrink-0" />
                    ) : (
                      <ChevronDown className="w-3 h-3 text-[#7e7e94] shrink-0" />
                    )}
                    <span className="truncate">{title}</span>
                  </button>
                  <input
                    type="checkbox"
                    checked={comp.enabled}
                    onChange={() => editor.toggleComponentEnabled(node.id, comp.id)}
                    title="Activar/desactivar componente"
                    className="accent-violet-500 cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={() => editor.removeComponentFromNode(node.id, comp.id)}
                    title="Eliminar componente"
                    className="p-0.5 text-[#7a7a92] hover:text-rose-400 transition-colors"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
                {!isCollapsed && <div className="p-2.5">{renderComponentEditor(comp)}</div>}
              </div>
            );
          })}

          {/* Add Component Picker */}
          <div className="relative pt-1">
            <button
              type="button"
              onClick={() => setShowAddComp((v) => !v)}
              className="w-full h-7 bg-violet-600/20 hover:bg-violet-600 border border-violet-500/35 text-violet-200 hover:text-white rounded text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Añadir Componente
            </button>

            {showAddComp && (
              <div className="absolute left-0 right-0 bottom-full mb-1 bg-[#1c1c26] border border-[#343448] rounded-md shadow-2xl py-1 max-h-64 overflow-y-auto z-50 animate-nova-in">
                {COMPONENT_CATALOG.map((item) => (
                  <button
                    key={item.type}
                    type="button"
                    onClick={() => {
                      setShowAddComp(false);
                      if (item.type === 'Custom') {
                        editor.setActiveModal('custom-component');
                      } else {
                        editor.addComponentToNode(node.id, item.type);
                      }
                    }}
                    className="w-full px-3 py-1.5 text-left hover:bg-violet-600/25 transition-colors"
                  >
                    <div className="text-xs font-medium text-[#e6e6f2]">{item.label}</div>
                    <div className="text-[10px] text-[#84849b]">{item.desc}</div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
};
