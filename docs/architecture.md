# Nova Engine — Technical Architecture

## Product contract

Nova Engine is a native 2D game engine written primarily in Rust. The current React + TypeScript application is an editor prototype and UX reference, not the native engine. Do not describe browser Canvas rendering as wgpu, the web preview as Rapier2D, or static Lua analysis as a Luau runtime.

## Approved decisions

- Integrated editor with dockable panels.
- Native renderer: wgpu (WGSL shaders through naga).
- Windowing/input: winit.
- Entity/component model: bevy_ecs used as a library, not the complete Bevy engine.
- 2D physics: Rapier2D.
- Audio: Kira.
- Native editor UI: egui + egui_dock.
- Default scripting: Luau; optional Lua 5.4 in a separate VM adapter.
- Data: Serde with RON for native project/scene files.
- Targets: Windows, Linux, WebAssembly and Android, delivered incrementally.

## Dependency direction

```text
nova-editor ───────► nova-project / nova-scene / nova-assets
      │                         │
      └──────────► nova-runtime ◄┘
                         │
       ┌─────────────────┼─────────────────┐
       ▼                 ▼                 ▼
 nova-render         nova-physics       nova-scripting
    wgpu               Rapier2D       Luau / Lua adapter
       │                 │                 │
       └─────────────────┴─────────────────┘
                         ▼
                    nova-platform
                 winit / target backends
```

The runtime must not depend on the editor. Project serialization must not depend on UI state. Script VMs must expose a capability-limited engine API and must not receive unrestricted filesystem, process, or network access.

## Workspace crate responsibilities

- `nova-core`: identifiers, math primitives, errors, time and engine configuration.
- `nova-project`: project manifest, schema versions, migrations and validation.
- `nova-scene`: scene graph, node/component definitions and hierarchy operations.
- `nova-ecs`: ECS resources, systems and synchronization between scene data and ECS.
- `nova-render`: wgpu device/surface, sprite batching, texture atlas, camera, layers and shaders.
- `nova-platform`: window lifecycle, keyboard, pointer, touch and platform abstraction.
- `nova-physics`: Rapier2D world, body/collider mapping and contact events.
- `nova-audio`: Kira output, buses, playback handles and spatial audio.
- `nova-assets`: asset database, import pipeline, content hashes, metadata and cache.
- `nova-scripting`: Luau VM, optional Lua VM, bindings, lifecycle callbacks and diagnostics.
- `nova-animation`: sprite animation, property tracks, state machines and timeline data.
- `nova-visual-script`: typed graph schema, validation and deterministic Luau code generation.
- `nova-runtime`: fixed/update loop and orchestration of platform, ECS, render, physics, audio and scripts.
- `nova-editor`: egui panels, commands, undo/redo, selection and editor-only tools.
- `nova-export`: target profiles, resource packaging and build orchestration.

## Project format

A project contains `project.nova.ron`, `scenes/*.scene.ron`, `scripts/*.luau` or `*.lua`, `visual_scripts/*.nova-graph.ron`, and an `assets/` directory. Store relative paths and content hashes; never serialize machine-specific absolute paths. Imported binary assets should remain files, not base64 strings inside project metadata.

## Runtime loop

Use a fixed timestep for physics with an accumulator, a variable update for gameplay, and interpolation for rendering. Clamp frame delta after stalls. Input is sampled once per frame and edge-triggered events are preserved across fixed updates. Scene mutations requested by scripts should be queued and applied at safe synchronization points.

## Scripting contract

Each language backend implements the same host API and lifecycle: `on_ready`, `on_update(delta)`, `on_fixed_update(fixed_delta)`, `on_area_enter(other)`, and `on_destroy`. Luau is the default VM. Lua 5.4 is an alternate VM, not a syntax mode within the Luau VM. Expose explicit capabilities and execution budgets; no unrestricted host access.

## Visual scripting contract

Every port declares execution/value kind and a value type. A value input accepts at most one incoming edge. Execution and value ports cannot mix. Graph validation runs before save and code generation. Code generation must be deterministic and report unsupported nodes rather than silently emitting comments as if they were executable.

## Storage and migrations

The browser prototype uses IndexedDB for project persistence and migrates the legacy LocalStorage project without deleting the original. JSON import/export remains a portable interchange format. Native builds use Serde/RON and file-backed assets. Schema migrations must be explicit and preserve unknown optional metadata where possible.

## Platform roadmap

1. Windows x64: first native editor/runtime target.
2. Linux x64: same core with platform-specific packaging.
3. Web: wgpu WebGPU backend where supported, with a documented WebGL fallback decision if required.
4. Android: touch input, lifecycle/surface recovery, asset packaging and APK/AAB pipeline.

Cross-platform support is an architectural target, not a claim that all exporters already exist.

## Quality gates

- TypeScript typecheck and production build for the web prototype.
- Unit tests for project migrations, scene hierarchy, graph validation and serialization.
- Native Rust workspace: `cargo fmt --check`, `cargo clippy --workspace --all-targets -- -D warnings`, and `cargo test --workspace`.
- Smoke tests for project create/open/save, sprite import, scene edit, play/pause/stop and export.
