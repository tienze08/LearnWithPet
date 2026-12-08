// Builds a local exam from a scanned paper: crops each question out of the PDF and writes public/exams/<id>/.
// Usage: node tools/importExam.mjs tools/exams/n3-2024-07.json "path/to/exam.pdf"
// The output holds copyrighted exam content, so public/exams/ is git-ignored: never commit or publish it.
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { strict as assert } from "node:assert";
import { fileURLToPath } from "node:url";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";

const [specFile, pdfFile] = process.argv.slice(2);
assert.ok(specFile && pdfFile, "usage: node tools/importExam.mjs <spec.json> <exam.pdf>");
const spec = JSON.parse(readFileSync(specFile, "utf8"));
const root = new URL("../public/exams/", import.meta.url);
const out = new URL(`${spec.id}/`, root);
mkdirSync(out, { recursive: true });

const lib = fileURLToPath(new URL("../node_modules/pdfjs-dist/", import.meta.url));
const doc = await pdfjs.getDocument({
  data: new Uint8Array(readFileSync(pdfFile)),
  cMapUrl: `${lib}cmaps/`,
  cMapPacked: true,
  standardFontDataUrl: `${lib}standard_fonts/`,
  wasmUrl: `${lib}wasm/`,
}).promise;

const SCALE = 2;
const pages = new Map();
async function pageImage(n) {
  if (!pages.has(n)) {
    const page = await doc.getPage(n);
    const viewport = page.getViewport({ scale: SCALE });
    const canvas = createCanvas(Math.round(viewport.width), Math.round(viewport.height));
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvas, canvasContext: ctx, viewport }).promise;
    pages.set(n, await loadImage(canvas.toBuffer("image/png")));
  }
  return pages.get(n);
}

const written = new Map();
/** Saves one crop (once) and returns its image entry. */
async function crop([n, top, bottom, left = 56, right = 580], alt) {
  const name = `p${n}-${top}-${left}.jpg`;
  if (!written.has(name)) {
    assert.ok(n >= 1 && n <= doc.numPages && bottom > top && right > left, `bad crop ${name}`);
    const w = (right - left) * SCALE;
    const h = (bottom - top) * SCALE;
    const canvas = createCanvas(w, h);
    const ctx = canvas.getContext("2d");
    ctx.drawImage(await pageImage(n), left * SCALE, top * SCALE, w, h, 0, 0, w, h);
    // Some scans circle the correct picture in red; paint that out so the paper does not give the answer away.
    if (spec.eraseRed?.some(([p, t]) => p === n && t === top)) {
      const data = ctx.getImageData(0, 0, w, h);
      const px = data.data;
      for (let i = 0; i < px.length; i += 4)
        if (px[i] - px[i + 1] > 40 && px[i] - px[i + 2] > 40) px[i] = px[i + 1] = px[i + 2] = 255;
      ctx.putImageData(data, 0, 0);
    }
    writeFileSync(new URL(name, out), canvas.toBuffer("image/jpeg", 88));
    written.set(name, { src: `/exams/${spec.id}/${name}`, width: w, height: h });
  }
  return { ...written.get(name), alt };
}
const crops = async (list, alt) => Promise.all(list.map((c) => crop(c, alt)));

const sections = [];
for (const s of spec.sections) {
  const groups = [];
  for (const g of s.groups) {
    const questions = [];
    for (const [i, answer] of g.answers.entries()) {
      const number = g.first + i;
      const label = `問題${g.number}, câu ${number}`;
      assert.ok(
        answer >= 1 && answer <= g.choices,
        `${s.id} ${label}: answer ${answer} out of range`,
      );
      const stimulus = g.stimuli?.[i] ?? g.stimulus ?? [];
      const own = g.questions?.[i] ?? [];
      const images = [
        ...(await crops(stimulus, `Bài đọc của ${label} (ảnh chụp đề)`)),
        ...(await crops(own, `Đề ${label} (ảnh chụp đề)`)),
      ];
      questions.push({
        number,
        prompt: "",
        images,
        choices: Array.from({ length: g.choices }, (_, c) => String(c + 1)),
        answer: answer - 1,
      });
    }
    for (const list of [g.questions, g.stimuli])
      assert.ok(
        !list || list.length === g.answers.length,
        `${s.id} 問題${g.number}: crop count differs from answers`,
      );
    groups.push({
      number: g.number,
      instructionImages: await crops(g.instruction, `Hướng dẫn 問題${g.number}`),
      questions,
    });
  }
  sections.push({ id: s.id, durationMinutes: s.durationMinutes, groups });
}

const exam = {
  id: spec.id,
  level: spec.level,
  year: spec.year,
  month: spec.month,
  sample: false,
  sections,
};
writeFileSync(new URL("exam.json", out), JSON.stringify(exam));
const indexFile = new URL("index.json", root);
const ids = existsSync(indexFile) ? JSON.parse(readFileSync(indexFile, "utf8")) : [];
writeFileSync(indexFile, JSON.stringify([...new Set([...ids, spec.id])]));

const count = sections.flatMap((s) => s.groups.flatMap((g) => g.questions)).length;
console.log(`${spec.id}: ${count} questions, ${written.size} images`);
