// pdf.js draws the pages. It loads with the first PDF: half a megabyte, with its worker.
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import type { Info } from './properties';
import { PX_PER_POINT, turned, type Size } from './view';

type Dates = { CreationDate?: string; ModDate?: string };
export type Pdf = { doc: PDFDocumentProxy; title: string | undefined; sizes: Size[]; info: Info & Dates; bytes: number };

export async function openPdf(url: string): Promise<Pdf> {
  const [pdfjs, { default: worker }] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  const data = await res.arrayBuffer();
  const bytes = data.byteLength; // read now: the worker takes the buffer
  const doc = await pdfjs.getDocument({ data }).promise;
  const [{ info }, sizes] = await Promise.all([
    doc.getMetadata(),
    Promise.all(Array.from({ length: doc.numPages }, (_, i) => doc.getPage(i + 1).then((p) => p.getViewport({ scale: 1 })))),
  ]);
  const meta = info as Info & Dates;
  return { doc, title: meta.Title, sizes: sizes.map((v) => ({ w: v.width, h: v.height })), info: meta, bytes };
}

/** What Properties needs beyond the info: its dates and whether it has JavaScript. */
export async function facts(pdf: Pdf): Promise<{ created: Date | null; modified: Date | null; js: boolean }> {
  const [{ PDFDateString }, js] = await Promise.all([import('pdfjs-dist'), pdf.doc.getJSActions()]);
  const date = (s?: string) => (s ? PDFDateString.toDateObject(s) : null);
  return { created: date(pdf.info.CreationDate), modified: date(pdf.info.ModDate), js: !!js };
}

const drawing = new WeakMap<HTMLCanvasElement, RenderTask>();

/** Draws page `n` (from 0) `cssWidth` px wide and turned `rotation` degrees, sharp on a high-density screen. */
export async function drawPage(pdf: Pdf, n: number, canvas: HTMLCanvasElement, cssWidth: number, rotation = 0): Promise<void> {
  const page = await pdf.doc.getPage(n + 1);
  drawing.get(canvas)?.cancel(); // not before the await: two calls must never draw on one canvas at once
  const viewport = page.getViewport({ scale: (cssWidth / turned(pdf.sizes[n], rotation).w) * devicePixelRatio, rotation: (page.rotate + rotation) % 360 });
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  const task = page.render({ canvas, viewport });
  drawing.set(canvas, task);
  try {
    await task.promise;
  } catch (e) {
    if ((e as Error).name !== 'RenderingCancelledException') throw e;
  }
}

/** A page's size on screen at a scale. */
export const pageSize = (page: Size, scale: number): Size => ({ w: page.w * scale * PX_PER_POINT, h: page.h * scale * PX_PER_POINT });
