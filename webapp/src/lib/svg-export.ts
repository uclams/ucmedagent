"use client";

/**
 * Publication-grade SVG, 300-DPI PNG, and RFC-4180 CSV export helpers.
 * Serializes live React-rendered vector <svg> elements with explicit typography
 * and crisp white paper background so exports open cleanly in Illustrator,
 * Figma, Word, Google Docs, and LaTeX pipelines.
 */

const JOURNAL_FONT_CSS = `
  text {
    font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
    font-variant-numeric: tabular-nums;
  }
  .svg-mono {
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-variant-numeric: tabular-nums;
  }
`;

function getSvgDimensions(svg: SVGSVGElement): { width: number; height: number } {
  const vb = svg.viewBox?.baseVal;
  if (vb && vb.width > 0 && vb.height > 0) {
    return { width: vb.width, height: vb.height };
  }
  const rect = svg.getBoundingClientRect();
  return {
    width: Math.max(1, Math.round(rect.width || 920)),
    height: Math.max(1, Math.round(rect.height || 520)),
  };
}

function buildStandaloneSvgMarkup(svg: SVGSVGElement): { markup: string; width: number; height: number } {
  const { width, height } = getSvgDimensions(svg);
  const clone = svg.cloneNode(true) as SVGSVGElement;

  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("xmlns:xlink", "http://www.w3.org/1999/xlink");
  clone.setAttribute("width", String(width));
  clone.setAttribute("height", String(height));
  if (!clone.getAttribute("viewBox")) {
    clone.setAttribute("viewBox", `0 0 ${width} ${height}`);
  }

  // Strip interactive-only tooltip overlays marked with data-export-ignore="true"
  clone.querySelectorAll('[data-export-ignore="true"]').forEach((el) => el.remove());

  const ns = "http://www.w3.org/2000/svg";
  const style = document.createElementNS(ns, "style");
  style.textContent = JOURNAL_FONT_CSS;

  const bg = document.createElementNS(ns, "rect");
  bg.setAttribute("x", "0");
  bg.setAttribute("y", "0");
  bg.setAttribute("width", String(width));
  bg.setAttribute("height", String(height));
  bg.setAttribute("fill", "#ffffff");

  clone.insertBefore(bg, clone.firstChild);
  clone.insertBefore(style, clone.firstChild);

  const serializer = new XMLSerializer();
  const raw = serializer.serializeToString(clone);
  return {
    markup: `<?xml version="1.0" encoding="UTF-8"?>\n${raw}`,
    width,
    height,
  };
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function exportSvgElement(svg: SVGSVGElement | null, filename: string) {
  if (!svg) return;
  const { markup } = buildStandaloneSvgMarkup(svg);
  const blob = new Blob([markup], { type: "image/svg+xml;charset=utf-8" });
  triggerDownload(blob, filename.endsWith(".svg") ? filename : `${filename}.svg`);
}

// Canvas exports use the browser's default pixel density. Set the PNG pHYs
// chunk to 11,811 pixels/metre (300 dpi), retaining the original print size.
async function withPrintDensity(png: Blob) {
  const bytes = await png.arrayBuffer();
  const view = new DataView(bytes);
  const density = new Uint8Array([0, 0, 0, 9, 112, 72, 89, 115, 0, 0, 46, 35, 0, 0, 46, 35, 1, 120, 165, 63, 118]);
  for (let offset = 8; offset + 12 <= bytes.byteLength;) {
    const length = view.getUint32(offset);
    const type = view.getUint32(offset + 4);
    const next = offset + 12 + length;
    if (type === 0x70485973 || type === 0x49444154) { // pHYs or first IDAT
      const remaining = type === 0x70485973 ? next : offset;
      return new Blob([bytes.slice(0, offset), density, bytes.slice(remaining)], { type: "image/png" });
    }
    offset = next;
  }
  throw new Error("PNG image data missing");
}

export async function exportPng300Dpi(
  svg: SVGSVGElement | null,
  filename: string,
): Promise<void> {
  if (!svg) return;
  const { markup, width, height } = buildStandaloneSvgMarkup(svg);
  const svgBlob = new Blob([markup], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.decoding = "async";
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Failed to rasterize SVG"));
      image.src = url;
    });

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * 300 / 96);
    canvas.height = Math.round(height * 300 / 96);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D context unavailable");

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("PNG encoding failed"));
      }, "image/png");
    });

    triggerDownload(await withPrintDensity(pngBlob), filename.endsWith(".png") ? filename : `${filename}.png`);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const s = value === null || value === undefined ? "" : String(value);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function exportCsvRows(
  headers: string[],
  rows: (string | number | null | undefined)[][],
  filename: string,
) {
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((r) => r.map(escapeCsvCell).join(",")),
  ];
  const blob = new Blob([lines.join("\n") + "\n"], { type: "text/csv;charset=utf-8" });
  triggerDownload(blob, filename.endsWith(".csv") ? filename : `${filename}.csv`);
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}
