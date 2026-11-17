import { jsPDF } from 'jspdf';

function isElementHiddenOrNoPrint(el: Element | null, root: HTMLElement): boolean {
  let curr: Element | null = el;
  while (curr && curr !== root) {
    if (curr instanceof HTMLElement) {
      if (
        curr.classList.contains('no-print') ||
        curr.classList.contains('hidden') ||
        curr.classList.contains('sr-only')
      ) {
        return true;
      }
      const style = window.getComputedStyle(curr);
      if (
        style.display === 'none' ||
        style.visibility === 'hidden' ||
        parseFloat(style.opacity || '1') === 0
      ) {
        return true;
      }
    }
    curr = curr.parentElement;
  }
  return false;
}

function isTransparentColor(color: string | null | undefined): boolean {
  if (!color) return true;
  const c = color.trim().toLowerCase();
  return (
    c === 'transparent' ||
    c === 'rgba(0, 0, 0, 0)' ||
    c === 'rgba(0,0,0,0)' ||
    c === 'hsla(0, 0%, 0%, 0)'
  );
}

function drawImageContained(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  objectFit: string
) {
  try {
    if (!img.complete || img.naturalWidth === 0 || img.naturalHeight === 0) {
      return;
    }
    if (objectFit === 'fill' || objectFit === 'cover') {
      ctx.drawImage(img, x, y, w, h);
      return;
    }
    const imgRatio = img.naturalWidth / img.naturalHeight;
    const boxRatio = w / h;
    let drawW = w;
    let drawH = h;
    if (imgRatio > boxRatio) {
      drawH = w / imgRatio;
    } else {
      drawW = h * imgRatio;
    }
    const drawX = x + (w - drawW) / 2;
    const drawY = y + (h - drawH) / 2;
    ctx.drawImage(img, drawX, drawY, drawW, drawH);
  } catch {
    // Ignore cross-origin or broken image draw errors safely
  }
}

/**
 * Renders the exact DOM layout of #alazhar-report-sheet or #alazhar-budaya-report-sheet
 * directly onto a high-DPI 2D HTMLCanvasElement without using SVG foreignObject or html-to-image.
 * This completely prevents browser "Script error." / img.decode() rejections.
 */
function renderReportElementToCanvas(element: HTMLElement, scale = 2.5): HTMLCanvasElement {
  const rootRect = element.getBoundingClientRect();
  const width = Math.max(Math.round(rootRect.width), 812);
  const height = Math.max(Math.round(rootRect.height), 1247);

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);

  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.scale(scale, scale);

  // 1. Pure white F4 sheet background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  // 2. Traverse all descendant elements in document order for backgrounds, borders, and images
  const allElements = [element, ...Array.from(element.querySelectorAll('*'))];

  for (const node of allElements) {
    if (!(node instanceof HTMLElement)) continue;
    if (node !== element && isElementHiddenOrNoPrint(node, element)) continue;

    const rect = node.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) continue;

    const x = rect.left - rootRect.left;
    const y = rect.top - rootRect.top;
    const w = rect.width;
    const h = rect.height;

    const style = window.getComputedStyle(node);

    // Draw background color (skip root shadow/border wrapper if white)
    if (node !== element && !isTransparentColor(style.backgroundColor)) {
      ctx.fillStyle = style.backgroundColor;
      ctx.fillRect(x, y, w, h);
    }

    // Draw <img> elements (Logo Al Azhar, Bismillah, Logo Yayasan, Border Image, TTD)
    if (node instanceof HTMLImageElement) {
      drawImageContained(ctx, node, x, y, w, h, style.objectFit || 'contain');
    }

    // Draw element borders (tables, cells, semester box, etc.)
    if (node !== element) {
      const bt = parseFloat(style.borderTopWidth || '0');
      const br = parseFloat(style.borderRightWidth || '0');
      const bb = parseFloat(style.borderBottomWidth || '0');
      const bl = parseFloat(style.borderLeftWidth || '0');

      if (bt > 0 && style.borderTopStyle !== 'none' && !isTransparentColor(style.borderTopColor)) {
        ctx.strokeStyle = style.borderTopColor || '#000000';
        ctx.lineWidth = Math.max(0.8, bt);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + w, y);
        ctx.stroke();
      }
      if (
        br > 0 &&
        style.borderRightStyle !== 'none' &&
        !isTransparentColor(style.borderRightColor)
      ) {
        ctx.strokeStyle = style.borderRightColor || '#000000';
        ctx.lineWidth = Math.max(0.8, br);
        ctx.beginPath();
        ctx.moveTo(x + w, y);
        ctx.lineTo(x + w, y + h);
        ctx.stroke();
      }
      if (
        bb > 0 &&
        style.borderBottomStyle !== 'none' &&
        !isTransparentColor(style.borderBottomColor)
      ) {
        ctx.strokeStyle = style.borderBottomColor || '#000000';
        ctx.lineWidth = Math.max(0.8, bb);
        ctx.beginPath();
        ctx.moveTo(x, y + h);
        ctx.lineTo(x + w, y + h);
        ctx.stroke();
      }
      if (
        bl > 0 &&
        style.borderLeftStyle !== 'none' &&
        !isTransparentColor(style.borderLeftColor)
      ) {
        ctx.strokeStyle = style.borderLeftColor || '#000000';
        ctx.lineWidth = Math.max(0.8, bl);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + h);
        ctx.stroke();
      }
    }
  }

  // 3. Traverse all visible TEXT_NODEs and draw each word/token at its exact browser-computed Range position
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, null);
  const range = document.createRange();

  let currentTextNode = walker.nextNode();
  while (currentTextNode) {
    const textNode = currentTextNode as Text;
    currentTextNode = walker.nextNode();

    const parent = textNode.parentElement;
    if (!parent || isElementHiddenNoPrintFast(parent, element)) continue;

    const rawText = textNode.nodeValue || '';
    if (!rawText.trim()) continue;

    const style = window.getComputedStyle(parent);
    const fontWeight = style.fontWeight || '400';
    const fontStyle = style.fontStyle || 'normal';
    const fontSize = style.fontSize || '12px';
    const fontFamily = style.fontFamily || 'sans-serif';
    const textTransform = style.textTransform || 'none';
    const isUnderlined = (style.textDecorationLine || '').includes('underline');

    ctx.font = `${fontStyle} ${fontWeight} ${fontSize} ${fontFamily}`;
    ctx.fillStyle = '#000000';
    ctx.textBaseline = 'top';

    // Tokenize by non-whitespace chunks so wrapped & justified lines align word-for-word
    const tokenRegex = /\S+/g;
    let match: RegExpExecArray | null;
    while ((match = tokenRegex.exec(rawText)) !== null) {
      const startIdx = match.index;
      const endIdx = startIdx + match[0].length;
      try {
        range.setStart(textNode, startIdx);
        range.setEnd(textNode, endIdx);
        const tokenRect = range.getBoundingClientRect();
        if (tokenRect.width <= 0 || tokenRect.height <= 0) continue;

        let word = match[0];
        if (textTransform === 'uppercase') {
          word = word.toUpperCase();
        } else if (textTransform === 'lowercase') {
          word = word.toLowerCase();
        }

        const tx = tokenRect.left - rootRect.left;
        const ty = tokenRect.top - rootRect.top;

        ctx.fillText(word, tx, ty);

        if (isUnderlined) {
          const fontPx = parseFloat(fontSize) || 12;
          const underlineY = ty + fontPx + 1;
          ctx.strokeStyle = '#000000';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(tx, underlineY);
          ctx.lineTo(tx + tokenRect.width, underlineY);
          ctx.stroke();
        }
      } catch {
        // Ignore range measurement issues
      }
    }
  }

  return canvas;
}

function isElementHiddenNoPrintFast(el: HTMLElement, root: HTMLElement): boolean {
  return isElementHiddenOrNoPrint(el, root);
}

/**
 * Generates and downloads a single-page F4 Portrait PDF (.pdf, 215mm x 330mm)
 * containing ONLY the target report card element (#alazhar-report-sheet or #alazhar-budaya-report-sheet),
 * automatically excluding any .no-print controls.
 */
export async function exportReportElementToPdf(
  elementId: string,
  fileName: string
): Promise<boolean> {
  const element = document.getElementById(elementId);
  if (!element) return false;

  try {
    const canvas = renderReportElementToCanvas(element, 2.5);
    const dataUrl = canvas.toDataURL('image/png', 0.98);

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: [215, 330],
      compress: true,
    });

    const pageWidthMm = 215;
    const pageHeightMm = 330;

    const aspectRatio = canvas.height / Math.max(canvas.width, 1);

    let renderWidthMm = pageWidthMm;
    let renderHeightMm = renderWidthMm * aspectRatio;

    // Guarantee it fits strictly on 1 single F4 page (halaman raport saja)
    if (renderHeightMm > pageHeightMm) {
      renderHeightMm = pageHeightMm;
      renderWidthMm = renderHeightMm / aspectRatio;
    }

    const offsetX = Math.max(0, (pageWidthMm - renderWidthMm) / 2);
    const offsetY = 0;

    pdf.addImage(
      dataUrl,
      'PNG',
      offsetX,
      offsetY,
      renderWidthMm,
      renderHeightMm,
      undefined,
      'FAST'
    );

    const cleanFileName = fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`;
    pdf.save(cleanFileName);
    return true;
  } catch (err) {
    console.error('Failed to generate PDF:', err);
    return false;
  }
}

export interface F4PrintPayload {
  title: string;
  html: string;
  reportType?: 'adab' | 'budaya';
  studentId?: string;
  semester?: string;
  createdAt: number;
}

export interface F4PrintOptions {
  reportType?: 'adab' | 'budaya';
  studentId?: string;
  semester?: string;
}

export const F4_PRINT_STORAGE_KEY = 'alazhar_f4_print_payload_v1';
export const F4_PRINT_CHANNEL_NAME = 'alazhar_f4_print_channel_v1';

let latestF4PrintPayload: F4PrintPayload | null = null;

if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
  try {
    const channel = new BroadcastChannel(F4_PRINT_CHANNEL_NAME);
    channel.onmessage = (event) => {
      if (event.data?.type === 'REQUEST_F4_PRINT_PAYLOAD' && latestF4PrintPayload) {
        channel.postMessage({
          type: 'F4_PRINT_PAYLOAD_RESPONSE',
          payload: latestF4PrintPayload,
        });
      }
    };
  } catch {
    // Ignore BroadcastChannel errors
  }
}

export function getStoredF4PrintPayload(): F4PrintPayload | null {
  if (typeof window === 'undefined') return null;

  // 1. Check URL #hash first (100% immune to Chrome third-party iframe storage partitioning!)
  try {
    const hash = window.location.hash || '';
    if (hash.startsWith('#f4payload=')) {
      const encoded = hash.slice('#f4payload='.length);
      const jsonStr = decodeURIComponent(encoded);
      const parsed = JSON.parse(jsonStr) as F4PrintPayload;
      if (parsed && parsed.html) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn('Failed to parse #f4payload from URL hash:', err);
  }

  // 2. Check same-origin window.opener memory
  try {
    const openerPayload = (window.opener as unknown as Record<string, unknown>)
      ?.__ALAZHAR_F4_PRINT_PAYLOAD__ as F4PrintPayload | undefined;
    if (openerPayload && openerPayload.html) {
      return openerPayload;
    }
  } catch {
    // Ignore cross-origin opener access errors
  }

  // 3. Check in-memory variable
  if (latestF4PrintPayload && latestF4PrintPayload.html) {
    return latestF4PrintPayload;
  }

  // 4. Check localStorage
  try {
    const raw = localStorage.getItem(F4_PRINT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as F4PrintPayload;
      if (parsed && parsed.html) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage read errors
  }

  return null;
}

export function buildCleanClonedReportSheet(element: HTMLElement): HTMLElement {
  const clonedSheet = element.cloneNode(true) as HTMLElement;
  clonedSheet.querySelectorAll('.no-print').forEach((node) => node.remove());

  // Sync any form input/select/textarea values into attributes so serialized HTML is accurate
  const origInputs = element.querySelectorAll('input, textarea, select');
  const clonedInputs = clonedSheet.querySelectorAll('input, textarea, select');
  origInputs.forEach((orig, idx) => {
    const clone = clonedInputs[idx];
    if (!clone) return;
    if (orig instanceof HTMLInputElement && clone instanceof HTMLInputElement) {
      if (orig.type === 'checkbox' || orig.type === 'radio') {
        if (orig.checked) clone.setAttribute('checked', 'checked');
        else clone.removeAttribute('checked');
      } else {
        clone.setAttribute('value', orig.value);
      }
    } else if (orig instanceof HTMLTextAreaElement && clone instanceof HTMLTextAreaElement) {
      clone.textContent = orig.value;
    } else if (orig instanceof HTMLSelectElement && clone instanceof HTMLSelectElement) {
      Array.from(clone.options).forEach((opt, oIdx) => {
        if (oIdx === orig.selectedIndex) opt.setAttribute('selected', 'selected');
        else opt.removeAttribute('selected');
      });
    }
  });

  return clonedSheet;
}

export function extractCleanReportHtml(elementId: string): string | null {
  const element = document.getElementById(elementId);
  if (!element) return null;
  const cloned = buildCleanClonedReportSheet(element);
  return cloned.outerHTML;
}

function mountIsolatedF4ReportSheet(element: HTMLElement): {
  printRoot: HTMLElement;
  clonedSheet: HTMLElement;
} {
  let printRoot = document.getElementById('f4-print-isolation-root');
  if (!printRoot) {
    printRoot = document.createElement('div');
    printRoot.id = 'f4-print-isolation-root';
    document.body.appendChild(printRoot);
  }

  const clonedSheet = buildCleanClonedReportSheet(element);

  printRoot.innerHTML = '';
  printRoot.appendChild(clonedSheet);
  document.body.classList.add('printing-single-report');

  return { printRoot, clonedSheet };
}

function saveF4PrintPayload(
  title: string,
  html: string,
  options?: F4PrintOptions
): F4PrintPayload {
  const payload: F4PrintPayload = {
    title,
    html,
    reportType: options?.reportType,
    studentId: options?.studentId,
    semester: options?.semester,
    createdAt: Date.now(),
  };
  latestF4PrintPayload = payload;

  try {
    (window as unknown as Record<string, unknown>).__ALAZHAR_F4_PRINT_PAYLOAD__ = payload;
  } catch {
    // ignore
  }

  try {
    localStorage.setItem(F4_PRINT_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    try {
      localStorage.removeItem(F4_PRINT_STORAGE_KEY);
      localStorage.setItem(F4_PRINT_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore quota issues
    }
  }

  if ('BroadcastChannel' in window) {
    try {
      const channel = new BroadcastChannel(F4_PRINT_CHANNEL_NAME);
      channel.postMessage({
        type: 'F4_PRINT_PAYLOAD_RESPONSE',
        payload,
      });
    } catch {
      // ignore
    }
  }

  return payload;
}

// Automatically isolate the visible report card if the user presses Ctrl+P / Cmd+P
if (typeof window !== 'undefined') {
  window.addEventListener('beforeprint', () => {
    if (document.body.classList.contains('printing-single-report')) return;
    const activeReport =
      document.getElementById('alazhar-report-sheet') ||
      document.getElementById('alazhar-budaya-report-sheet');
    if (activeReport) {
      mountIsolatedF4ReportSheet(activeReport);
    }
  });

  window.addEventListener('afterprint', () => {
    if (document.body.classList.contains('standalone-f4-print-page')) return;
    setTimeout(() => {
      document.body.classList.remove('printing-single-report');
    }, 600);
  });
}

/**
 * Directly opens the computer's Print Dialog printing ONLY the specified
 * report card sheet (#alazhar-report-sheet or #alazhar-budaya-report-sheet)
 * formatted for 1 single F4 page (215mm x 330mm).
 *
 * - Runs synchronously inside the user click handler so transient user activation is preserved.
 * - If the current window is unsandboxed, `window.print()` fires `beforeprint` synchronously
 *   and opens the native OS Print Dialog directly.
 * - If the current window is inside a sandboxed preview iframe (where `allow-modals` is not set
 *   and `window.print()` is ignored by the browser), it immediately opens a sandbox-escaping
 *   top-level F4 Print tab (`?f4print=1...#f4payload=...`) carrying the report card HTML directly
 *   in the URL hash so it renders immediately without relying on partitioned localStorage.
 */
export async function printReportElementOnly(
  elementId: string,
  documentTitle: string,
  _fallbackPdfFileName?: string,
  options?: F4PrintOptions
): Promise<'printed' | 'print_tab_opened' | 'pdf_fallback'> {
  const element = document.getElementById(elementId);
  if (!element) {
    return 'pdf_fallback';
  }

  const originalTitle = document.title;
  document.title = documentTitle;

  const { clonedSheet } = mountIsolatedF4ReportSheet(element);
  const payload = saveF4PrintPayload(documentTitle, clonedSheet.outerHTML, options);

  let beforePrintFired = false;
  const onBeforePrint = () => {
    beforePrintFired = true;
  };

  window.addEventListener('beforeprint', onBeforePrint, { once: true });

  const restoreTitle = () => {
    setTimeout(() => {
      document.title = originalTitle;
      if (!document.body.classList.contains('standalone-f4-print-page')) {
        document.body.classList.remove('printing-single-report');
      }
    }, 600);
    window.removeEventListener('afterprint', restoreTitle);
  };

  window.addEventListener('afterprint', restoreTitle);

  try {
    window.print();
  } catch (err) {
    console.warn('Direct window.print() threw:', err);
  }

  window.removeEventListener('beforeprint', onBeforePrint);

  if (beforePrintFired) {
    return 'printed';
  }

  // Native window.print() was blocked by the preview iframe sandbox (missing allow-modals).
  window.removeEventListener('afterprint', restoreTitle);
  document.title = originalTitle;
  document.body.classList.remove('printing-single-report');

  const params = new URLSearchParams();
  params.set('f4print', String(Date.now()));
  if (options?.reportType) params.set('reportType', options.reportType);
  if (options?.studentId) params.set('studentId', options.studentId);
  if (options?.semester) params.set('semester', options.semester);

  let hashFragment = '';
  try {
    const serialized = encodeURIComponent(JSON.stringify(payload));
    // URL hash fragments stay 100% client-side and bypass third-party storage partitioning
    if (serialized.length < 1800000) {
      hashFragment = `#f4payload=${serialized}`;
    }
  } catch {
    hashFragment = '';
  }

  const printUrl = `${window.location.origin}${window.location.pathname}?${params.toString()}${hashFragment}`;
  let openedWin: Window | null = null;
  try {
    openedWin = window.open(printUrl, '_blank');
  } catch {
    openedWin = null;
  }

  if (!openedWin) {
    try {
      const link = document.createElement('a');
      link.href = printUrl;
      link.target = '_blank';
      document.body.appendChild(link);
      link.click();
      link.remove();
      return 'print_tab_opened';
    } catch {
      if (_fallbackPdfFileName) {
        await exportReportElementToPdf(elementId, _fallbackPdfFileName);
      }
      return 'pdf_fallback';
    }
  }

  return 'print_tab_opened';
}
