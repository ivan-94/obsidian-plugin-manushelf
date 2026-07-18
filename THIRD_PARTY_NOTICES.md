# Third-party notices

Manushelf is distributed under the MIT License. Its production bundle includes the following third-party software and visual assets.

## Runtime libraries

- [Three.js](https://threejs.org/) — MIT License.
- [Preact](https://preactjs.com/) — MIT License.

Their license texts are included in their packages and upstream repositories. Build-only dependencies are listed in `package-lock.json` and are not loaded by Obsidian at runtime.

## Poly Haven assets

The following source assets are released under [CC0 1.0](https://polyhaven.com/license):

| Asset | Use | Author | Source |
| --- | --- | --- | --- |
| oak_veneer_01 | Shelf wood PBR maps | Jenelle van Heerden | https://polyhaven.com/a/oak_veneer_01 |
| book_pattern | Cloth and paper PBR maps | Rob Tuytel | https://polyhaven.com/a/book_pattern |
| brown_leather | Hardcover leather PBR maps | Rob Tuytel | https://polyhaven.com/a/brown_leather |
| brown_photostudio_04 | HDR lighting environment | Sergej Majboroda | https://polyhaven.com/a/brown_photostudio_04 |

The exact source revisions, processing operations, runtime filenames, and SHA-256 checksums are recorded in `assets-source/provenance/source-manifest.json` and `assets-source/provenance/runtime-checksums.sha256`.

## Generated models

Shelf, hardcover, and paperback geometry is generated from project source in `scripts/blender/generate-library-assets.py` and is licensed with Manushelf under MIT. The generated `.blend` and GLB artifacts are reproducible project assets.
