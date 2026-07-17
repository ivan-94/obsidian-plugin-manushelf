import { CanvasTexture, SRGBColorSpace } from "three";

import type { SceneBook } from "./types";

const PALETTES = [
  { background: "#304a43", ink: "#ead7a4", secondary: "#9bb0a4" },
  { background: "#e8dfca", ink: "#315368", secondary: "#c8875f" },
  { background: "#293f5d", ink: "#d6b66f", secondary: "#8b9eb0" },
  { background: "#6f8791", ink: "#f0e6ca", secondary: "#c7a277" },
  { background: "#9b5c49", ink: "#f0d5a0", secondary: "#6d7d6f" },
] as const;

function wrapLines(context: CanvasRenderingContext2D, value: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let current = "";
  for (const character of Array.from(value)) {
    const next = current + character;
    if (current && context.measureText(next).width > maxWidth) {
      lines.push(current);
      current = character;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 5);
}

function drawMotif(context: CanvasRenderingContext2D, variant: number, palette: (typeof PALETTES)[number]): void {
  context.save();
  context.strokeStyle = palette.ink;
  context.fillStyle = palette.secondary;
  context.lineWidth = 5;
  context.globalAlpha = 0.82;

  if (variant === 0) {
    context.beginPath();
    context.moveTo(384, 198);
    context.lineTo(384, 500);
    for (let index = 0; index < 5; index += 1) {
      const y = 238 + index * 52;
      context.moveTo(384, y);
      context.quadraticCurveTo(330 - index * 4, y - 22, 285 - index * 9, y - 4);
      context.moveTo(384, y + 12);
      context.quadraticCurveTo(438 + index * 3, y - 8, 480 + index * 8, y + 12);
    }
    context.stroke();
  } else if (variant === 1) {
    for (let ring = 0; ring < 4; ring += 1) {
      context.beginPath();
      context.arc(384, 342, 52 + ring * 36, 0, Math.PI * 2);
      context.stroke();
    }
    context.beginPath();
    context.moveTo(225, 342);
    context.lineTo(543, 342);
    context.moveTo(384, 183);
    context.lineTo(384, 501);
    context.stroke();
  } else if (variant === 2) {
    const nodes = [[270, 256], [384, 192], [500, 264], [324, 382], [456, 402], [384, 506]];
    context.beginPath();
    for (const [x, y] of nodes) {
      context.moveTo(384, 342);
      context.lineTo(x!, y!);
    }
    context.stroke();
    for (const [x, y] of nodes) {
      context.beginPath();
      context.arc(x!, y!, 17, 0, Math.PI * 2);
      context.fill();
    }
  } else if (variant === 3) {
    for (let index = 0; index < 5; index += 1) {
      context.beginPath();
      context.arc(260 + index * 62, 344, 116 - index * 12, Math.PI * 1.05, Math.PI * 1.95);
      context.stroke();
    }
  } else {
    context.beginPath();
    context.moveTo(230, 230);
    context.lineTo(520, 230);
    context.lineTo(520, 480);
    context.lineTo(450, 480);
    context.lineTo(450, 310);
    context.lineTo(310, 310);
    context.lineTo(310, 480);
    context.lineTo(230, 480);
    context.closePath();
    context.stroke();
    for (let index = 0; index < 4; index += 1) {
      context.beginPath();
      context.arc(310 + index * 46, 310, 10, 0, Math.PI * 2);
      context.fill();
    }
  }
  context.restore();
}

export function createBookCoverTexture(book: SceneBook, index: number): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 1152;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D is unavailable.");
  const palette = PALETTES[index % PALETTES.length] ?? PALETTES[0];

  context.fillStyle = palette.background;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = palette.ink;
  context.lineWidth = 4;
  context.globalAlpha = 0.78;
  context.strokeRect(54, 54, canvas.width - 108, canvas.height - 108);
  context.lineWidth = 1.5;
  context.strokeRect(68, 68, canvas.width - 136, canvas.height - 136);
  context.globalAlpha = 1;
  drawMotif(context, index % PALETTES.length, palette);

  const titleFont = book.title.length > 22 ? 48 : book.title.length > 14 ? 57 : 66;
  context.font = `600 ${titleFont}px "Songti SC", "Noto Serif CJK SC", serif`;
  context.textAlign = "center";
  context.textBaseline = "top";
  context.fillStyle = palette.ink;
  const lines = wrapLines(context, book.title, 590);
  const lineHeight = titleFont * 1.3;
  const titleTop = 686 - Math.max(0, lines.length - 2) * 20;
  lines.forEach((line, lineIndex) => context.fillText(line, 384, titleTop + lineIndex * lineHeight));

  if (book.subtitle) {
    context.globalAlpha = 0.82;
    context.font = `400 28px "PingFang SC", "Noto Sans CJK SC", sans-serif`;
    context.fillText(book.subtitle, 384, 1016);
  }

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}
