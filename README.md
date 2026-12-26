# Nova Engine

**Nova Engine** is a 2D game-engine project with an integrated editor, a Rust-native runtime target, and Lua/Luau scripting.

> Current status: the repository contains a functional web editor prototype (React + TypeScript + Canvas 2D). The native Rust runtime, wgpu renderer, Rapier2D physics, Kira audio, Luau VM and platform exporters are planned architecture and are not yet implemented.

## Try the web editor

Once the Pages deployment finishes, open:

https://demonddevvv.github.io/Nova-Engine/

The editor is configured as an installable Progressive Web App (PWA). On Android, open the site in Chrome and use **Install app** from the browser menu. The application shell and previously loaded files are cached for offline startup; online services and AI features still require an internet connection.

## Current prototype

- Scene hierarchy and node editing.
- 2D Canvas viewport with transforms, grid and camera preview.
- Inspector and component editing.
- Image asset import.
- Project/scene JSON import and export.
- Local project persistence with IndexedDB and legacy LocalStorage migration.
- Script editor with static diagnostics (does not execute Lua/Luau).
- Visual scripting graph editor and Luau code preview (not a runtime).

## Approved native architecture

Rust workspace with independent crates for core, project, scene, ECS, render, platform, physics, audio, assets, scripting, animation, visual scripting, runtime, editor and export.

See [docs/architecture.md](docs/architecture.md) for dependency rules, runtime lifecycle, project format, scripting contract and platform roadmap.

## Development

Requirements: Node.js 20+ and npm.

```bash
npm install
npm run lint
npm run test
npm run build
npm run dev
```

## GitHub Actions

- **Nova Engine CI** checks TypeScript, tests and the production build.
- **Deploy Nova Engine PWA** builds the GitHub Pages version and publishes it automatically on pushes to `main`.

## Roadmap

1. Stabilize the editor prototype and project format.
2. Create the native Rust workspace and render a sprite through wgpu.
3. Add scene/ECS runtime and platform input.
4. Integrate Luau and Rapier2D.
5. Port the editor UI to egui/egui_dock.
6. Add Linux, WebAssembly and Android targets.

The browser prototype and native engine are deliberately separate implementations connected by documented data contracts.
