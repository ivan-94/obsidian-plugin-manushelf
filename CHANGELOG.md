# Changelog

All notable changes to Manushelf are documented here.

## [Unreleased]

- Complete desktop and mobile release-candidate acceptance.

## [0.9.0] - 2026-07-18

### Added

- Responsive Three.js bookshelf using Blender-authored GLB geometry, PBR materials, and HDR lighting.
- Reversible scene-driven book selection animation that completes before opening Markdown.
- `.library` FileView plus folder-based temporary library views.
- Forms to create and edit a library and choose a book's entry Markdown.
- System, Obsidian, light, and dark theme modes; quality, renderer, motion, and open-target settings.
- Accessible list renderer and automatic WebGL failure fallback.
- Search and pagination in a compact header.
- Release checks, CI workflows, privacy documentation, and third-party asset provenance.

### Changed

- Renamed the plugin from Tactile Library to Manushelf (`manushelf`).
- Simplified the book protocol: `index.md` is the default entry and chapters are neither inferred nor configured.

### Fixed

- Navigation now waits for the real scene animation instead of a fixed timeout.
- Returning to a library restores the selected book to its shelf state.
- Dark mode covers controls, surroundings, scene lighting, and bookshelf materials.
