import esbuild from "esbuild";

await esbuild.build({
  entryPoints: ["tests/visual/v2-harness.tsx"],
  bundle: true,
  format: "iife",
  platform: "browser",
  target: ["es2022"],
  sourcemap: true,
  outfile: "tests/visual/v2-harness.js",
  logLevel: "info",
  loader: {
    ".glb": "dataurl",
    ".hdr": "dataurl",
    ".jpg": "dataurl",
    ".webp": "dataurl",
  },
});
