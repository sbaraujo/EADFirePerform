import type { FormulaItem } from '../types/epcid';

export interface RenderedPdfImage {
  dataUrl: string;
  format: 'PNG' | 'JPEG';
  width: number;
  height: number;
}

const imageCache = new Map<string, RenderedPdfImage | null>();

/**
 * Loads any bundled or /public image (including .jfif, .jpg, .png) into an
 * HTMLCanvasElement and converts it into a jsPDF-safe JPEG/PNG data URL.
 * Runs 100% offline with cached results and graceful error handling.
 */
export async function loadImageAsPdfData(
  url: string,
  options?: { maxDim?: number; transparent?: boolean; quality?: number }
): Promise<RenderedPdfImage | null> {
  if (!url || typeof document === 'undefined') return null;
  const maxDim = options?.maxDim ?? 1280;
  const transparent = options?.transparent ?? false;
  const quality = options?.quality ?? 0.86;
  const cacheKey = `${url}|${maxDim}|${transparent ? 'png' : 'jpg'}`;
  if (imageCache.has(cacheKey)) {
    return imageCache.get(cacheKey) ?? null;
  }

  const result = await new Promise<RenderedPdfImage | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => resolve(null), 6000);

    img.onload = () => {
      window.clearTimeout(timer);
      try {
        const natW = img.naturalWidth || img.width || 800;
        const natH = img.naturalHeight || img.height || 600;
        const scale = Math.min(1, maxDim / Math.max(natW, natH));
        const w = Math.max(1, Math.round(natW * scale));
        const h = Math.max(1, Math.round(natH * scale));

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        if (!transparent) {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, w, h);
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, w, h);

        const format: 'PNG' | 'JPEG' = transparent ? 'PNG' : 'JPEG';
        const dataUrl = transparent
          ? canvas.toDataURL('image/png')
          : canvas.toDataURL('image/jpeg', quality);
        resolve({ dataUrl, format, width: w, height: h });
      } catch {
        resolve(null);
      }
    };

    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };

    img.src = url;
  });

  imageCache.set(cacheKey, result);
  return result;
}

/**
 * Formats plain or Unicode math expressions with rich mathematical typography
 * (superscripts, subscripts, Greek letters, operators) for Canvas rendering.
 */
function prettifyMathExpression(expr: string): string {
  return (expr || '')
    .replace(/\bDelta\b/g, 'Δ')
    .replace(/\balpha\b/g, 'α')
    .replace(/\bbeta\b/g, 'β')
    .replace(/\btheta\b/g, 'θ')
    .replace(/\bsigma\b/g, 'σ')
    .replace(/\bepsilon\b/g, 'ε')
    .replace(/\brho\b/g, 'ρ')
    .replace(/\bchi\b/g, 'χ')
    .replace(/\blambda\b/g, 'λ')
    .replace(/\bmu\b/g, 'μ')
    .replace(/\bpi\b/g, 'π')
    .replace(/\bSum\b/g, '∑')
    .replace(/\bsqrt\b/g, '√')
    .replace(/<=/g, '≤')
    .replace(/>=/g, '≥')
    .replace(/!=/g, '≠')
    .replace(/->/g, '→')
    .replace(/\^2\b/g, '²')
    .replace(/\^3\b/g, '³')
    .replace(/\^4\b/g, '⁴')
    .replace(/\^5\b/g, '⁵')
    .replace(/\* /g, '· ')
    .replace(/ \*/g, ' ·');
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = (text || '').split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

/**
 * Renders a mathematical formula into a crisp, high-resolution publication-grade
 * PNG image card (1440px wide ≈ 210–300 DPI on A4 width), preserving true Greek
 * letters, subscripts/superscripts, mathematical serif italics, equation numbering,
 * variables, SI units, and technical source.
 */
export function renderFormulaCardPng(
  formula: FormulaItem,
  eqNumber: string
): RenderedPdfImage | null {
  if (typeof document === 'undefined') return null;

  const W = 1440;
  const padX = 44;
  const innerW = W - padX * 2;
  const prettyExpr = prettifyMathExpression(formula.expression);

  const measureCanvas = document.createElement('canvas');
  measureCanvas.width = W;
  measureCanvas.height = 64;
  const mctx = measureCanvas.getContext('2d');
  if (!mctx) return null;

  // Check if expression can render as a clean typographic fraction: LHS = NUM / DEN
  let fracParts: { lhs: string; num: string; den: string } | null = null;
  const eqIdx = prettyExpr.indexOf('=');
  if (eqIdx > 0 && eqIdx < prettyExpr.length - 3) {
    const lhs = prettyExpr.slice(0, eqIdx).trim();
    const rhs = prettyExpr.slice(eqIdx + 1).trim();
    // Only split top-level single slash without outer parentheses complexity
    let depth = 0;
    let slashIdx = -1;
    let slashCount = 0;
    for (let i = 0; i < rhs.length; i++) {
      const ch = rhs[i];
      if (ch === '(' || ch === '[' || ch === '{') depth++;
      else if (ch === ')' || ch === ']' || ch === '}') depth = Math.max(0, depth - 1);
      else if (ch === '/' && depth === 0) {
        slashIdx = i;
        slashCount++;
      }
    }
    if (
      slashCount === 1 &&
      slashIdx > 1 &&
      slashIdx < rhs.length - 1 &&
      !rhs.includes(';') &&
      !rhs.includes('|') &&
      rhs.length <= 68
    ) {
      const stripParens = (s: string) => {
        const t = s.trim();
        if (t.startsWith('(') && t.endsWith(')')) {
          let d = 0;
          for (let i = 0; i < t.length - 1; i++) {
            if (t[i] === '(') d++;
            else if (t[i] === ')') d--;
            if (d === 0) return t;
          }
          return t.slice(1, -1).trim();
        }
        return t;
      };
      fracParts = {
        lhs,
        num: stripParens(rhs.slice(0, slashIdx)),
        den: stripParens(rhs.slice(slashIdx + 1)),
      };
    }
  }

  // Measure equation lines
  let exprFontSize = 40;
  mctx.font = `italic 600 ${exprFontSize}px "Georgia", "Cambria Math", "Times New Roman", serif`;
  let exprLines: string[] = [];
  if (!fracParts) {
    if (mctx.measureText(prettyExpr).width > innerW - 180) {
      exprFontSize = 33;
      mctx.font = `italic 600 ${exprFontSize}px "Georgia", "Cambria Math", "Times New Roman", serif`;
    }
    if (mctx.measureText(prettyExpr).width > innerW - 160) {
      exprFontSize = 28;
      mctx.font = `italic 600 ${exprFontSize}px "Georgia", "Cambria Math", "Times New Roman", serif`;
    }
    exprLines = wrapCanvasText(mctx, prettyExpr, innerW - 170);
  }

  // Measure metadata footer lines
  mctx.font = '400 22px "DM Sans", "Segoe UI", Arial, sans-serif';
  const varLines = wrapCanvasText(
    mctx,
    `Onde: ${prettifyMathExpression(formula.variables)}`,
    innerW
  );
  const metaRight = `Unidades: ${formula.units}   ·   Fonte: ${formula.source}`;
  const metaLines = wrapCanvasText(mctx, metaRight, innerW);

  const headerH = 54;
  const exprZoneH = fracParts ? 132 : Math.max(94, exprLines.length * (exprFontSize + 14) + 46);
  const footerH = 22 + varLines.length * 29 + metaLines.length * 27 + 20;
  const totalH = headerH + exprZoneH + footerH;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = totalH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Outer card surface
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, totalH);

  // Header strip
  ctx.fillStyle = '#EFF4F9';
  ctx.fillRect(0, 0, W, headerH);
  ctx.fillStyle = '#087EA4';
  ctx.fillRect(0, 0, W, 5);

  ctx.font = '700 21px "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#0A2540';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(formula.label.slice(0, 74), padX, headerH / 2 + 2);

  ctx.font = '600 18px "IBM Plex Mono", Consolas, monospace';
  ctx.fillStyle = '#087EA4';
  ctx.textAlign = 'right';
  ctx.fillText(`${formula.claimType.toUpperCase()}`, W - padX, headerH / 2 + 2);

  // Hairline below header
  ctx.strokeStyle = '#DCE3EC';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, headerH);
  ctx.lineTo(W, headerH);
  ctx.stroke();

  // Equation area
  const eqCenterY = headerH + exprZoneH / 2;
  ctx.fillStyle = '#0A2540';

  if (fracParts) {
    ctx.font = 'italic 600 38px "Georgia", "Cambria Math", "Times New Roman", serif';
    const lhsText = `${fracParts.lhs}  =  `;
    const lhsW = ctx.measureText(lhsText).width;
    ctx.font = 'italic 600 32px "Georgia", "Cambria Math", "Times New Roman", serif';
    const numW = ctx.measureText(fracParts.num).width;
    const denW = ctx.measureText(fracParts.den).width;
    const barW = Math.max(numW, denW) + 36;
    const groupW = lhsW + barW;
    const startX = Math.max(padX, (W - 130 - groupW) / 2);

    ctx.font = 'italic 600 38px "Georgia", "Cambria Math", "Times New Roman", serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(lhsText, startX, eqCenterY);

    const fracCenterX = startX + lhsW + barW / 2;
    ctx.font = 'italic 600 32px "Georgia", "Cambria Math", "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(fracParts.num, fracCenterX, eqCenterY - 8);

    ctx.strokeStyle = '#0A2540';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(startX + lhsW, eqCenterY);
    ctx.lineTo(startX + lhsW + barW, eqCenterY);
    ctx.stroke();

    ctx.textBaseline = 'top';
    ctx.fillText(fracParts.den, fracCenterX, eqCenterY + 10);
  } else {
    ctx.font = `italic 600 ${exprFontSize}px "Georgia", "Cambria Math", "Times New Roman", serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lineH = exprFontSize + 14;
    const firstY = eqCenterY - ((exprLines.length - 1) * lineH) / 2;
    exprLines.forEach((ln, idx) => {
      ctx.fillText(ln, (W - 110) / 2 + 12, firstY + idx * lineH);
    });
  }

  // Right-aligned textbook equation number
  ctx.font = '500 23px "IBM Plex Mono", Consolas, monospace';
  ctx.fillStyle = '#475569';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(`(${eqNumber})`, W - padX, eqCenterY);

  // Footer strip
  const footY = headerH + exprZoneH;
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, footY, W, footerH);
  ctx.strokeStyle = '#DCE3EC';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, footY);
  ctx.lineTo(W, footY);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = '400 22px "DM Sans", "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#334155';
  let cy = footY + 18;
  for (const vl of varLines) {
    ctx.fillText(vl, padX, cy);
    cy += 29;
  }
  ctx.font = '500 20px "IBM Plex Mono", Consolas, monospace';
  ctx.fillStyle = '#087EA4';
  cy += 4;
  for (const ml of metaLines) {
    ctx.fillText(ml, padX, cy);
    cy += 27;
  }

  // Outer crisp border
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, W - 3, totalH - 3);

  return {
    dataUrl: canvas.toDataURL('image/png'),
    format: 'PNG',
    width: W,
    height: totalH,
  };
}

/**
 * Generates high-resolution textbook scientific diagrams (1400×520 PNG)
 * for direct embedding into the printed PDF Textbook and Apostilas.
 */
export function renderScientificDiagramPng(
  kind: 'heat_transfer' | 't_squared' | 'temp_time' | 'aset_rset'
): RenderedPdfImage | null {
  if (typeof document === 'undefined') return null;

  const W = 1400;
  const H = 520;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, W - 3, H - 3);

  // Header band
  ctx.fillStyle = '#0A2540';
  ctx.fillRect(0, 0, W, 56);
  ctx.font = '700 22px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  if (kind === 't_squared') {
    ctx.fillText('DIAGRAMA CIENTÍFICO · Curvas de Crescimento Quadrático de Incêndio (Q̇ = α · t²)', 36, 28);
    const ox = 120;
    const oy = 435;
    const pw = 1180;
    const ph = 330;

    // Grid
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.5;
    for (let i = 0; i <= 6; i++) {
      const x = ox + (pw * i) / 6;
      ctx.beginPath(); ctx.moveTo(x, oy - ph); ctx.lineTo(x, oy); ctx.stroke();
      ctx.fillStyle = '#475569';
      ctx.font = '500 18px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${i * 100} s`, x, oy + 24);
    }
    for (let j = 0; j <= 5; j++) {
      const y = oy - (ph * j) / 5;
      ctx.beginPath(); ctx.moveTo(ox, y); ctx.lineTo(ox + pw, y); ctx.stroke();
      ctx.fillStyle = '#475569';
      ctx.textAlign = 'right';
      ctx.fillText(`${j} MW`, ox - 14, y + 6);
    }

    // 1.055 MW reference line
    const yRef = oy - (1.055 / 5) * ph;
    ctx.strokeStyle = '#94A3B8';
    ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.moveTo(ox, yRef); ctx.lineTo(ox + pw, yRef); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#334155';
    ctx.textAlign = 'right';
    ctx.font = '600 16px "IBM Plex Mono", monospace';
    ctx.fillText('Referência NFPA: 1,055 MW (1000 BTU/s)', ox + pw - 10, yRef - 10);

    // Axes
    ctx.strokeStyle = '#0A2540';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(ox, oy - ph); ctx.lineTo(ox, oy); ctx.lineTo(ox + pw, oy); ctx.stroke();

    const curves = [
      { label: 'Ultrarrápido (α = 0,1876 kW/s² · tg = 75 s)', alpha: 0.18756, color: '#DC2626' },
      { label: 'Rápido (α = 0,0469 kW/s² · tg = 150 s)', alpha: 0.04689, color: '#EA580C' },
      { label: 'Médio (α = 0,0117 kW/s² · tg = 300 s)', alpha: 0.01172, color: '#087EA4' },
      { label: 'Lento (α = 0,0029 kW/s² · tg = 600 s)', alpha: 0.00293, color: '#0A2540' },
    ];
    curves.forEach((c, idx) => {
      ctx.strokeStyle = c.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      let started = false;
      for (let t = 0; t <= 600; t += 5) {
        const qMw = (c.alpha * t * t) / 1000;
        if (qMw > 5.05) break;
        const x = ox + (t / 600) * pw;
        const y = oy - (qMw / 5) * ph;
        if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
      }
      ctx.stroke();
      // Legend box
      const lx = ox + 30;
      const ly = 96 + idx * 30;
      ctx.fillStyle = c.color;
      ctx.fillRect(lx, ly - 6, 26, 6);
      ctx.fillStyle = '#0A2540';
      ctx.font = '500 17px "DM Sans", Arial, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(c.label, lx + 36, ly);
    });
  } else if (kind === 'temp_time') {
    ctx.fillText('DIAGRAMA CIENTÍFICO · Curvas Nominais Temperatura × Tempo (ISO 834-1 e EN 1991-1-2)', 36, 28);
    const ox = 120;
    const oy = 435;
    const pw = 1180;
    const ph = 330;

    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.5;
    for (let i = 0; i <= 6; i++) {
      const x = ox + (pw * i) / 6;
      ctx.beginPath(); ctx.moveTo(x, oy - ph); ctx.lineTo(x, oy); ctx.stroke();
      ctx.fillStyle = '#475569';
      ctx.font = '500 18px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${i * 20} min`, x, oy + 24);
    }
    for (let j = 0; j <= 6; j++) {
      const y = oy - (ph * j) / 6;
      ctx.beginPath(); ctx.moveTo(ox, y); ctx.lineTo(ox + pw, y); ctx.stroke();
      ctx.fillStyle = '#475569';
      ctx.textAlign = 'right';
      ctx.fillText(`${j * 200} °C`, ox - 14, y + 6);
    }

    ctx.strokeStyle = '#0A2540';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(ox, oy - ph); ctx.lineTo(ox, oy); ctx.lineTo(ox + pw, oy); ctx.stroke();

    const drawCurve = (fn: (m: number) => number, color: string, label: string, idx: number) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let m = 0; m <= 120; m += 1) {
        const temp = fn(m);
        const x = ox + (m / 120) * pw;
        const y = oy - (Math.min(1200, temp) / 1200) * ph;
        if (m === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      const lx = ox + 640;
      const ly = oy - 95 + idx * 30;
      ctx.fillStyle = color;
      ctx.fillRect(lx, ly - 5, 26, 6);
      ctx.fillStyle = '#0A2540';
      ctx.font = '600 17px "DM Sans", Arial, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(label, lx + 36, ly);
    };

    drawCurve((m) => 20 + 1080 * (1 - 0.325 * Math.exp(-0.167 * m) - 0.675 * Math.exp(-2.5 * m)), '#EA580C', 'Hidrocarbonetos EN 1991-1-2 (1100 °C)', 0);
    drawCurve((m) => 20 + 345 * Math.log10(8 * m + 1), '#0A2540', 'ISO 834-1 Padrão Celulósica', 1);
    drawCurve((m) => 20 + 660 * (1 - 0.687 * Math.exp(-0.32 * m) - 0.313 * Math.exp(-3.8 * m)), '#087EA4', 'Incêndio Externo EN 1991-1-2 (680 °C)', 2);
  } else if (kind === 'aset_rset') {
    ctx.fillText('DIAGRAMA CIENTÍFICO · Linha do Tempo Comparativa ASET vs RSET (ISO 23932-1 / PD 7974-6)', 36, 28);
    const sx = 90;
    const totalW = 1220;

    // ASET bar
    ctx.fillStyle = '#0A2540';
    ctx.font = '700 20px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('ASET — Tempo Disponível para Escape Seguro (Perda de tenabilidade)', sx, 132);
    ctx.fillStyle = '#E0F2FE';
    ctx.strokeStyle = '#087EA4';
    ctx.lineWidth = 3;
    ctx.fillRect(sx, 152, totalW * 0.88, 66);
    ctx.strokeRect(sx, 152, totalW * 0.88, 66);
    ctx.fillStyle = '#0A2540';
    ctx.font = '600 20px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('Condições tenáveis: Visibilidade ≥ 10 m · Temp ≤ 60 °C · FED < 0,3', sx + (totalW * 0.88) / 2, 186);

    // RSET stacked bar
    ctx.fillStyle = '#0A2540';
    ctx.font = '700 20px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('RSET — Tempo Requerido para Escape Seguro (RSET = t_det + t_alarm + t_pre + t_trav)', sx, 272);

    const segs = [
      { label: 't_det', sub: 'Detecção', pct: 0.11, color: '#0A2540' },
      { label: 't_alarm', sub: 'Alarme', pct: 0.08, color: '#087EA4' },
      { label: 't_pre', sub: 'Pré-movimento', pct: 0.22, color: '#EA580C' },
      { label: 't_trav', sub: 'Deslocamento / Fila', pct: 0.23, color: '#00B4D8' },
    ];
    let cx = sx;
    for (const seg of segs) {
      const sw = totalW * seg.pct;
      ctx.fillStyle = seg.color;
      ctx.fillRect(cx, 292, sw, 68);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 18px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(seg.label, cx + sw / 2, 319);
      ctx.font = '400 14px "DM Sans", Arial, sans-serif';
      ctx.fillText(seg.sub, cx + sw / 2, 342);
      cx += sw;
    }

    // Safety margin bracket
    const asetEnd = sx + totalW * 0.88;
    ctx.fillStyle = '#ECFDF5';
    ctx.strokeStyle = '#059669';
    ctx.lineWidth = 3;
    ctx.fillRect(cx, 292, asetEnd - cx, 68);
    ctx.strokeRect(cx, 292, asetEnd - cx, 68);
    ctx.fillStyle = '#065F46';
    ctx.font = '700 18px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('MARGEM DE SEGURANÇA', (cx + asetEnd) / 2, 319);
    ctx.font = '500 15px "IBM Plex Mono", monospace';
    ctx.fillText('ASET − RSET > 0  (FS = ASET / RSET)', (cx + asetEnd) / 2, 343);

    // Axis line
    ctx.strokeStyle = '#0A2540';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(sx, 412); ctx.lineTo(sx + totalW, 412); ctx.stroke();
    ctx.fillStyle = '#0A2540';
    ctx.font = '600 17px "DM Sans", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Ignição (t = 0)', sx, 444);
    ctx.textAlign = 'center';
    ctx.fillText('Fim da evacuação (RSET)', cx, 444);
    ctx.fillStyle = '#B91C1C';
    ctx.fillText('Início de condições críticas (ASET)', asetEnd, 444);
  } else {
    // heat_transfer
    ctx.fillText('DIAGRAMA CIENTÍFICO · Mecanismos de Transferência de Calor em Incêndio', 36, 28);
    const cards = [
      {
        x: 60,
        title: '1. Condução (Lei de Fourier)',
        eq: 'q" = − k · (dT / dx)',
        detail: 'Transporte térmico através de elementos sólidos (lajes, pilares, paredes corta-fogo).',
        color: '#0A2540',
      },
      {
        x: 500,
        title: '2. Convecção (Lei de Newton)',
        eq: 'q" = h · (T_g − T_s)',
        detail: 'Troca entre gases quentes em escoamento (pluma / ceiling jet) e superfícies sólidas.',
        color: '#087EA4',
      },
      {
        x: 940,
        title: '3. Radiação (Stefan-Boltzmann)',
        eq: 'q" = ε · F · σ · (T_g⁴ − T_s⁴)',
        detail: 'Mecanismo dominante acima de 500 °C e principal gatilho da transição para flashover.',
        color: '#EA580C',
      },
    ];
    for (const c of cards) {
      ctx.fillStyle = '#F8FAFC';
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 2.5;
      ctx.fillRect(c.x, 108, 400, 345);
      ctx.strokeRect(c.x, 108, 400, 345);
      ctx.fillStyle = c.color;
      ctx.fillRect(c.x, 108, 400, 14);

      ctx.fillStyle = '#0A2540';
      ctx.font = '700 22px "Plus Jakarta Sans", Arial, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(c.title, c.x + 26, 158);

      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = c.color;
      ctx.lineWidth = 2;
      ctx.fillRect(c.x + 24, 194, 352, 92);
      ctx.strokeRect(c.x + 24, 194, 352, 92);
      ctx.fillStyle = c.color;
      ctx.font = 'italic 700 27px "Georgia", serif';
      ctx.textAlign = 'center';
      ctx.fillText(c.eq, c.x + 200, 244);

      ctx.fillStyle = '#334155';
      ctx.font = '400 19px "DM Sans", Arial, sans-serif';
      ctx.textAlign = 'left';
      const lines = wrapCanvasText(ctx, c.detail, 348);
      lines.forEach((ln, i) => ctx.fillText(ln, c.x + 26, 330 + i * 28));
    }
  }

  return {
    dataUrl: canvas.toDataURL('image/png'),
    format: 'PNG',
    width: W,
    height: H,
  };
}
