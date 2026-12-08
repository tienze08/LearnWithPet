import type { PageLine } from "@/api/jlptReview.api";

/** Below this a line is likely misread and is offered for correction (measured on real JLPT pages). */
export const LOW_CONFIDENCE = 85;
/** Below this on average the page is not worth trusting; the learner is pointed to the AI reading. */
export const POOR_PAGE = 70;
const MAX_SIDE = 2400;

export interface ScanLine extends PageLine {
  /** 0-100 from the local reader; absent for AI lines and for lines the learner corrected. */
  confidence?: number;
}

type Worker = import("tesseract.js").Worker;
let worker: Promise<Worker> | undefined;

/** The language data (about 16 MB) is fetched once and kept by the browser; the module itself loads on first use. */
function getWorker() {
  worker ??= import("tesseract.js")
    .then((t) => t.createWorker("jpn"))
    .catch((e) => {
      worker = undefined;
      throw e;
    });
  return worker;
}

/**
 * Reads the page in the browser, no network call to Gemini. The page goes on a white square (as for the AI reader)
 * so both engines return boxes in the same 0-1000 square space and one overlay serves both.
 */
export async function readLocally(src: string): Promise<ScanLine[]> {
  const img = new Image();
  img.src = src;
  await img.decode();
  const side = Math.max(img.naturalWidth, img.naturalHeight);
  const scale = Math.min(1, MAX_SIDE / side);
  const px = Math.round(side * scale);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = px;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Trình duyệt không hỗ trợ xử lý ảnh");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, px, px);
  ctx.drawImage(img, 0, 0, img.naturalWidth * scale, img.naturalHeight * scale);

  const { data } = await (await getWorker()).recognize(canvas, {}, { blocks: true });
  const lines: ScanLine[] = [];
  for (const block of data.blocks ?? [])
    for (const paragraph of block.paragraphs)
      for (const l of paragraph.lines) {
        const text = l.text.replace(/\s+/g, "");
        if (!text) continue;
        const k = 1000 / px;
        lines.push({
          text,
          reading: null,
          confidence: Math.round(l.confidence),
          box: {
            ymin: l.bbox.y0 * k,
            xmin: l.bbox.x0 * k,
            ymax: l.bbox.y1 * k,
            xmax: l.bbox.x1 * k,
          },
        });
      }
  return lines;
}

export const averageConfidence = (lines: ScanLine[]) => {
  const scored = lines.filter((l) => l.confidence !== undefined);
  return scored.length ? scored.reduce((n, l) => n + (l.confidence ?? 0), 0) / scored.length : 100;
};
