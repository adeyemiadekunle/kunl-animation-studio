# Agent instructions

Kunl Animation Studio is standalone. Use Three.js and TypeScript; do not introduce Blender, NVIDIA-specific requirements, or a dependency on other Kunl projects.

- Use a versioned, validated scene contract. Model outputs are untrusted data; never eval or import arbitrary generated code in the preview.
- Keep scene evaluation deterministic at explicit timestamps. Separate scene data, rendering, provider adapters and UI.
- Prefer procedural placeholders first, then licensed reusable assets. Preserve stable asset and shot identifiers.
- Keep human approval before external generation or costly side effects. Model integration must support explicit cancellation and bounded requests.
- Write tests for schema validation, timeline sampling and compiler behaviour. CI must pass before merging.
- Branch from staging; PRs target staging. Keep changes small. Do not auto-merge.
- Update architecture docs as contracts evolve.
