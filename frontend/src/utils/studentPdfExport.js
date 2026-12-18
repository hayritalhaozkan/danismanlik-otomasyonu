import React from 'react';
import { createRoot } from 'react-dom/client';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import StudentPrintDocument from '../components/StudentPrintDocument.jsx';

const A4_WIDTH_MM = 210;
const A4_HEIGHT_MM = 297;

function sanitizePdfFilename(name, fallback = 'ogrenci') {
  const cleaned = String(name || '')
    .replace(/[\\/:*?"<>|\r\n]+/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || fallback;
}

async function waitForImages(container) {
  const images = Array.from(container.querySelectorAll('img'));
  await Promise.all(
    images.map((img) => {
      if (img.complete) return Promise.resolve();
      return new Promise((resolve) => {
        img.addEventListener('load', resolve, { once: true });
        img.addEventListener('error', resolve, { once: true });
      });
    })
  );
}

function addCanvasFittedToSinglePage(pdf, canvas) {
  const ratio = Math.min(A4_WIDTH_MM / canvas.width, A4_HEIGHT_MM / canvas.height);
  const drawW = canvas.width * ratio;
  const drawH = canvas.height * ratio;
  const offsetX = (A4_WIDTH_MM - drawW) / 2;
  pdf.addImage(canvas.toDataURL('image/png'), 'PNG', offsetX, 0, drawW, drawH, undefined, 'FAST');
}

function addCanvasPaginated(pdf, canvas) {
  const pxPerMm = canvas.width / A4_WIDTH_MM;
  const pageHeightPx = Math.floor(A4_HEIGHT_MM * pxPerMm);

  if (canvas.height <= pageHeightPx) {
    const drawH = canvas.height / pxPerMm;
    pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, A4_WIDTH_MM, drawH, undefined, 'FAST');
    return;
  }

  let renderedPx = 0;
  let pageIndex = 0;
  while (renderedPx < canvas.height) {
    if (pageIndex > 0) pdf.addPage();
    const sliceHeightPx = Math.min(pageHeightPx, canvas.height - renderedPx);
    const sliceCanvas = document.createElement('canvas');
    sliceCanvas.width = canvas.width;
    sliceCanvas.height = sliceHeightPx;
    const ctx = sliceCanvas.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
    ctx.drawImage(
      canvas,
      0,
      renderedPx,
      canvas.width,
      sliceHeightPx,
      0,
      0,
      canvas.width,
      sliceHeightPx
    );
    const drawH = sliceHeightPx / pxPerMm;
    pdf.addImage(sliceCanvas.toDataURL('image/png'), 'PNG', 0, 0, A4_WIDTH_MM, drawH, undefined, 'FAST');
    renderedPx += sliceHeightPx;
    pageIndex += 1;
  }
}

/**
 * Generates an A4 PDF Blob for a single student using the exact official TF-ÖİŞL-13 print layout.
 * Page 1: Student Information Form (kept intact on 1 page without splitting).
 * Page 2+: Advisor Notes (starts cleanly at the top of Page 2 when notes exist).
 */
export async function generateStudentPdfBlob(student, notes = []) {
  const host = document.createElement('div');
  host.style.position = 'absolute';
  host.style.left = '-10000px';
  host.style.top = '0';
  host.style.width = '794px';
  host.style.background = '#FFFFFF';
  host.style.pointerEvents = 'none';
  document.body.appendChild(host);

  const root = createRoot(host);
  try {
    root.render(<StudentPrintDocument formData={student} notes={notes} exportMode />);
    await new Promise((resolve) => window.requestAnimationFrame(() => window.setTimeout(resolve, 100)));
    await waitForImages(host);

    const formPageEl = host.querySelector('.student-print-page-form');
    const notesPageEl = host.querySelector('.student-print-page-notes');

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true
    });

    const captureOpts = {
      scale: 2.5,
      useCORS: true,
      backgroundColor: '#FFFFFF',
      scrollX: 0,
      scrollY: 0,
      windowWidth: 794,
      logging: false
    };

    if (formPageEl) {
      const formCanvas = await html2canvas(formPageEl, captureOpts);
      addCanvasFittedToSinglePage(pdf, formCanvas);
    }

    if (notesPageEl) {
      const notesCanvas = await html2canvas(notesPageEl, captureOpts);
      pdf.addPage();
      addCanvasPaginated(pdf, notesCanvas);
    }

    return pdf.output('blob');
  } finally {
    root.unmount();
    host.remove();
  }
}

/**
 * Generates an individual PDF file for every student and bundles them into a ZIP archive.
 */
export async function generateArchivePdfZipBlob(items = [], onProgress = null) {
  const zip = new JSZip();
  const total = items.length;
  const usedNames = new Set();

  for (let i = 0; i < total; i += 1) {
    const item = items[i];
    const student = item?.student || item;
    const notes = Array.isArray(item?.notes) ? item.notes : [];

    onProgress?.(i + 1, total);
    const pdfBlob = await generateStudentPdfBlob(student, notes);
    const rawBase = sanitizePdfFilename(
      `${student?.ogrenci_no || 'ogrenci'}_${student?.ad_soyad || ''}`,
      `ogrenci_${i + 1}`
    );
    let filename = `${rawBase}.pdf`;
    let suffix = 2;
    while (usedNames.has(filename.toLowerCase())) {
      filename = `${rawBase}_${suffix}.pdf`;
      suffix += 1;
    }
    usedNames.add(filename.toLowerCase());
    zip.file(filename, pdfBlob);
  }

  return zip.generateAsync({ type: 'blob' });
}
