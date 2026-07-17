import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";

const ROOT = path.resolve(import.meta.dirname, "..");
const OUTPUT = path.join(ROOT, "artifacts", "visual", "phase-1");
const SERVER_URL = "http://127.0.0.1:4173";
const captures = [
  { name: "desktop-default", width: 1440, height: 900, state: "default" },
  { name: "desktop-selected", width: 1440, height: 900, state: "selected" },
  { name: "desktop-recovered", width: 1440, height: 900, state: "recovered", waitMs: 1800 },
  { name: "desktop-dark", width: 1440, height: 900, state: "default", colorScheme: "dark" },
  { name: "tablet-default", width: 768, height: 900, state: "default" },
  { name: "mobile-default", width: 390, height: 844, state: "default" },
  { name: "mobile-long-title", width: 390, height: 844, state: "long" },
  { name: "mobile-empty", width: 390, height: 844, state: "empty" },
];

async function waitForServer() {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      const response = await fetch(`${SERVER_URL}/tests/visual/v2.html`);
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("Visual harness server did not start.");
}

await mkdir(OUTPUT, { recursive: true });
const server = spawn("python3", ["-m", "http.server", "4173", "--bind", "127.0.0.1"], {
  cwd: ROOT,
  stdio: "ignore",
});

try {
  await waitForServer();
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const evidence = [];
  try {
    for (const capture of captures) {
      const page = await browser.newPage({ viewport: { width: capture.width, height: capture.height }, deviceScaleFactor: 1 });
      if (capture.colorScheme) await page.emulateMedia({ colorScheme: capture.colorScheme });
      const errors = [];
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
      });
      page.on("pageerror", (error) => errors.push(error.message));
      await page.goto(`${SERVER_URL}/tests/visual/v2.html?state=${capture.state}`, { waitUntil: "networkidle" });
      await page.locator('[data-scene-ready="true"]').waitFor({ timeout: 20000 });
      if (capture.state === "selected" || capture.state === "recovered") {
        const canvas = await page.locator(".tactile-scene-canvas").boundingBox();
        if (!canvas) throw new Error("Scene canvas bounds are unavailable.");
        await page.mouse.click(canvas.x + canvas.width * 0.3, canvas.y + canvas.height * 0.19);
      }
      await page.waitForTimeout(capture.waitMs ?? 450);
      const dimensions = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        scrollHeight: document.documentElement.scrollHeight,
        clientHeight: document.documentElement.clientHeight,
      }));
      const screenshot = path.join(OUTPUT, `${capture.name}.png`);
      await page.screenshot({ path: screenshot });
      evidence.push({ ...capture, screenshot: path.relative(ROOT, screenshot), dimensions, errors });
      await page.close();
    }
  } finally {
    await browser.close();
  }
  await writeFile(path.join(OUTPUT, "evidence.json"), `${JSON.stringify(evidence, null, 2)}\n`);
  console.log(`captured ${evidence.length} visual states in ${path.relative(ROOT, OUTPUT)}`);
} finally {
  server.kill("SIGTERM");
}
