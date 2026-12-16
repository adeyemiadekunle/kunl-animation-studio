# Kunl Animation Studio

Standalone AI-directed animation and cinematic previsualisation studio. Three.js is the primary runtime; no Blender or NVIDIA dependency.

## Run locally

Requires Node.js 22.12+ and npm.

```sh
npm install
npm run dev
npm run check
npm test
npm run build
```

Open the Vite URL to play, pause and scrub the built-in market blockout. The scene is authored as validated data, not dynamically executed JavaScript.

## Foundation

- `src/scene/schema.ts`: versioned scene contract and validation.
- `src/scene/runtime.ts`: compile a scene into Three.js and seek deterministically.
- `src/scene/example.ts`: eight-second market blockout with camera and vehicle movement.
- `src/agent/contract.ts`: provider-neutral boundary for proposing validated scenes.
- `src/main.ts`: minimal browser preview.
- `docs/architecture.md`: design decisions and next milestones.

This is a previsualisation prototype, not yet an AI-powered production system. Live model integration, GLB assets, human approval persistence, video export and generative video are subsequent work.

## Development

Feature branches target `staging`. Promote reviewed, green changes from staging to main. Do not commit credentials or unreviewed generated code.
