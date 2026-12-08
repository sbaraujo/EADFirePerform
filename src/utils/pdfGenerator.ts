import { jsPDF } from 'jspdf';
import { EPCID_IMAGES, UNIVERSYGMA_LOGO, VISUAL_GALLERY_META } from '../data/assets';
import type {
  BibliographyItem,
  CertificateRecord,
  CourseModule,
  CourseSettings,
  Discipline,
  ExamAttempt,
  FormulaItem,
  GlossaryTerm,
  Lesson,
  Question,
  UserAccount,
} from '../types/epcid';
import {
  loadImageAsPdfData,
  renderFormulaCardPng,
  renderScientificDiagramPng,
  type RenderedPdfImage,
} from './pdfImageRenderer';

const NAVY: [number, number, number] = [10, 37, 64];
const TECH: [number, number, number] = [8, 126, 164];
const CYAN: [number, number, number] = [0, 180, 216];
const FIRE: [number, number, number] = [234, 88, 12];
const SLATE: [number, number, number] = [71, 85, 105];
const LINE: [number, number, number] = [212, 220, 232];
const LIGHT_BG: [number, number, number] = [244, 247, 251];

function safeText(text: string): string {
  return (text || '')
    .replace(/\u2014/g, '-')
    .replace(/\u2013/g, '-')
    .replace(/\u2248/g, '~')
    .replace(/\u2264/g, '<=')
    .replace(/\u2265/g, '>=')
    .replace(/\u00d7/g, 'x')
    .replace(/\u0394/g, 'Delta ')
    .replace(/\u03b1/g, 'alfa')
    .replace(/\u03b2/g, 'beta')
    .replace(/\u03b8/g, 'theta')
    .replace(/\u03c3/g, 'sigma')
    .replace(/\u03b5/g, 'epsilon')
    .replace(/\u03c1/g, 'rho')
    .replace(/\u03c7/g, 'chi')
    .replace(/\u03bb/g, 'lambda')
    .replace(/\u03bc/g, 'mu')
    .replace(/\u2211/g, 'Soma ')
    .replace(/\u2202/g, 'd')
    .replace(/\u2207/g, 'grad ')
    .replace(/\u221a/g, 'raiz')
    .replace(/\u00b7/g, '·')
    .replace(/\u2192/g, '->')
    .replace(/\u2018|\u2019/g, "'")
    .replace(/\u201c|\u201d/g, '"');
}

function yieldFrame(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 0));
}

function addPageHeaderFooter(
  doc: jsPDF,
  title: string,
  settings: CourseSettings,
  startPage = 2
) {
  const pageCount = doc.getNumberOfPages();
  const pw = doc.internal.pageSize.getWidth();
  const ph = doc.internal.pageSize.getHeight();
  for (let i = startPage; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.3);
    doc.line(18, 15, pw - 18, 15);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...NAVY);
    doc.text('UNIVERSYGMA EPCID', 18, 12);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...SLATE);
    doc.text(safeText(title).slice(0, 82), pw - 18, 12, { align: 'right' });

    doc.line(18, ph - 14, pw - 18, ph - 14);
    doc.setFontSize(7);
    doc.text(
      safeText(`${settings.institutionName} | Coord.: ${settings.coordinatorName} | Edição offline v${settings.contentVersion}`),
      18,
      ph - 9.5
    );
    doc.text(`Página ${i} de ${pageCount}`, pw - 18, ph - 9.5, { align: 'right' });
  }
}

function createFlowWriter(doc: jsPDF, marginX = 18, topY = 23, bottomMargin = 20) {
  const pw = doc.internal.pageSize.getWidth();
  const ph = doc.internal.pageSize.getHeight();
  const maxW = pw - marginX * 2;
  let y = topY;

  const ensureSpace = (needed: number) => {
    if (y + needed > ph - bottomMargin) {
      doc.addPage();
      y = topY;
    }
  };

  const heading1 = (text: string) => {
    ensureSpace(16);
    y += 3.5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13.5);
    doc.setTextColor(...NAVY);
    const lines = doc.splitTextToSize(safeText(text), maxW);
    doc.text(lines, marginX, y);
    y += lines.length * 5.8;
    doc.setDrawColor(...TECH);
    doc.setLineWidth(0.75);
    doc.line(marginX, y - 1, marginX + 42, y - 1);
    y += 4;
  };

  const heading2 = (text: string) => {
    ensureSpace(12);
    y += 2.2;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.2);
    doc.setTextColor(...TECH);
    const lines = doc.splitTextToSize(safeText(text), maxW);
    doc.text(lines, marginX, y);
    y += lines.length * 4.6 + 1.5;
  };

  const heading3 = (text: string) => {
    ensureSpace(10);
    y += 1.5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.setTextColor(...NAVY);
    const lines = doc.splitTextToSize(safeText(text), maxW);
    doc.text(lines, marginX, y);
    y += lines.length * 4.2 + 1;
  };

  const paragraph = (
    text: string,
    fontSize = 9.0,
    color: [number, number, number] = [30, 41, 59]
  ) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(safeText(text), maxW);
    for (const line of lines) {
      ensureSpace(4.8);
      doc.text(line, marginX, y);
      y += fontSize * 0.47;
    }
    y += 2.0;
  };

  const bullet = (text: string, fontSize = 8.7) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(fontSize);
    const lines = doc.splitTextToSize(safeText(text), maxW - 6);
    ensureSpace(lines.length * 4.0 + 1.5);
    doc.setTextColor(...TECH);
    doc.text('•', marginX + 1.5, y);
    doc.setTextColor(30, 41, 59);
    doc.text(lines, marginX + 5.5, y);
    y += lines.length * 4.0 + 1.1;
  };

  const box = (
    title: string,
    bodyLines: string[],
    accent: [number, number, number] = LIGHT_BG,
    mono = false
  ) => {
    doc.setFont(mono ? 'courier' : 'helvetica', 'normal');
    doc.setFontSize(8.2);
    const wrapped: string[] = [];
    for (const line of bodyLines) {
      wrapped.push(...doc.splitTextToSize(safeText(line), maxW - 10));
    }
    const lineH = 3.85;
    const h = 9.5 + wrapped.length * lineH + 3;
    if (h > ph - topY - bottomMargin - 4) {
      // Long content split cleanly across paragraphs inside bordered blocks
      heading3(title);
      for (const wl of wrapped) {
        ensureSpace(4.2);
        doc.setFont(mono ? 'courier' : 'helvetica', 'normal');
        doc.setFontSize(7.8);
        doc.setTextColor(30, 41, 59);
        doc.text(wl, marginX + 3, y);
        y += 3.8;
      }
      y += 2.5;
      return;
    }
    ensureSpace(h + 2);
    doc.setFillColor(...accent);
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.3);
    doc.roundedRect(marginX, y - 3, maxW, h, 1.4, 1.4, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.4);
    doc.setTextColor(...NAVY);
    doc.text(safeText(title), marginX + 4.5, y + 2.3);
    doc.setFont(mono ? 'courier' : 'helvetica', 'normal');
    doc.setFontSize(8.0);
    doc.setTextColor(30, 41, 59);
    let cy = y + 7.2;
    for (const wl of wrapped) {
      doc.text(wl, marginX + 4.5, cy);
      cy += lineH;
    }
    y += h + 2.8;
  };

  const figure = (
    img: RenderedPdfImage | null,
    caption: string,
    options?: { maxHeightMm?: number; maxWidthMm?: number; credit?: string }
  ) => {
    if (!img) return;
    const targetMaxW = Math.min(maxW, options?.maxWidthMm ?? maxW);
    const targetMaxH = options?.maxHeightMm ?? 76;
    const ratio = img.width / Math.max(1, img.height);

    let drawW = targetMaxW;
    let drawH = drawW / ratio;
    if (drawH > targetMaxH) {
      drawH = targetMaxH;
      drawW = drawH * ratio;
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    const capLines = doc.splitTextToSize(safeText(caption), maxW - 4);
    const credLines = options?.credit
      ? doc.splitTextToSize(safeText(options.credit), maxW - 4)
      : [];
    const captionH = capLines.length * 3.4 + credLines.length * 3.0 + 4.5;
    const totalNeeded = drawH + captionH + 6;

    ensureSpace(totalNeeded);
    const xPos = marginX + (maxW - drawW) / 2;

    // Subtle crisp frame around figure
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.35);
    doc.rect(xPos - 0.6, y - 0.6, drawW + 1.2, drawH + 1.2, 'FD');

    doc.addImage(img.dataUrl, img.format, xPos, y, drawW, drawH, undefined, 'FAST');
    y += drawH + 3.8;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...NAVY);
    doc.text(capLines, marginX + 2, y);
    y += capLines.length * 3.4;

    if (credLines.length > 0) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(6.9);
      doc.setTextColor(...SLATE);
      doc.text(credLines, marginX + 2, y);
      y += credLines.length * 3.0;
    }
    y += 4;
  };

  const formulaImage = (formula: FormulaItem, eqNumber: string) => {
    const rendered = renderFormulaCardPng(formula, eqNumber);
    if (!rendered) {
      box(`${formula.label} (${eqNumber})`, [
        formula.expression,
        `Variáveis: ${formula.variables}`,
        `Unidades: ${formula.units} | Fonte: ${formula.source}`,
      ]);
      return;
    }
    const drawW = maxW;
    const drawH = (rendered.height / rendered.width) * drawW;
    const cappedH = Math.min(drawH, 58);
    const cappedW = cappedH === drawH ? drawW : (rendered.width / rendered.height) * cappedH;
    ensureSpace(cappedH + 3.5);
    const xPos = marginX + (maxW - cappedW) / 2;
    doc.addImage(rendered.dataUrl, 'PNG', xPos, y, cappedW, cappedH, undefined, 'FAST');
    y += cappedH + 3.5;
  };

  return {
    getY: () => y,
    setY: (nv: number) => {
      y = nv;
    },
    ensureSpace,
    heading1,
    heading2,
    heading3,
    paragraph,
    bullet,
    box,
    figure,
    formulaImage,
    gap: (n = 4) => {
      y += n;
    },
  };
}

/**
 * Generates an individual discipline PDF apostila with official UNIVERSYGMA logo,
 * high-resolution embedded figures, and publication-grade formula PNG images.
 */
export async function exportApostilaPdf(
  discipline: Discipline,
  modules: CourseModule[],
  lessons: Lesson[],
  bibliography: BibliographyItem[],
  settings: CourseSettings,
  onProgress?: (pct: number, label: string) => void
): Promise<void> {
  onProgress?.(10, 'Carregando logotipo e imagens da disciplina...');
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pw = doc.internal.pageSize.getWidth();
  const ph = doc.internal.pageSize.getHeight();

  const [logoImg, coverImg] = await Promise.all([
    loadImageAsPdfData(UNIVERSYGMA_LOGO, { maxDim: 512, transparent: true }),
    loadImageAsPdfData(discipline.imageUrl, { maxDim: 1200 }),
  ]);

  // Cover page
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pw, ph, 'F');
  doc.setFillColor(...CYAN);
  doc.rect(0, 0, pw, 4.5, 'F');
  doc.setFillColor(...FIRE);
  doc.rect(18, 48, 28, 2, 'F');

  if (logoImg) {
    const lh = 22;
    const lw = (logoImg.width / Math.max(1, logoImg.height)) * lh;
    doc.addImage(logoImg.dataUrl, logoImg.format, 18, 17, lw, lh, undefined, 'FAST');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('UNIVERSYGMA', 18 + lw + 5, 26);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(180, 212, 232);
    doc.text('SCIE ENGINEERING ACADEMY  |  SYGMA SMS', 18 + lw + 5, 32);
  } else {
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('UNIVERSYGMA  |  SCIE ENGINEERING ACADEMY', 18, 30);
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(180, 212, 232);
  doc.text('APOSTILA TÉCNICA DE DISCIPLINA  -  PÓS-GRADUAÇÃO EPCID (360h)', 18, 58);

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(21);
  const titleLines = doc.splitTextToSize(safeText(`${discipline.code} — ${discipline.title}`), pw - 36);
  doc.text(titleLines, 18, 76);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(210, 226, 240);
  const sumLines = doc.splitTextToSize(safeText(discipline.summary), pw - 36);
  const afterTitleY = 76 + titleLines.length * 9.5 + 6;
  doc.text(sumLines, 18, afterTitleY);

  if (coverImg) {
    const imgTop = Math.max(132, afterTitleY + sumLines.length * 5.2 + 8);
    const maxW = pw - 36;
    const maxH = ph - imgTop - 68;
    if (maxH > 35) {
      const r = coverImg.width / Math.max(1, coverImg.height);
      let dw = maxW;
      let dh = dw / r;
      if (dh > maxH) {
        dh = maxH;
        dw = dh * r;
      }
      const ix = 18 + (maxW - dw) / 2;
      doc.setDrawColor(...CYAN);
      doc.setLineWidth(0.5);
      doc.rect(ix - 0.8, imgTop - 0.8, dw + 1.6, dh + 1.6);
      doc.addImage(coverImg.dataUrl, coverImg.format, ix, imgTop, dw, dh, undefined, 'FAST');
    }
  }

  doc.setDrawColor(...TECH);
  doc.setLineWidth(0.5);
  doc.line(18, ph - 58, pw - 18, ph - 58);
  doc.setFontSize(9);
  doc.setTextColor(255, 255, 255);
  doc.text(`Carga horária: ${discipline.hours} horas`, 18, ph - 49);
  doc.text(safeText(`Docente de referência: ${discipline.professor}`), 18, ph - 42);
  doc.text(safeText(`Coordenação acadêmica: ${settings.coordinatorName}`), 18, ph - 35);
  doc.text(safeText(`${settings.partnerName}`), 18, ph - 28);
  doc.setFontSize(7.8);
  doc.setTextColor(148, 179, 204);
  doc.text(
    `Versão ${settings.contentVersion}  |  Fórmulas em imagem PNG de alta definição  |  Gerado offline em ${new Date().toLocaleDateString('pt-BR')}`,
    18,
    ph - 16
  );

  // Page 2: Ficha técnica & Sumário
  doc.addPage();
  const w = createFlowWriter(doc);
  w.heading1('Ficha Técnica e Identificação Acadêmica');
  w.box('Dados Institucionais', [
    `Curso: ${settings.courseTitle}`,
    `Subtítulo: ${settings.courseSubtitle}`,
    `Instituição: ${settings.institutionName} / ${settings.partnerName}`,
    `Coordenação Acadêmica: ${settings.coordinatorName}`,
    `Disciplina: ${discipline.code} - ${discipline.title} (${discipline.hours}h)`,
    `Referência pedagógica: ${settings.ppcReferenceFilename}`,
    'Fórmulas e figuras: renderizadas como imagens de alta resolução para impressão A4.',
  ]);

  const sortedMods = [...modules].sort((a, b) => a.order - b.order);
  w.heading1('Sumário');
  w.bullet('1. Ementa, Objetivos e Competências');
  sortedMods.forEach((mod, idx) => {
    w.bullet(`${idx + 2}. ${mod.code} - ${mod.title} (${mod.hours}h)`);
  });
  w.bullet(`${sortedMods.length + 2}. Estudo de Caso Integrador: ${discipline.caseStudyTitle}`);
  w.bullet(`${sortedMods.length + 3}. Referências Bibliográficas`);

  w.heading1('1. Ementa, Objetivos e Competências');
  if (coverImg) {
    w.figure(coverImg, discipline.imageCaption, {
      maxHeightMm: 62,
      credit: 'Acervo Visual Técnico UNIVERSYGMA EPCID',
    });
  }
  w.heading2('Ementa');
  w.paragraph(discipline.ementa);
  w.heading2('Objetivo Geral');
  w.paragraph(discipline.generalObjective);
  w.heading2('Objetivos Específicos');
  discipline.specificObjectives.forEach((o) => w.bullet(o));
  w.heading2('Competências a Desenvolver');
  discipline.competencies.forEach((c) => w.bullet(c));

  // Modules & Lessons with formula images
  let eqCounter = 1;
  for (let mIdx = 0; mIdx < sortedMods.length; mIdx++) {
    const mod = sortedMods[mIdx];
    onProgress?.(
      25 + Math.round((mIdx / Math.max(1, sortedMods.length)) * 60),
      `Renderizando ${mod.code} (fórmulas em imagem)...`
    );
    await yieldFrame();

    doc.addPage();
    w.setY(23);
    w.heading1(`${mIdx + 2}. ${mod.code} — ${mod.title} (${mod.hours}h)`);
    w.paragraph(mod.description);

    const modLessons = lessons
      .filter((l) => l.moduleId === mod.id)
      .sort((a, b) => a.order - b.order);

    for (let lIdx = 0; lIdx < modLessons.length; lIdx++) {
      const les = modLessons[lIdx];
      w.heading2(`${mIdx + 2}.${lIdx + 1} ${les.title} [${les.durationMinutes} min · ${les.claimType}]`);
      w.paragraph(les.introduction);

      for (const sec of les.sections) {
        w.heading3(sec.heading + (sec.claimType ? ` (${sec.claimType})` : ''));
        w.paragraph(sec.body);
        if (sec.highlight) {
          w.box('Síntese Técnica', [sec.highlight]);
        }
      }

      if (les.diagramKey && ['heat_transfer', 't_squared', 'temp_time', 'aset_rset'].includes(les.diagramKey)) {
        const diag = renderScientificDiagramPng(
          les.diagramKey as 'heat_transfer' | 't_squared' | 'temp_time' | 'aset_rset'
        );
        w.figure(diag, `Diagrama técnico da unidade — ${les.title}`, { maxHeightMm: 62 });
      }

      if (les.formulas.length > 0) {
        w.heading3('Equações Governantes (Formato Imagem de Alta Definição)');
        for (const f of les.formulas) {
          w.formulaImage(f, `Eq. ${discipline.order}.${eqCounter++}`);
        }
      }

      if (les.solvedExamples.length > 0) {
        w.heading3('Exemplos Resolvidos');
        les.solvedExamples.forEach((ex) => {
          w.box(`${ex.title} (${ex.claimType})`, [
            `Enunciado: ${ex.statement}`,
            ...ex.steps.map((s, si) => `Passo ${si + 1}: ${s}`),
            `Resultado: ${ex.result}`,
            `Observação: ${ex.note}`,
          ]);
        });
      }

      if (les.proposedExercises.length > 0) {
        w.heading3('Exercícios Propostos');
        les.proposedExercises.forEach((pe, pi) => {
          w.bullet(`(${pi + 1}) ${pe.prompt} — Dica: ${pe.hint} | Gabarito: ${pe.expectedAnswer}`);
        });
      }
    }
  }

  // Additional related figures from gallery
  const extraFigs = VISUAL_GALLERY_META.filter(
    (v) => v.disciplineId === discipline.id && v.url !== discipline.imageUrl
  );
  if (extraFigs.length > 0) {
    for (const ef of extraFigs) {
      const loaded = await loadImageAsPdfData(ef.url, { maxDim: 1100 });
      w.figure(loaded, `${ef.figureCode} — ${ef.title}. ${ef.caption}`, {
        maxHeightMm: 68,
        credit: ef.credit,
      });
    }
  }

  // Case study
  onProgress?.(90, 'Finalizando estudo de caso e referências...');
  doc.addPage();
  w.setY(23);
  w.heading1(`${sortedMods.length + 2}. Estudo de Caso Integrador`);
  w.heading2(discipline.caseStudyTitle);
  w.paragraph(discipline.caseStudySummary);
  discipline.caseStudyAnalysis.forEach((item) => w.bullet(item));

  if (discipline.fdsExampleCode) {
    w.heading2(`Arquivo de Exemplo — ${discipline.fdsExampleTitle || 'Simulação FDS'}`);
    w.box('Entrada FDS (Exemplo Didático)', discipline.fdsExampleCode.split('\n').slice(0, 32), LIGHT_BG, true);
  }

  // Bibliography
  w.heading1(`${sortedMods.length + 3}. Referências Bibliográficas`);
  const refs = bibliography.filter((b) => b.disciplineId === discipline.id || b.disciplineId === 'geral');
  refs.forEach((r) => {
    const tag = r.status === 'verificada' ? 'Verificada' : 'Pendente de conferência com PPC';
    w.bullet(`${r.authors}. ${r.title}. ${r.editionOrCode}. ${r.publisherOrBody}, ${r.year}. [${r.type.toUpperCase()} · ${tag}]`);
  });

  addPageHeaderFooter(doc, `Apostila ${discipline.code} - ${discipline.title}`, settings);
  onProgress?.(100, 'Download iniciado!');
  doc.save(`UNIVERSYGMA_EPCID_Apostila_${discipline.code}.pdf`);
}

/**
 * Generates the COMPLETE, print-ready Course Textbook PDF covering ALL 9 disciplines
 * (360 hours), ALL lessons and sections, ALL 12 technical figures (including the 6 attached
 * images), 4 high-DPI scientific diagrams, ALL mathematical formulas rendered as crisp PNG
 * images, solved examples, exercises, case studies, FDS code, glossary, and bibliography.
 */
export async function exportTextbookPdf(
  disciplines: Discipline[],
  modules: CourseModule[],
  lessons: Lesson[],
  bibliography: BibliographyItem[],
  settings: CourseSettings,
  options?: {
    glossary?: GlossaryTerm[];
    onProgress?: (pct: number, label: string) => void;
  }
): Promise<void> {
  const onProgress = options?.onProgress;
  const glossary = options?.glossary ?? [];
  const sortedDiscs = [...disciplines].sort((a, b) => a.order - b.order);

  onProgress?.(4, 'Carregando logotipo UNIVERSYGMA e 12 figuras técnicas...');
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pw = doc.internal.pageSize.getWidth();
  const ph = doc.internal.pageSize.getHeight();

  // Preload logo + all 12 gallery figures in parallel
  const [logoImg, heroImg, ...galleryLoaded] = await Promise.all([
    loadImageAsPdfData(UNIVERSYGMA_LOGO, { maxDim: 512, transparent: true }),
    loadImageAsPdfData(EPCID_IMAGES.heroCfd, { maxDim: 1200 }),
    ...VISUAL_GALLERY_META.map((v) => loadImageAsPdfData(v.url, { maxDim: 1080, quality: 0.82 })),
  ]);
  const urlToImage = new Map<string, RenderedPdfImage | null>();
  VISUAL_GALLERY_META.forEach((v, i) => urlToImage.set(v.url, galleryLoaded[i] ?? null));

  // === PAGE 1: COVER ===
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pw, ph, 'F');
  doc.setFillColor(...CYAN);
  doc.rect(0, 0, pw, 5.5, 'F');
  doc.setFillColor(...FIRE);
  doc.rect(18, 52, 34, 2.4, 'F');

  if (logoImg) {
    const lh = 26;
    const lw = (logoImg.width / Math.max(1, logoImg.height)) * lh;
    doc.addImage(logoImg.dataUrl, logoImg.format, 18, 17, lw, lh, undefined, 'FAST');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text('UNIVERSYGMA', 18 + lw + 6, 27);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(180, 212, 232);
    doc.text('SCIE ENGINEERING ACADEMY  |  SYGMA SMS', 18 + lw + 6, 34);
  } else {
    doc.setTextColor(180, 212, 232);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('LIVRO-TEXTO PRINCIPAL  |  UNIVERSYGMA SCIE ENGINEERING ACADEMY', 18, 34);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.setTextColor(180, 212, 232);
  doc.text('PUBLICAÇÃO OFICIAL COMPLETA  ·  LIVRO-TEXTO PARA IMPRESSÃO A4', 18, 63);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(22);
  const titleLines = doc.splitTextToSize(
    'ENGENHARIA DE PROTEÇÃO CONTRA INCÊNDIO POR DESEMPENHO',
    pw - 36
  );
  doc.text(titleLines, 18, 79);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12.2);
  doc.setTextColor(0, 180, 216);
  doc.text('FUNDAMENTOS, METODOLOGIAS, EQUAÇÕES E APLICAÇÕES', 18, 106);

  doc.setFontSize(9.5);
  doc.setTextColor(215, 228, 240);
  const sub = doc.splitTextToSize(
    'Obra integral da Pós-Graduação EPCID (360 horas · 9 capítulos · 12 figuras científicas · 4 diagramas vetoriais · todas as fórmulas governantes renderizadas em imagem de alta resolução, exemplos resolvidos, exercícios, estudos de caso, código FDS, glossário e bibliografia).',
    pw - 36
  );
  doc.text(sub, 18, 118);

  if (heroImg) {
    const bw = pw - 36;
    const bh = 86;
    doc.setDrawColor(...CYAN);
    doc.setLineWidth(0.6);
    doc.rect(17.2, 141.2, bw + 1.6, bh + 1.6);
    doc.addImage(heroImg.dataUrl, heroImg.format, 18, 142, bw, bh, undefined, 'FAST');
    doc.setFontSize(7.2);
    doc.setTextColor(168, 198, 222);
    doc.text('Capa · FIG-EPCID-01 — Simulação CFD de pluma térmica e controle de fumaça em átrio multipavimento.', 18, 232);
  }

  doc.setDrawColor(...TECH);
  doc.setLineWidth(0.5);
  doc.line(18, ph - 52, pw - 18, ph - 52);
  doc.setFontSize(9.2);
  doc.setTextColor(255, 255, 255);
  doc.text('Autor institucional: UNIVERSYGMA — SCIE Engineering Academy', 18, ph - 43);
  doc.text(safeText(`Coordenação acadêmica: ${settings.coordinatorName}`), 18, ph - 36);
  doc.text('Sistemas & IA: SYGMA SMS — Artificial Intelligence Systems', 18, ph - 29);
  doc.setFontSize(7.8);
  doc.setTextColor(148, 179, 204);
  doc.text(
    `Edição integral v${settings.contentVersion} · Gerada offline em ${new Date().toLocaleDateString('pt-BR')} · Formato A4`,
    18,
    ph - 16
  );

  // === PAGE 2: FOLHA DE ROSTO, FICHA CATALOGRÁFICA E PREFÁCIO ===
  doc.addPage();
  const w = createFlowWriter(doc);
  w.heading1('Ficha Catalográfica e Expediente Editorial');
  w.box('UNIVERSYGMA EPCID — Livro-Texto Completo', [
    'Título: Engenharia de Proteção Contra Incêndio por Desempenho – Fundamentos, Metodologias e Aplicações',
    'Autor institucional: UNIVERSYGMA — SCIE Engineering Academy',
    `Parceiro tecnológico: ${settings.partnerName}`,
    `Coordenação acadêmica: ${settings.coordinatorName}`,
    `Carga horária integral: ${settings.totalHours} horas (${sortedDiscs.length} capítulos · ${modules.length} módulos · ${lessons.length} aulas)`,
    `Acervo gráfico: ${VISUAL_GALLERY_META.length} figuras técnicas + 4 diagramas científicos + equações em imagem PNG`,
    `Referência pedagógica: ${settings.ppcReferenceFilename}`,
    `Edição: ${settings.contentVersion} · ${new Date().getFullYear()}`,
    'Nota de direitos: Obra didática gerada localmente para estudo e impressão. Não reproduz textos integrais de normas protegidas por direitos autorais.',
  ]);

  w.heading1('Apresentação da Obra e Nota Metodológica');
  w.paragraph(
    'Este livro-texto reúne, em volume único pronto para leitura digital e impressão A4, o conteúdo integral das nove disciplinas da Pós-Graduação UNIVERSYGMA EPCID (Performance-Based Fire Safety Engineering). Cada equação governante foi renderizada como imagem tipográfica de alta definição com simbologia matemática fiel (letras gregas, frações, expoentes, unidades no Sistema Internacional e fonte bibliográfica), acompanhada de figuras experimentais e simulações CFD/evacuação.'
  );
  w.paragraph(
    'Para preservar o rigor científico e jurídico, as afirmações técnicas ao longo dos capítulos são classificadas explicitamente em: Exigência normativa, Recomendação técnica, Hipótese de cálculo, Exemplo didático, Resultado de simulação ou Resultado experimental. As ferramentas simplificadas e exemplos numéricos não substituem normas oficiais vigentes, softwares validados (FDS, FireFOAM, SAFIR, Pathfinder) nem projeto assinado por profissional legalmente habilitado.'
  );
  w.box('Aviso Legal Institucional', [settings.accreditationDisclaimer], [255, 247, 237]);

  // === PAGE 3: SUMÁRIO GERAL & LISTA DE FIGURAS ===
  doc.addPage();
  w.setY(23);
  w.heading1('Sumário Geral (360 Horas)');
  sortedDiscs.forEach((d) => {
    const dMods = modules.filter((m) => m.disciplineId === d.id).sort((a, b) => a.order - b.order);
    w.bullet(`Capítulo ${d.order} (${d.code}) — ${d.title} [${d.hours} h · ${dMods.length} módulos]`, 8.8);
    dMods.forEach((m) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.7);
      doc.setTextColor(...SLATE);
      w.ensureSpace(4);
      doc.text(safeText(`   ${m.code}: ${m.title} (${m.hours}h)`), 24, w.getY());
      w.setY(w.getY() + 3.4);
    });
  });
  w.bullet('Apêndice A — Lista Visual Consolidada de Figuras Técnicas');
  w.bullet(`Apêndice B — Glossário Técnico Bilíngue PT/EN (${glossary.length} verbetes)`);
  w.bullet(`Apêndice C — Referências Bibliográficas Consolidadas (${bibliography.length} fontes)`);

  w.gap(4);
  w.heading2('Lista de Figuras e Diagramas Científicos');
  VISUAL_GALLERY_META.forEach((v) => {
    const dCode = sortedDiscs.find((d) => d.id === v.disciplineId)?.code ?? 'GERAL';
    w.bullet(`${v.figureCode} (${dCode}) — ${v.title}`, 7.8);
  });
  w.bullet('DIAG-01 (EPCID-01) — Mecanismos de Transferência de Calor (Fourier, Newton e Stefan-Boltzmann)', 7.8);
  w.bullet('DIAG-02 (EPCID-02) — Curvas de Crescimento Quadrático de Incêndio (t²)', 7.8);
  w.bullet('DIAG-03 (EPCID-07) — Curvas Nominais Temperatura × Tempo (ISO 834-1 e EN 1991-1-2)', 7.8);
  w.bullet('DIAG-04 (EPCID-08) — Linha do Tempo Comparativa ASET vs RSET', 7.8);

  const chapterDiagrams: Record<string, { kind: 'heat_transfer' | 't_squared' | 'temp_time' | 'aset_rset'; caption: string }> = {
    'disc-01': {
      kind: 'heat_transfer',
      caption: 'DIAG-01 — Síntese visual dos três mecanismos de transferência de calor em incêndios (condução, convecção e radiação).',
    },
    'disc-02': {
      kind: 't_squared',
      caption: 'DIAG-02 — Curvas características t² de desenvolvimento de incêndio (Lento, Médio, Rápido e Ultrarrápido) com referência 1,055 MW.',
    },
    'disc-07': {
      kind: 'temp_time',
      caption: 'DIAG-03 — Curvas nominais temperatura-tempo: ISO 834-1 (celulósica), Hidrocarbonetos e Externa (EN 1991-1-2).',
    },
    'disc-08': {
      kind: 'aset_rset',
      caption: 'DIAG-04 — Comparação temporal ASET vs RSET destacando os componentes de fuga e a margem de segurança.',
    },
  };

  const renderedUrls = new Set<string>();

  // === ALL 9 COMPLETE CHAPTERS ===
  for (let cIdx = 0; cIdx < sortedDiscs.length; cIdx++) {
    const d = sortedDiscs[cIdx];
    const pct = 15 + Math.round((cIdx / Math.max(1, sortedDiscs.length)) * 75);
    onProgress?.(pct, `Compondo Capítulo ${d.order}/9 (${d.code}) — figuras e fórmulas em imagem...`);
    await yieldFrame();

    doc.addPage();
    // Chapter opener dark strip
    doc.setFillColor(...NAVY);
    doc.rect(18, 21, pw - 36, 26, 'F');
    doc.setFillColor(...FIRE);
    doc.rect(18, 47, 45, 1.5, 'F');
    doc.setFillColor(...CYAN);
    doc.rect(63, 47, pw - 81, 1.5, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(0, 180, 216);
    doc.text(
      safeText(`CAPÍTULO ${String(d.order).padStart(2, '0')}  ·  ${d.code}  ·  ${d.hours} HORAS`),
      24,
      29.5
    );
    doc.setFontSize(14);
    doc.setTextColor(255, 255, 255);
    const chLines = doc.splitTextToSize(safeText(d.title), pw - 48);
    doc.text(chLines.slice(0, 2), 24, 37.5);

    w.setY(55);
    w.paragraph(`Docente de referência: ${d.professor}`, 8.2, SLATE);

    // Chapter hero figure
    const chImg = urlToImage.get(d.imageUrl) ?? (await loadImageAsPdfData(d.imageUrl, { maxDim: 1080 }));
    if (chImg) {
      renderedUrls.add(d.imageUrl);
      const meta = VISUAL_GALLERY_META.find((v) => v.url === d.imageUrl);
      w.figure(chImg, d.imageCaption || (meta ? `${meta.figureCode} — ${meta.title}` : d.title), {
        maxHeightMm: 70,
        credit: meta?.credit || 'Acervo Visual Técnico UNIVERSYGMA EPCID',
      });
    }

    w.heading2('Ementa');
    w.paragraph(d.ementa);
    w.heading2('Objetivo Geral');
    w.paragraph(d.generalObjective);
    if (d.specificObjectives.length > 0) {
      w.heading3('Objetivos Específicos');
      d.specificObjectives.forEach((o) => w.bullet(o, 8.3));
    }
    if (d.competencies.length > 0) {
      w.heading3('Competências Técnicas');
      d.competencies.forEach((c) => w.bullet(c, 8.3));
    }

    // Chapter scientific diagram (if mapped)
    const chDiag = chapterDiagrams[d.id];
    if (chDiag) {
      const diagPng = renderScientificDiagramPng(chDiag.kind);
      w.figure(diagPng, chDiag.caption, {
        maxHeightMm: 62,
        credit: 'Diagrama vetorial gerado offline · UNIVERSYGMA EPCID',
      });
    }

    // Modules & FULL Lessons
    const dMods = modules.filter((m) => m.disciplineId === d.id).sort((a, b) => a.order - b.order);
    let eqCounter = 1;
    for (const mod of dMods) {
      w.heading1(`${mod.code} — ${mod.title} (${mod.hours} h)`);
      w.paragraph(mod.description, 8.6, SLATE);

      const mLessons = lessons
        .filter((l) => l.moduleId === mod.id)
        .sort((a, b) => a.order - b.order);

      for (const l of mLessons) {
        await yieldFrame();
        w.heading2(`${l.title}  [${l.durationMinutes} min · ${l.claimType}]`);
        w.paragraph(l.introduction);

        for (const sec of l.sections) {
          w.heading3(sec.heading + (sec.claimType ? ` — ${sec.claimType}` : ''));
          w.paragraph(sec.body);
          if (sec.highlight) {
            w.box('Síntese Técnica', [sec.highlight]);
          }
        }

        // ALL formulas rendered as crisp PNG images!
        if (l.formulas.length > 0) {
          w.heading3('Equações Governantes');
          for (const f of l.formulas) {
            w.formulaImage(f, `Eq. ${d.order}.${eqCounter++}`);
          }
        }

        // ALL solved examples
        if (l.solvedExamples.length > 0) {
          w.heading3('Exemplos Resolvidos');
          l.solvedExamples.forEach((ex) => {
            w.box(`${ex.title} [${ex.claimType}]`, [
              `Enunciado: ${ex.statement}`,
              ...ex.steps.map((s, si) => `Passo ${si + 1}: ${s}`),
              `Resultado: ${ex.result}`,
              `Nota técnica: ${ex.note}`,
            ]);
          });
        }

        // ALL proposed exercises
        if (l.proposedExercises.length > 0) {
          w.heading3('Exercícios Propostos');
          l.proposedExercises.forEach((pe, pi) => {
            w.bullet(`(${pi + 1}) ${pe.prompt} — Dica: ${pe.hint} | Gabarito: ${pe.expectedAnswer}`, 8.1);
          });
        }
      }
    }

    // Secondary gallery figures assigned to this discipline
    const extraChapterFigs = VISUAL_GALLERY_META.filter(
      (v) => v.disciplineId === d.id && v.url !== d.imageUrl
    );
    for (const ef of extraChapterFigs) {
      const loaded = urlToImage.get(ef.url) ?? null;
      if (loaded) {
        renderedUrls.add(ef.url);
        w.figure(loaded, `${ef.figureCode} — ${ef.title}. ${ef.caption}`, {
          maxHeightMm: 68,
          credit: ef.credit,
        });
      }
    }

    // Case study
    w.heading2(`Estudo de Caso Integrador — ${d.caseStudyTitle}`);
    w.paragraph(d.caseStudySummary);
    d.caseStudyAnalysis.forEach((a) => w.bullet(a, 8.4));

    if (d.fdsExampleCode) {
      w.heading3(`Script Didático — ${d.fdsExampleTitle || 'Simulação FDS'}`);
      w.box('Entrada FDS (Open-Source NIST)', d.fdsExampleCode.split('\n'), LIGHT_BG, true);
    }
  }

  // === APÊNDICE A: ANY REMAINING FIGURES ===
  onProgress?.(92, 'Montando apêndices (figuras, glossário e bibliografia)...');
  const unrendered = VISUAL_GALLERY_META.filter((v) => !renderedUrls.has(v.url));
  if (unrendered.length > 0) {
    doc.addPage();
    w.setY(23);
    w.heading1('Apêndice A — Figuras Técnicas Complementares');
    for (const v of unrendered) {
      const loaded = urlToImage.get(v.url) ?? null;
      w.figure(loaded, `${v.figureCode} — ${v.title}. ${v.caption}`, {
        maxHeightMm: 74,
        credit: v.credit,
      });
    }
  }

  // === APÊNDICE B: GLOSSÁRIO ===
  if (glossary.length > 0) {
    doc.addPage();
    w.setY(23);
    w.heading1('Apêndice B — Glossário Técnico Bilíngue (PT / EN)');
    const sortedGlos = [...glossary].sort((a, b) => a.termPt.localeCompare(b.termPt, 'pt-BR'));
    sortedGlos.forEach((g) => {
      const sym = g.symbol ? ` [${g.symbol}${g.units ? `, ${g.units}` : ''}]` : '';
      w.bullet(`${g.termPt} (${g.termEn})${sym}: ${g.definition} (${g.source})`, 8.0);
    });
  }

  // === APÊNDICE C: BIBLIOGRAFIA CONSOLIDADA ===
  doc.addPage();
  w.setY(23);
  w.heading1('Apêndice C — Referências Bibliográficas Consolidadas');
  bibliography.forEach((b) => {
    const tag = b.status === 'verificada' ? 'Verificada' : 'Pendente de conferência PPC';
    w.bullet(
      `${b.authors}. ${b.title}. ${b.editionOrCode}. ${b.publisherOrBody}, ${b.year}. [${b.type.toUpperCase()} · ${tag}]`,
      8.1
    );
  });

  onProgress?.(98, 'Paginando e preparando download do PDF...');
  await yieldFrame();
  addPageHeaderFooter(
    doc,
    'Livro-Texto Completo EPCID — Engenharia de Proteção Contra Incêndio por Desempenho',
    settings
  );
  doc.save(`UNIVERSYGMA_EPCID_Livro_Texto_Completo_v${settings.contentVersion}.pdf`);
  onProgress?.(100, 'Livro-Texto completo exportado!');
}

/**
 * Generates the complete, print-ready User Manual PDF (Manual do Usuário e Guia Operacional)
 * featuring the official UNIVERSYGMA logo, offline PWA guide, Netlify/Electron notes,
 * step-by-step usage for all 15 environments, and FAQ.
 */
export async function exportUserManualPdf(
  settings: CourseSettings,
  onProgress?: (pct: number, label: string) => void
): Promise<void> {
  onProgress?.(15, 'Carregando logotipo UNIVERSYGMA...');
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pw = doc.internal.pageSize.getWidth();
  const ph = doc.internal.pageSize.getHeight();

  const [logoImg, evacImg] = await Promise.all([
    loadImageAsPdfData(UNIVERSYGMA_LOGO, { maxDim: 512, transparent: true }),
    loadImageAsPdfData(EPCID_IMAGES.evacFire3d, { maxDim: 1000 }),
  ]);

  // Cover
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pw, ph, 'F');
  doc.setFillColor(...CYAN);
  doc.rect(0, 0, pw, 5, 'F');
  doc.setFillColor(...FIRE);
  doc.rect(18, 56, 30, 2.2, 'F');

  if (logoImg) {
    const lh = 28;
    const lw = (logoImg.width / Math.max(1, logoImg.height)) * lh;
    doc.addImage(logoImg.dataUrl, logoImg.format, 18, 18, lw, lh, undefined, 'FAST');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text('UNIVERSYGMA', 18 + lw + 6, 29);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(180, 212, 232);
    doc.text('SCIE ENGINEERING ACADEMY  |  SYGMA SMS', 18 + lw + 6, 36);
  }

  doc.setFontSize(9);
  doc.setTextColor(180, 212, 232);
  doc.text('GUIA OFICIAL DE OPERAÇÃO  ·  ALUNOS, TUTORES E ADMINISTRADORES', 18, 67);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(26);
  doc.setTextColor(255, 255, 255);
  doc.text('MANUAL DO USUÁRIO', 18, 86);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.setTextColor(0, 180, 216);
  const subLines = doc.splitTextToSize(safeText(settings.courseTitle), pw - 36);
  doc.text(subLines, 18, 99);

  doc.setFontSize(9.6);
  doc.setTextColor(215, 228, 240);
  const intro = doc.splitTextToSize(
    'Instruções completas para instalação PWA offline-first, acesso de alunos sem internet, navegação nos 15 ambientes acadêmicos, uso dos 18 simuladores de engenharia, realização de avaliações, tutoria offline via JSON, emissão de certificados, backup/restauração integral em ZIP e publicação em Netlify ou Windows (.EXE).',
    pw - 36
  );
  doc.text(intro, 18, 118);

  if (evacImg) {
    const bw = pw - 36;
    const bh = 74;
    doc.setDrawColor(...CYAN);
    doc.setLineWidth(0.5);
    doc.rect(17.3, 148.3, bw + 1.4, bh + 1.4);
    doc.addImage(evacImg.dataUrl, evacImg.format, 18, 149, bw, bh, undefined, 'FAST');
  }

  doc.setDrawColor(...TECH);
  doc.line(18, ph - 48, pw - 18, ph - 48);
  doc.setFontSize(9);
  doc.setTextColor(255, 255, 255);
  doc.text(safeText(settings.institutionName), 18, ph - 39);
  doc.text(safeText(`Coordenação acadêmica: ${settings.coordinatorName}`), 18, ph - 32);
  doc.text(safeText(`Versão do sistema: v${settings.contentVersion} · Schema IndexedDB v${settings.schemaVersion}`), 18, ph - 25);
  doc.setFontSize(7.8);
  doc.setTextColor(148, 179, 204);
  doc.text(`Gerado offline em ${new Date().toLocaleDateString('pt-BR')} · Pronto para impressão A4`, 18, ph - 15);

  onProgress?.(45, 'Redigindo capítulos do manual operacional...');
  await yieldFrame();

  doc.addPage();
  const w = createFlowWriter(doc);
  w.heading1('Sumário do Manual');
  [
    '1. Visão Geral e Arquitetura Offline-First (PWA + IndexedDB)',
    '2. Requisitos do Dispositivo e Instalação Offline (Desktop e Mobile)',
    '3. Perfis de Acesso, Credenciais e Modo Aluno Offline',
    '4. Guia Passo a Passo dos Ambientes Acadêmicos',
    '5. Catálogo dos 18 Simuladores — EPCID Engineering Lab',
    '6. Sistema de Avaliações, Recuperação e Critérios de Aprovação',
    '7. Tutoria Offline e Sincronização por Pacote JSON',
    '8. Livro-Texto, Apostilas, Histórico Escolar e Certificação',
    '9. Backup Integral em ZIP, Restauração e Atualizações Não Destrutivas',
    '10. Publicação no Netlify e Empacotamento Windows (.EXE)',
    '11. Segurança, Aviso Legal e Perguntas Frequentes (FAQ)',
  ].forEach((item) => w.bullet(item));

  w.heading1('1. Visão Geral e Arquitetura Offline-First');
  w.paragraph(
    'A plataforma UNIVERSYGMA EPCID foi projetada para funcionar 100% no dispositivo do usuário após o primeiro carregamento, sem exigir conexão contínua à internet nem bancos de dados em nuvem (sem Firebase ou Supabase). Todos os dados acadêmicos, progresso de leitura, notas, simulações, dúvidas, certificados e arquivos anexados (PDF, MP4, MP3, imagens, planilhas e scripts .fds) são armazenados no banco IndexedDB local (UniversygmaEpcidDB — 16 tabelas relacionais via Dexie.js).'
  );
  w.box('Stack e Componentes Locais', [
    'Interface: React 19 + TypeScript + Vite + Tailwind CSS v4',
    'Banco de dados local: IndexedDB (Dexie.js) com armazenamento binário (Blob)',
    'Cache offline: Workbox Service Worker + Web App Manifest (PWA instalável)',
    'Exportação PDF: jsPDF com renderizador Canvas de fórmulas e figuras em alta definição',
    'Backup / Atualização: JSZip com validação de integridade SHA-256',
    'Gráficos e Simulação: Recharts + HTML5 Canvas (simulador de evacuação 2D)',
  ]);

  w.heading1('2. Requisitos e Instalação Offline (PWA)');
  w.bullet('Navegadores recomendados: Google Chrome, Microsoft Edge, Brave, Firefox ou Safari (iOS/macOS) atualizados.');
  w.bullet('Windows / macOS / Linux: após abrir o link (ex.: Netlify), clique no botão "Instalar app" na barra superior ou no ícone de instalação da barra de endereços. O curso abrirá em janela própria e funcionará sem internet.');
  w.bullet('Android: toque em "Instalar app" ou no menu do navegador → "Adicionar à tela inicial".');
  w.bullet('iPhone / iPad (Safari): toque em Compartilhar → "Adicionar à Tela de Início" → "Adicionar".');
  w.bullet('Evite usar abas anônimas/privadas, pois elas apagam o banco IndexedDB ao fechar o navegador.');

  w.heading1('3. Perfis de Acesso e Modo Aluno Offline');
  w.paragraph(
    'O sistema adota controle de acesso baseado em perfis com senhas protegidas por hash PBKDF2-SHA256 (100.000 iterações) e salt exclusivo por usuário:'
  );
  w.box('Perfis do Sistema', [
    'Administrador / Coordenação: acesso integral a usuários, editor de conteúdos, banco de questões, ajustes auditados de notas, configurações, auditoria e restauração integral de backups. Conta principal configurada: sygmasms@gmail.com.',
    'Tutor / Professor: acompanha disciplinas autorizadas, responde dúvidas da tutoria, cadastra questões e revisa avaliações (tutor@universygma.edu.br).',
    'Aluno (Modo Offline Imediato): na tela inicial, qualquer estudante pode clicar em "Entrar como Aluno Offline" para iniciar imediatamente sem internet, ou cadastrar seu próprio nome e matrícula localmente ("Novo aluno neste dispositivo") para que boletins, memoriais e certificados saiam em seu nome.',
  ]);
  w.paragraph(
    'Recuperação de senha offline: como não há servidor de e-mail em modo desconectado, clique em "Recuperação administrativa" na tela de login e informe a senha do Administrador para redefinir a senha de qualquer conta local.'
  );

  doc.addPage();
  w.setY(23);
  w.heading1('4. Guia Passo a Passo dos Ambientes Acadêmicos');
  const envs: [string, string][] = [
    ['Painel Geral (Dashboard)', 'Mostra indicadores reais do seu estudo (conclusão %, média, horas efetivas, avaliações), botão "Retomar última aula", gráficos Recharts com linhas de meta (7,0 e 75%) e tabela das 9 disciplinas.'],
    ['Institucional & Manual', 'Reúne apresentação institucional, objetivos, classificação técnica das afirmações, orientações da trilha de 12 meses, Manual do Usuário (PDF), documentação técnica e módulo opcional de IA local.'],
    ['Disciplinas (9 × 40 h = 360 h)', 'Cada disciplina possui espaço interno com abas: Módulos e Aulas, Ementa/Objetivos/Estudo de Caso, Materiais/FDS/Simuladores recomendados, Bibliografia/Glossário e exportação da Apostila PDF.'],
    ['Sala de Aula Offline', 'Possui cronômetro automático de estudo, marcação de última seção lida, botão de conclusão, equações governantes, player de vídeo/áudio local (anexados na Biblioteca), narração offline por síntese de voz (Web Speech API), deck de slides interativo, exemplos resolvidos e exercícios propostos.'],
    ['Livro-Texto & Apostilas', 'Leitor interativo por capítulo e exportação em PDF A4 do Livro-Texto completo (com figuras e fórmulas em formato de imagem de alta resolução), das 9 apostilas individuais e deste Manual do Usuário.'],
    ['Biblioteca Digital Offline', 'Acervo local de PDFs, vídeos, áudios, imagens, planilhas e scripts .fds/.csv com upload binário direto no IndexedDB, pré-visualização, Galeria Científica de 12 figuras, catálogo bibliográfico (com status de conferência PPC) e glossário bilíngue PT/EN.'],
    ['EPCID Engineering Lab', 'Dezoito calculadoras e simuladores interativos com salvamento de cenários no IndexedDB e exportação automática de memorial didático em PDF.'],
    ['Avaliações & Simulados', 'Quatro modalidades (Prática, Prova da Disciplina, Simulado Geral e Exame Final) usando o banco de 180 questões comentadas.'],
    ['Histórico & Boletim', 'Tabela completa das 9 disciplinas com emissão offline em PDF de Histórico Escolar, Boletim de Notas, Relatório de Frequência e Relatório de Atividades.'],
    ['Tutoria Offline', 'Registro local de dúvidas e respostas por disciplina/aula, com exportação e importação de pacotes JSON para sincronização entre computadores.'],
    ['Certificados & Declarações', 'Valida automaticamente nota e frequência mínimas, emite PDFs com código determinístico SHA-256 e oferece consulta local de autenticidade.'],
    ['Backup & Integridade', 'Exportação ZIP integral (com anexos binários e SHA-256), pacote de atualização de conteúdo (preserva progresso), diagnóstico de integridade e template Electron (.EXE).'],
    ['Painel Administrativo', 'CRUD de usuários, edição direta de ementas/módulos/aulas/questões sem alterar código-fonte, ajuste de nota com justificativa obrigatória e log de auditoria.'],
  ];
  envs.forEach(([k, v]) => w.bullet(`${k}: ${v}`, 8.3));

  w.heading1('5. Catálogo dos 18 Simuladores — Engineering Lab');
  w.paragraph(
    'AVISO: Os simuladores têm finalidade exclusivamente didática e não substituem softwares validados (FDS, FireFOAM, SAFIR, Pathfinder), ensaios laboratoriais nem projeto assinado por engenheiro habilitado.',
    8.2,
    FIRE
  );
  const sims = [
    '01. Taxa HRR (Q̇ = ṁ"·Af·χ·ΔHc)  |  02. Carga de Incêndio (MJ/m²)',
    '03. Curvas de Crescimento t²  |  04. Curvas Temperatura-Tempo (ISO 834, HC, Externa, Paramétrica)',
    '05. Transferência de Calor (Fourier, Newton, Stefan-Boltzmann)  |  06. Pluma de Fumaça (Heskestad)',
    '07. Análise Simplificada de Riscos (Σ fi·Ci)  |  08. Matriz de Riscos 5×5 Interativa',
    '09. Árvore de Falhas Didática (AND/OR)  |  10. Resistência ao Fogo (Critérios R, E, I)',
    '11. Degradação Térmica (Aço/Concreto/Madeira)  |  12. Fluxo de Pessoas SFPE',
    '13. Estimativa de RSET  |  14. Comparação ASET × RSET e Margem de Segurança',
    '15. Simulador de Evacuação 2D (Canvas com agentes e bloqueio de saída)',
    '16. Visualizador FDS / CSV com detecção automática de ASET',
    '17. Comparativo Multicritério de Alternativas de Proteção  |  18. Análise de Sensibilidade (Tornado)',
  ];
  sims.forEach((s) => w.bullet(s, 8.2));

  w.heading1('6. Avaliações, Recuperação e Critérios de Aprovação');
  w.box('Regras Acadêmicas Vigentes', [
    `Nota mínima de aprovação por disciplina: ${settings.passingGrade.toFixed(1)} (escala 0,0 a 10,0)`,
    `Frequência / conclusão mínima de aulas: ${settings.minAttendancePercent}%`,
    `Tentativas regulares por disciplina: ${settings.maxStandardAttempts}`,
    `Recuperação dirigida: ${settings.allowRecoveryExam ? 'Habilitada (prioriza tópicos com erros)' : 'Desabilitada'}`,
    'Tipos de questão: Múltipla escolha, Verdadeiro/Falso, Cálculo numérico (com tolerância) e Associação.',
  ]);
  w.paragraph(
    'No Modo Prática o aluno recebe feedback imediato após cada questão sem gastar tentativas. Na Prova da Disciplina (10 questões), Simulado Geral (18 questões) e Exame Final (27 questões), o gabarito comentado com fundamentação técnica e referência é exibido somente após o envio final, podendo ser exportado em PDF.'
  );

  doc.addPage();
  w.setY(23);
  w.heading1('7. Tutoria Offline e Sincronização por Pacote JSON');
  w.paragraph(
    'A plataforma nunca simula chat online falso. Quando o aluno e o tutor utilizam computadores diferentes sem servidor central, siga o fluxo abaixo:'
  );
  w.bullet('1. O aluno registra suas dúvidas na aba Tutoria Offline e clica em "Exportar pacote JSON".');
  w.bullet('2. Envia o arquivo epcid-tutoria-sync-AAAA-MM-DD.json ao tutor (e-mail, WhatsApp, pendrive ou pasta compartilhada).');
  w.bullet('3. O tutor abre sua cópia do EPCID, clica em "Importar pacote JSON", responde às dúvidas e exporta um novo JSON atualizado.');
  w.bullet('4. O aluno importa o JSON devolvido; o sistema mescla apenas mensagens novas/atualizadas sem apagar o histórico.');

  w.heading1('8. Livro-Texto, Apostilas e Impressão em PDF');
  w.paragraph(
    'Na aba "Livro-Texto & Apostilas", clique em "Baixar livro-texto completo (PDF)" para gerar a obra integral de todo o curso em formato A4. Todas as fórmulas matemáticas são renderizadas em tempo real como imagens PNG nítidas (com símbolos gregos, frações horizontais, subscritos/expoentes e numeração Eq. X.Y), acompanhadas das 12 figuras técnicas e 4 diagramas científicos. Você também pode usar o botão "Imprimir" do navegador para saída direta em impressora.'
  );

  w.heading1('9. Backup Integral em ZIP e Atualizações Seguras');
  w.bullet('Backup Integral (.ZIP): grava manifest.json (com hash SHA-256), database.json e todos os anexos binários da Biblioteca. Faça cópias periódicas antes de formatar o PC ou limpar dados do navegador.');
  w.bullet('Pacote de Atualização de Conteúdo (.JSON): permite à coordenação distribuir novas aulas, questões ou correções SEM incluir dados de alunos.');
  w.bullet('Modo "Mesclar atualização" (não destrutivo): recomendado ao importar pacotes; atualiza o conteúdo preservando 100% do progresso, notas e certificados dos estudantes.');
  w.bullet('Diagnóstico de Integridade: valida em um clique se a soma das disciplinas fecha 360 horas, se cada disciplina possui ao menos 20 questões e se há registros órfãos.');

  w.heading1('10. Publicação no Netlify e Empacotamento Windows (.EXE)');
  w.box('Deploy no Netlify (Já Otimizado)', [
    'Arquivo netlify.toml incluído na raiz e public/_redirects configurado para SPA (/* /index.html 200).',
    'Comando de build: npm run build   |   Diretório de publicação: dist   |   Node: 22',
    'Headers configurados: Content-Type image/jpeg para arquivos .jfif, no-cache para sw.js/manifest.webmanifest e cache imutável para /assets/*.',
    'Drag-and-drop: basta executar npm run build e arrastar a pasta dist/ para o Netlify Drop.',
  ]);
  w.box('Empacotamento Desktop Windows (.EXE) via Electron', [
    '1. Execute npm run build para gerar a pasta dist/.',
    '2. Na aba Backup & Integridade, baixe o arquivo electron-main.cjs.',
    '3. Instale as dependências: npm install -D electron electron-builder',
    '4. Configure "main": "electron-main.cjs" e execute: npx electron-builder --win nsis',
  ]);

  w.heading1('11. Segurança, Aviso Legal e FAQ');
  w.bullet('Por que meus dados sumiram ao trocar de navegador? O IndexedDB é isolado por navegador/dispositivo. Exporte seu Backup ZIP ou Pacote Individual JSON e importe no novo navegador.');
  w.bullet('Os arquivos PDF/MP4 enviados na Biblioteca vão para a internet? Não. Eles ficam gravados localmente em formato Blob no seu IndexedDB.');
  w.bullet('Qual o limite da autenticação offline? Embora as senhas usem hash PBKDF2-SHA256, qualquer app 100% local não impede que um usuário com acesso físico ao dispositivo inspecione arquivos locais ou limpe o banco.');
  w.box('Nota Legal Obrigatória — Certificação', [settings.accreditationDisclaimer], [255, 247, 237]);

  addPageHeaderFooter(doc, 'Manual do Usuário — UNIVERSYGMA EPCID', settings);
  onProgress?.(100, 'Manual do Usuário exportado!');
  doc.save(`UNIVERSYGMA_EPCID_Manual_do_Usuario_v${settings.contentVersion}.pdf`);
}

export function exportSimulatorReportPdf(params: {
  toolName: string;
  disciplineLabel: string;
  scenarioTitle: string;
  studentName: string;
  inputs: { label: string; value: string }[];
  outputs: { label: string; value: string; note?: string }[];
  equations: string[];
  assumptions: string[];
  limitations: string[];
  references: string[];
  settings: CourseSettings;
}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pw = doc.internal.pageSize.getWidth();

  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pw, 36, 'F');
  doc.setFillColor(...CYAN);
  doc.rect(0, 36, pw, 1.5, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('UNIVERSYGMA EPCID  |  EPCID ENGINEERING LAB', 18, 12);
  doc.setFontSize(15);
  doc.text(safeText(`Memorial Didático — ${params.toolName}`), 18, 22);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(190, 220, 238);
  doc.text(
    safeText(`Cenário: ${params.scenarioTitle}  |  ${params.disciplineLabel}  |  Emitido por: ${params.studentName}`),
    18,
    30
  );

  const w = createFlowWriter(doc, 18, 46);
  w.heading1('1. Dados de Entrada e Unidades');
  w.box(
    'Parâmetros Informados (Hipótese de cálculo)',
    params.inputs.map((i) => `${i.label}: ${i.value}`),
    LIGHT_BG,
    true
  );

  w.heading1('2. Resultados Calculados');
  w.box(
    'Saídas Analíticas (Exemplo didático / estimativa)',
    params.outputs.map((o) => `${o.label}: ${o.value}${o.note ? ` — ${o.note}` : ''}`),
    LIGHT_BG,
    true
  );

  w.heading1('3. Equações Governantes (Imagem)');
  params.equations.forEach((eq, idx) => {
    w.formulaImage(
      {
        id: `sim-eq-${idx}`,
        label: `Equação ${idx + 1} — ${params.toolName}`,
        expression: eq,
        variables: 'Consulte os parâmetros de entrada acima (Sistema Internacional).',
        units: 'SI',
        source: params.references[0] || 'SFPE Handbook',
        claimType: 'Hipótese de cálculo',
      },
      `Eq. L.${idx + 1}`
    );
  });

  w.heading1('4. Hipóteses Adotadas');
  params.assumptions.forEach((a) => w.bullet(a));

  w.heading1('5. Limitações e Condições de Validade');
  params.limitations.forEach((l) => w.bullet(l));
  w.box(
    'Aviso de Responsabilidade Técnica',
    [
      'Este simulador didático destina-se exclusivamente ao aprendizado acadêmico na plataforma UNIVERSYGMA EPCID.',
      'Não substitui softwares profissionais validados (FDS, FireFOAM, SAFIR, Pathfinder), ensaios laboratoriais nem projeto assinado por engenheiro legalmente habilitado.',
    ],
    [255, 247, 237]
  );

  w.heading1('6. Referências Bibliográficas');
  params.references.forEach((r) => w.bullet(r));

  addPageHeaderFooter(doc, `Memorial Lab - ${params.toolName}`, params.settings, 1);
  doc.save(`EPCID_Lab_${params.toolName.replace(/[^a-zA-Z0-9]+/g, '_')}.pdf`);
}

export async function exportCertificatePdf(record: CertificateRecord, settings: CourseSettings) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pw = doc.internal.pageSize.getWidth();
  const ph = doc.internal.pageSize.getHeight();
  const logoImg = await loadImageAsPdfData(UNIVERSYGMA_LOGO, { maxDim: 400, transparent: true });

  // Outer elegant technical border
  doc.setFillColor(250, 252, 255);
  doc.rect(0, 0, pw, ph, 'F');
  doc.setDrawColor(...NAVY);
  doc.setLineWidth(2.4);
  doc.rect(10, 10, pw - 20, ph - 20);
  doc.setDrawColor(...TECH);
  doc.setLineWidth(0.5);
  doc.rect(14, 14, pw - 28, ph - 28);

  // Top dark accent band
  doc.setFillColor(...NAVY);
  doc.rect(14, 14, pw - 28, 30, 'F');
  doc.setFillColor(...CYAN);
  doc.rect(14, 44, pw - 28, 1.8, 'F');
  doc.setFillColor(...FIRE);
  doc.rect(pw / 2 - 20, 44, 40, 1.8, 'F');

  if (logoImg) {
    const lh = 22;
    const lw = (logoImg.width / Math.max(1, logoImg.height)) * lh;
    doc.addImage(logoImg.dataUrl, logoImg.format, 22, 18, lw, lh, undefined, 'FAST');
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('UNIVERSYGMA  —  SCIE ENGINEERING ACADEMY', pw / 2, 27, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(186, 218, 238);
  doc.text('SYGMA SMS — ARTIFICIAL INTELLIGENCE SYSTEMS  |  EPCID PERFORMANCE-BASED FIRE SAFETY ENGINEERING', pw / 2, 35, { align: 'center' });

  const headingLabel =
    record.documentType === 'certificado'
      ? 'CERTIFICADO DE CONCLUSÃO DE CURSO'
      : 'DECLARAÇÃO ACADÊMICA DE PARTICIPAÇÃO';

  doc.setTextColor(...NAVY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text(headingLabel, pw / 2, 68, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(...SLATE);
  doc.text('Certifica-se, para os devidos fins acadêmicos e de registro interno, que', pw / 2, 82, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(24);
  doc.setTextColor(...TECH);
  doc.text(safeText(record.studentName), pw / 2, 98, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...SLATE);
  doc.text(`Matrícula: ${record.registrationCode}`, pw / 2, 106, { align: 'center' });

  const bodyText = safeText(
    record.documentType === 'certificado'
      ? `concluiu as atividades acadêmicas previstas no programa ${record.courseName}, na modalidade Educação a Distância (EAD), com carga horária total de ${record.totalHours} horas, obtendo média global de ${record.averageGrade.toFixed(1)} (escala 0 a 10) e frequência registrada de ${record.attendancePercent.toFixed(0)}%.`
      : `participa regularmente do programa ${record.courseName}, na modalidade Educação a Distância (EAD), com carga horária total prevista de ${record.totalHours} horas, apresentando até a presente data média parcial de ${record.averageGrade.toFixed(1)} e frequência registrada de ${record.attendancePercent.toFixed(0)}%.`
  );

  doc.setFontSize(11.5);
  doc.setTextColor(25, 38, 56);
  const bodyLines = doc.splitTextToSize(bodyText, pw - 76);
  doc.text(bodyLines, pw / 2, 120, { align: 'center' });

  const dateStr = new Date(record.issuedAt).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  doc.setFontSize(10);
  doc.setTextColor(...SLATE);
  doc.text(`Emitido em ${dateStr}`, pw / 2, 145, { align: 'center' });

  // Signatures
  doc.setDrawColor(...NAVY);
  doc.setLineWidth(0.4);
  doc.line(50, 168, 128, 168);
  doc.line(pw - 128, 168, pw - 50, 168);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...NAVY);
  doc.text(safeText(settings.coordinatorName), 89, 173, { align: 'center' });
  doc.text('Diretoria Acadêmica — UNIVERSYGMA', pw - 89, 173, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...SLATE);
  doc.text('Coordenação Acadêmica · EPCID', 89, 178, { align: 'center' });
  doc.text(safeText(`Autorização: ${record.authorizedBy}`), pw - 89, 178, { align: 'center' });

  // Verification code & Mandatory Legal Disclaimer
  doc.setFillColor(...LIGHT_BG);
  doc.setDrawColor(...LINE);
  doc.roundedRect(24, ph - 29, pw - 48, 12, 1, 1, 'FD');
  doc.setFont('courier', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...NAVY);
  doc.text(`Código de verificação local: ${record.verificationCode}`, 28, ph - 23.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.6);
  doc.setTextColor(...SLATE);
  const discLines = doc.splitTextToSize(safeText(settings.accreditationDisclaimer), pw - 56);
  doc.text(discLines.slice(0, 2), 28, ph - 19.5);

  doc.save(`UNIVERSYGMA_EPCID_${record.documentType}_${record.registrationCode}.pdf`);
}

export interface AcademicRowSummary {
  code: string;
  title: string;
  hours: number;
  completionPercent: number;
  studyHours: number;
  bestGrade: number | null;
  attemptsCount: number;
  status: string;
}

export function exportAcademicDocumentPdf(
  docKind: 'historico' | 'boletim' | 'frequencia' | 'atividades',
  user: UserAccount,
  rows: AcademicRowSummary[],
  settings: CourseSettings,
  verificationCode: string,
  extraNotes?: string[]
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pw = doc.internal.pageSize.getWidth();

  const titleMap: Record<typeof docKind, string> = {
    historico: 'Histórico Escolar de Disciplinas',
    boletim: 'Boletim Individual de Notas',
    frequencia: 'Relatório de Frequência e Carga Horária',
    atividades: 'Relatório de Atividades Acadêmicas',
  };

  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pw, 34, 'F');
  doc.setFillColor(...CYAN);
  doc.rect(0, 34, pw, 1.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('UNIVERSYGMA  |  SCIE ENGINEERING ACADEMY', 18, 12);
  doc.setFontSize(15);
  doc.text(safeText(titleMap[docKind]), 18, 22);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(190, 220, 238);
  doc.text(safeText(`${settings.courseTitle} (${settings.totalHours}h)`), 18, 29);

  const w = createFlowWriter(doc, 18, 44);
  w.box('Identificação do Discente', [
    `Nome: ${user.name}`,
    `Matrícula: ${user.registrationCode}  |  E-mail: ${user.email}`,
    `Data de inscrição: ${new Date(user.enrolledAt).toLocaleDateString('pt-BR')}  |  Emissão: ${new Date().toLocaleDateString('pt-BR')}`,
    `Critérios: Nota mínima ${settings.passingGrade.toFixed(1)} (0 a 10)  |  Frequência mínima ${settings.minAttendancePercent}%`,
    `Código de verificação local: ${verificationCode}`,
  ]);

  let y = w.getY() + 2;
  doc.setFillColor(...NAVY);
  doc.rect(18, y, pw - 36, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.6);
  doc.setTextColor(255, 255, 255);
  doc.text('Cód.', 20, y + 5.2);
  doc.text('Disciplina', 35, y + 5.2);
  doc.text('CH', 112, y + 5.2, { align: 'right' });
  doc.text('Freq.%', 129, y + 5.2, { align: 'right' });
  doc.text('Estudo', 146, y + 5.2, { align: 'right' });
  doc.text('Nota', 162, y + 5.2, { align: 'right' });
  doc.text('Situação', 190, y + 5.2, { align: 'right' });
  y += 8;

  rows.forEach((r, idx) => {
    doc.setFillColor(idx % 2 === 0 ? 255 : 246, idx % 2 === 0 ? 255 : 249, idx % 2 === 0 ? 255 : 252);
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.2);
    doc.rect(18, y, pw - 36, 9, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(15, 23, 42);
    doc.text(r.code, 20, y + 5.6);
    doc.text(safeText(r.title).slice(0, 44), 35, y + 5.6);
    doc.text(`${r.hours}h`, 112, y + 5.6, { align: 'right' });
    doc.text(`${r.completionPercent.toFixed(0)}%`, 129, y + 5.6, { align: 'right' });
    doc.text(`${r.studyHours.toFixed(1)}h`, 146, y + 5.6, { align: 'right' });
    doc.text(r.bestGrade !== null ? r.bestGrade.toFixed(1) : '--', 162, y + 5.6, { align: 'right' });
    doc.text(safeText(r.status), 190, y + 5.6, { align: 'right' });
    y += 9;
  });

  w.setY(y + 8);
  const graded = rows.filter((r) => r.bestGrade !== null);
  const avg = graded.length > 0 ? graded.reduce((s, r) => s + (r.bestGrade ?? 0), 0) / graded.length : 0;
  const avgFreq = rows.reduce((s, r) => s + r.completionPercent, 0) / Math.max(rows.length, 1);
  const totStudy = rows.reduce((s, r) => s + r.studyHours, 0);

  w.box('Resumo Consolidado', [
    `Carga horária prevista: ${settings.totalHours} horas  |  Tempo efetivo registrado offline: ${totStudy.toFixed(2)} horas`,
    `Frequência / conclusão média: ${avgFreq.toFixed(1)}%  |  Média das disciplinas avaliadas: ${graded.length > 0 ? avg.toFixed(2) : 'Sem avaliações'}`,
    `Disciplinas avaliadas: ${graded.length} de ${rows.length}`,
  ]);

  if (extraNotes && extraNotes.length > 0) {
    w.heading2('Observações e Atividades Registradas');
    extraNotes.forEach((n) => w.bullet(n));
  }

  w.paragraph(settings.accreditationDisclaimer, 7.2, SLATE);
  addPageHeaderFooter(doc, titleMap[docKind], settings, 1);
  doc.save(`UNIVERSYGMA_EPCID_${docKind}_${user.registrationCode}.pdf`);
}

export function exportExamReportPdf(
  attempt: ExamAttempt,
  disciplineTitle: string,
  questions: Question[],
  userName: string,
  settings: CourseSettings
) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const finalScore = attempt.manualScoreOverride ?? attempt.score;
  const w = createFlowWriter(doc, 18, 26);

  w.heading1(`Relatório de Avaliação — ${disciplineTitle}`);
  w.box('Resumo da Tentativa', [
    `Aluno: ${userName}`,
    `Modalidade: ${attempt.mode}  |  Tentativa #${attempt.attemptNumber}${attempt.isRecovery ? ' (Recuperação)' : ''}`,
    `Data: ${new Date(attempt.finishedAt).toLocaleString('pt-BR')}  |  Duração: ${Math.round(attempt.durationSeconds / 60)} min`,
    `Nota final: ${finalScore.toFixed(2)} / 10,0  |  Resultado: ${finalScore >= settings.passingGrade ? 'APROVADO' : 'ABAIXO DA MÉDIA (REVISÃO RECOMENDADA)'}`,
    ...(attempt.overrideReason ? [`Ajuste autorizado por ${attempt.overrideBy}: ${attempt.overrideReason}`] : []),
  ]);

  if (attempt.weakTopics.length > 0) {
    w.heading2('Recomendações de Revisão (Tópicos com Erros)');
    attempt.weakTopics.forEach((t) => w.bullet(t));
  }

  w.heading2('Detalhamento Questão a Questão');
  attempt.answers.forEach((ans, idx) => {
    const q = questions.find((item) => item.id === ans.questionId);
    if (!q) return;
    w.box(
      `Q${idx + 1} (${q.code}) — ${ans.isCorrect ? 'CORRETA' : 'INCORRETA'} · ${q.topic}`,
      [
        `Enunciado: ${q.statement}`,
        `Resolução comentada: ${q.resolution}`,
        `Fundamentação técnica: ${q.technicalBasis}`,
        `Referência: ${q.reference}`,
      ],
      ans.isCorrect ? [240, 253, 244] : [255, 241, 242]
    );
  });

  addPageHeaderFooter(doc, `Relatório de Avaliação - ${disciplineTitle}`, settings, 1);
  doc.save(`EPCID_Avaliacao_${attempt.id}.pdf`);
}
