# Contributing

## Development

Requirements: Node.js 20 or newer and npm.

```bash
npm install
npm run check
```

`npm run check` regenerates JSON Schema validators, runs strict TypeScript checking and tests, builds `main.js`, enforces the bundle budget, and verifies the release files.

## Scope and data compatibility

- Keep `index.md` as the zero-configuration book entry.
- Do not make chapter configuration a prerequisite.
- Preserve unknown fields when updating existing JSON.
- Use Obsidian's public Vault and Workspace APIs; do not access vault files with Node filesystem APIs.
- Keep the plugin functional without WebGL through the accessible list renderer.
- Visual materials belong in the GLB/PBR/HDR asset pipeline, not CSS-generated textures.

Include focused tests for behavior changes and run the full check before opening a pull request.
