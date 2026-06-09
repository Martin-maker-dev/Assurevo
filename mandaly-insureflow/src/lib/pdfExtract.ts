/**
 * Extract text from PDF line by line with column structure.
 * Uses PDF.js getTextContent() and groups by position for line/column accuracy.
 */

import * as pdfjsLib from "pdfjs-dist";

// Required for pdfjs-dist in browser: set worker source so Vite can resolve it
import pdfjsWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
(pdfjsLib as any).GlobalWorkerOptions.workerSrc = pdfjsWorker;

export interface TextItem {
  str: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
}

const LINE_Y_TOLERANCE = 8; // Same line if y within 8 units (more resilient)
const COLUMN_X_GAP = 20; // New column if x gap > 20

function getItemsWithPosition(page: pdfjsLib.PDFPageProxy): Promise<TextItem[]> {
  return page.getTextContent().then((content) => {
    const viewport = page.getViewport({ scale: 1 });
    const items: TextItem[] = [];
    for (const item of content.items as any[]) {
      const transform = item.transform;
      const x = transform[4];
      const y = transform[5];
      items.push({
        str: item.str,
        x,
        y,
        width: item.width,
        height: item.height,
      });
    }
    return items;
  });
}

/**
 * Group items by line (similar y), then by column (x gaps).
 * PDF y increases upward, so we sort by -y for top-to-bottom order.
 */
function itemsToLines(items: TextItem[]): string[][] {
  if (items.length === 0) return [];

  // Group by line: round y to tolerance
  const lineMap = new Map<number, TextItem[]>();
  for (const item of items) {
    const lineKey = Math.round(item.y / LINE_Y_TOLERANCE) * LINE_Y_TOLERANCE;
    if (!lineMap.has(lineKey)) lineMap.set(lineKey, []);
    lineMap.get(lineKey)!.push(item);
  }

  // Sort lines by y descending (top of page first in PDF coords)
  const sortedLineKeys = Array.from(lineMap.keys()).sort((a, b) => b - a);
  const lines: string[][] = [];

  for (const lineKey of sortedLineKeys) {
    const lineItems = lineMap.get(lineKey)!;
    lineItems.sort((a, b) => a.x - b.x);

    // Split into columns by x gap
    const columns: string[] = [];
    let currentCol: string[] = [];
    let lastX = -Infinity;

    for (const item of lineItems) {
      const w = item.width ?? (item.str.length * 5); // fallback when width missing
      if (item.x - lastX > COLUMN_X_GAP && currentCol.length > 0) {
        columns.push(currentCol.join(" ").trim());
        currentCol = [];
      }
      currentCol.push(item.str);
      lastX = item.x + w;
    }
    if (currentCol.length > 0) {
      columns.push(currentCol.join(" ").trim());
    }

    let line = columns.filter((c) => c.length > 0);
    // If no columns detected, treat whole line as one cell (avoid 0 extraction)
    if (line.length === 0 && lineItems.length > 0) {
      line = [lineItems.map((i) => i.str).join(" ").trim()];
    }
    if (line.length > 0) {
      lines.push(line);
    }
  }

  return lines;
}

/**
 * Extract PDF as array of lines, each line is array of column strings.
 * Returns JSON-serializable structure: { lines: string[][] }.
 * First row is typically the header.
 */
export async function extractPdfLinesAndColumns(
  file: File
): Promise<{ lines: string[][] }> {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({
    data: arrayBuffer,
    useSystemFonts: true,
    disableFontFace: true,
  }).promise;

  const numPages = pdf.numPages;
  const allLines: string[][] = [];

  for (let i = 1; i <= numPages; i++) {
    const page = await pdf.getPage(i);
    const items = await getItemsWithPosition(page);
    const pageLines = itemsToLines(items);
    for (const line of pageLines) {
      allLines.push(line);
    }
  }

  return { lines: allLines };
}

/**
 * Get raw text from PDF (line by line, one string). Used when geometric
 * extraction returns 0 lines so we can send text to GPT for structuring.
 */
export async function getRawTextFromPdf(file: File): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({
    data: arrayBuffer,
    useSystemFonts: true,
    disableFontFace: true,
  }).promise;

  const numPages = pdf.numPages;
  const pageTexts: string[] = [];

  for (let i = 1; i <= numPages; i++) {
    const page = await pdf.getPage(i);
    const items = await getItemsWithPosition(page);
    if (items.length === 0) continue;

    const lineMap = new Map<number, TextItem[]>();
    for (const item of items) {
      const lineKey = Math.round(item.y / LINE_Y_TOLERANCE) * LINE_Y_TOLERANCE;
      if (!lineMap.has(lineKey)) lineMap.set(lineKey, []);
      lineMap.get(lineKey)!.push(item);
    }

    const sortedLineKeys = Array.from(lineMap.keys()).sort((a, b) => b - a);
    for (const lineKey of sortedLineKeys) {
      const lineItems = lineMap.get(lineKey)!;
      lineItems.sort((a, b) => a.x - b.x);
      const lineText = lineItems.map((i) => i.str).join(" ").trim();
      if (lineText) pageTexts.push(lineText);
    }
  }

  return pageTexts.join("\n");
}

const MAX_PAGES_FOR_VISION = 5;
const VISION_RENDER_SCALE = 1.5;

/**
 * Render PDF pages to PNG base64 images (for scanned/image PDFs with no text).
 * Used when getRawTextFromPdf returns empty; send images to GPT-4o Vision.
 */
export async function renderPdfPagesToBase64(
  file: File
): Promise<string[]> {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({
    data: arrayBuffer,
    useSystemFonts: true,
    disableFontFace: true,
  }).promise;

  const numPages = Math.min(pdf.numPages, MAX_PAGES_FOR_VISION);
  const base64List: string[] = [];

  for (let i = 1; i <= numPages; i++) {
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale: VISION_RENDER_SCALE });
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) continue;
    await page.render({
      canvasContext: ctx,
      viewport,
      canvas,
    }).promise;
    const dataUrl = canvas.toDataURL("image/png");
    base64List.push(dataUrl);
  }

  return base64List;
}
