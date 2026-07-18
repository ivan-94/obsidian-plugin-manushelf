import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";

const ROOT = path.resolve(import.meta.dirname, "..");
const OUTPUT = path.join(ROOT, "artifacts", "visual", "config-modal");
const SERVER_URL = "http://127.0.0.1:4174";
const captures = [
  { name: "mobile-320", width: 320, height: 720 },
  { name: "mobile-375", width: 375, height: 812 },
  { name: "mobile-390", width: 390, height: 844 },
  { name: "mobile-430", width: 430, height: 932 },
  { name: "mobile-390-dark", width: 390, height: 844, colorScheme: "dark" },
  { name: "tablet-768", width: 768, height: 900 },
  { name: "desktop-1280", width: 1280, height: 900 },
];

async function waitForServer() {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      const response = await fetch(`${SERVER_URL}/tests/visual/config-modal.html`);
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("Config modal visual harness server did not start.");
}

await mkdir(OUTPUT, { recursive: true });
const server = spawn("python3", ["-m", "http.server", "4174", "--bind", "127.0.0.1"], {
  cwd: ROOT,
  stdio: "ignore",
});

try {
  await waitForServer();
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const evidence = [];
  try {
    for (const capture of captures) {
      const page = await browser.newPage({
        viewport: { width: capture.width, height: capture.height },
        deviceScaleFactor: 1,
      });
      if (capture.colorScheme) await page.emulateMedia({ colorScheme: capture.colorScheme });
      const errors = [];
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
      });
      page.on("pageerror", (error) => errors.push(error.message));
      await page.goto(`${SERVER_URL}/tests/visual/config-modal.html`, { waitUntil: "networkidle" });
      const dimensions = await page.evaluate(() => {
        const content = document.querySelector(".modal-content");
        const modal = document.querySelector(".modal");
        const controls = [...document.querySelectorAll("input, textarea, select, button")];
        if (!(content instanceof HTMLElement) || !(modal instanceof HTMLElement)) {
          throw new Error("Modal fixture did not render.");
        }
        return {
          document: {
            scrollWidth: document.documentElement.scrollWidth,
            clientWidth: document.documentElement.clientWidth,
          },
          modal: { scrollWidth: modal.scrollWidth, clientWidth: modal.clientWidth },
          content: { scrollWidth: content.scrollWidth, clientWidth: content.clientWidth },
          controlsInsideViewport: controls.every((control) => {
            const rect = control.getBoundingClientRect();
            return rect.left >= -1 && rect.right <= window.innerWidth + 1;
          }),
        };
      });
      const screenshot = path.join(OUTPUT, `${capture.name}.png`);
      await page.screenshot({ path: screenshot });
      const overflow = dimensions.document.scrollWidth > dimensions.document.clientWidth + 1
        || dimensions.modal.scrollWidth > dimensions.modal.clientWidth + 1
        || dimensions.content.scrollWidth > dimensions.content.clientWidth + 1
        || !dimensions.controlsInsideViewport;
      evidence.push({
        ...capture,
        screenshot: path.relative(ROOT, screenshot),
        dimensions,
        overflow,
        errors,
      });
      await page.close();
    }
  } finally {
    await browser.close();
  }
  await writeFile(path.join(OUTPUT, "evidence.json"), `${JSON.stringify(evidence, null, 2)}\n`);
  const failures = evidence.filter((item) => item.overflow || item.errors.length > 0);
  if (failures.length > 0) {
    throw new Error(`Config modal visual regression failed: ${failures.map((item) => item.name).join(", ")}`);
  }
  console.log(`verified ${evidence.length} responsive config modal states in ${path.relative(ROOT, OUTPUT)}`);
} finally {
  server.kill("SIGTERM");
}
