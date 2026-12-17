import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { DocumentChunk, KnowledgeDocument } from '../types/saara';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export async function extractDocumentLocally(file: File): Promise<{
  title: string;
  fileName: string;
  fileType: KnowledgeDocument['fileType'];
  sizeBytes: number;
  pageCount: number;
  ocrUsed: boolean;
  summary: string;
  chunks: DocumentChunk[];
}> {
  const lower = file.name.toLowerCase();
  const baseTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');

  if (lower.endsWith('.pdf')) {
    const buffer = await file.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
    const pdf = await loadingTask.promise;
    const chunks: DocumentChunk[] = [];
    let totalChars = 0;

    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const textContent = await page.getTextContent();
      const pageText = textContent.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();

      totalChars += pageText.length;
      if (pageText) {
        chunks.push({
          id: `chunk-${Date.now()}-${pageNum}`,
          pageNumber: pageNum,
          text: pageText,
        });
      }
    }

    const ocrUsed = totalChars === 0;
    if (chunks.length === 0) {
      chunks.push({
        id: `chunk-${Date.now()}-1`,
        pageNumber: 1,
        text: `Scanned PDF (${pdf.numPages} pages) indexed locally. No embedded text layer detected; attach Tesseract local OCR or add page notes for full keyword search.`,
      });
    }

    return {
      title: baseTitle,
      fileName: file.name,
      fileType: 'pdf',
      sizeBytes: file.size,
      pageCount: pdf.numPages,
      ocrUsed,
      summary: chunks[0].text.slice(0, 220),
      chunks,
    };
  }

  const rawText = await file.text();
  const normalized = rawText.replace(/\r\n/g, '\n').trim();
  const paragraphs = normalized
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const chunks: DocumentChunk[] = [];
  const step = 3;
  if (paragraphs.length === 0) {
    chunks.push({
      id: `chunk-${Date.now()}-1`,
      pageNumber: 1,
      text: normalized || 'Empty text document.',
    });
  } else {
    for (let i = 0; i < paragraphs.length; i += step) {
      const pageNumber = Math.floor(i / step) + 1;
      chunks.push({
        id: `chunk-${Date.now()}-${pageNumber}`,
        pageNumber,
        text: paragraphs.slice(i, i + step).join(' '),
      });
    }
  }

  const ext = lower.endsWith('.csv')
    ? 'csv'
    : lower.endsWith('.md')
      ? 'md'
      : lower.endsWith('.json')
        ? 'json'
        : 'txt';

  return {
    title: baseTitle,
    fileName: file.name,
    fileType: ext,
    sizeBytes: file.size,
    pageCount: Math.max(1, chunks.length),
    ocrUsed: false,
    summary: chunks[0].text.slice(0, 220),
    chunks,
  };
}
