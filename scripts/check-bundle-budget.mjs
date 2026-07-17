import { stat } from "node:fs/promises";

const MAX_BUNDLE_BYTES = 15 * 1024 * 1024;
const { size } = await stat("main.js");

if (size > MAX_BUNDLE_BYTES) {
  throw new Error(`main.js is ${size} bytes; the self-contained plugin budget is ${MAX_BUNDLE_BYTES} bytes.`);
}

console.log(`main.js bundle: ${(size / 1024 / 1024).toFixed(2)} MiB / 15.00 MiB`);
