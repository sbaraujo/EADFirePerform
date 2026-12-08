import React, { useMemo, useState } from 'react';
import { BookOpen, BookText, Download, FileText, Printer } from 'lucide-react';
import {
  OFFICIAL_TEXTBOOK_PDF_FILENAME,
  OFFICIAL_TEXTBOOK_PDF_URL,
  VISUAL_GALLERY_META,
} from '../data/assets';
import type {
  BibliographyItem,
  CourseModule,
  CourseSettings,
  Discipline,
  GlossaryTerm,
  Lesson,
} from '../types/epcid';
import {
  exportApostilaPdf,
  exportUserManualPdf,
} from '../utils/pdfGenerator';
import { renderFormulaCardPng } from '../utils/pdfImageRenderer';
import { BrandLogoSvg, ResilientImage } from './BrandMark';

interface TextbookViewProps {
  settings: CourseSettings;
  disciplines: Discipline[];
  modules: CourseModule[];
  lessons: Lesson[];
  bibliography: BibliographyItem[];
  glossary?: GlossaryTerm[];
}

export const TextbookView: React.FC<TextbookViewProps> = ({
  settings,
  disciplines,
  modules,
  lessons,
  bibliography,
}) => {
  const sorted = useMemo(
    () => disciplines.slice().sort((a, b) => a.order - b.order),
    [disciplines]
  );
  const [selectedChapterId, setSelectedChapterId] = useState<string>(sorted[0]?.id || 'disc-01');
  const [exporting, setExporting] = useState<string | null>(null);
  const [progressPct, setProgressPct] = useState<number>(0);
  const [progressLabel, setProgressLabel] = useState<string>('');
  const [exportError, setExportError] = useState<string | null>(null);

  const activeDisc = sorted.find((d) => d.id === selectedChapterId) || sorted[0];
  const activeMods = useMemo(
    () =>
      modules
        .filter((m) => m.disciplineId === activeDisc?.id)
        .sort((a, b) => a.order - b.order),
    [modules, activeDisc?.id]
  );
  const activeLessons = useMemo(
    () =>
      lessons
        .filter((l) => l.disciplineId === activeDisc?.id)
        .sort((a, b) => a.order - b.order),
    [lessons, activeDisc?.id]
  );
  const activeBib = useMemo(
    () =>
      bibliography.filter(
        (b) => b.disciplineId === activeDisc?.id || b.disciplineId === 'geral'
      ),
    [bibliography, activeDisc?.id]
  );

  // Additional gallery figures linked to the active discipline (deduplicated against cover figure)
  const extraChapterFigures = useMemo(() => {
    if (!activeDisc) return [];
    return VISUAL_GALLERY_META.filter(
      (fig) => fig.disciplineId === activeDisc.id && fig.url !== activeDisc.imageUrl
    );
  }, [activeDisc]);

  // Render high-DPI PNG images for every formula in the currently viewed chapter
  // so both the screen reader and window.print() display publication-grade equation images.
  const formulaImages = useMemo(() => {
    const map = new Map<string, { eqNumber: string; dataUrl: string | null }>();
    if (!activeDisc) return map;
    let counter = 0;
    for (const mod of activeMods) {
      const mLes = activeLessons.filter((l) => l.moduleId === mod.id);
      for (const les of mLes) {
        for (const f of les.formulas) {
          counter += 1;
          const eqNumber = `Eq. ${activeDisc.order}.${counter}`;
          const rendered = renderFormulaCardPng(f, eqNumber);
          map.set(f.id, { eqNumber, dataUrl: rendered?.dataUrl ?? null });
        }
      }
    }
    return map;
  }, [activeDisc, activeMods, activeLessons]);

  const totalFormulasCount = useMemo(
    () => lessons.reduce((sum, l) => sum + l.formulas.length, 0),
    [lessons]
  );

  const yieldFrame = () =>
    new Promise<void>((resolve) => {
      window.setTimeout(resolve, 25);
    });

  const handleExportFullBook = async () => {
    if (exporting) return;
    setExportError(null);
    setExporting('book');
    setProgressPct(25);
    setProgressLabel('Preparando download do Livro-Texto completo (PDF)...');
    await yieldFrame();
    try {
      const response = await fetch(OFFICIAL_TEXTBOOK_PDF_URL);
      const contentType = response.headers.get('content-type') || '';
      if (!response.ok || contentType.includes('text/html')) {
        throw new Error('Arquivo PDF do Livro-Texto não encontrado.');
      }
      setProgressPct(75);
      setProgressLabel('Carregando arquivo PDF...');
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = OFFICIAL_TEXTBOOK_PDF_FILENAME;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 10_000);
      setProgressPct(100);
      setProgressLabel('Download iniciado.');
    } catch (err) {
      setExportError(
        err instanceof Error
          ? `Falha ao baixar PDF do Livro-Texto: ${err.message}`
          : 'Falha inesperada ao baixar PDF do Livro-Texto.'
      );
    } finally {
      setExporting(null);
      setProgressPct(0);
      setProgressLabel('');
    }
  };

  const handleExportManual = async () => {
    if (exporting) return;
    setExportError(null);
    setExporting('manual');
    setProgressPct(10);
    setProgressLabel('Gerando Manual do Usuário (PDF)...');
    await yieldFrame();
    try {
      await exportUserManualPdf(settings, (pct, label) => {
        setProgressPct(pct);
        setProgressLabel(label);
      });
    } catch (err) {
      setExportError(
        err instanceof Error
          ? `Falha ao gerar Manual do Usuário: ${err.message}`
          : 'Falha inesperada ao gerar Manual do Usuário.'
      );
    } finally {
      setExporting(null);
      setProgressPct(0);
      setProgressLabel('');
    }
  };

  const handleExportApostila = async (d: Discipline) => {
    if (exporting) return;
    setExportError(null);
    setExporting(d.id);
    setProgressPct(10);
    setProgressLabel(`Preparando apostila ${d.code}...`);
    await yieldFrame();
    try {
      const dMods = modules.filter((m) => m.disciplineId === d.id);
      const dLes = lessons.filter((l) => l.disciplineId === d.id);
      const dBib = bibliography.filter(
        (b) => b.disciplineId === d.id || b.disciplineId === 'geral'
      );
      await exportApostilaPdf(d, dMods, dLes, dBib, settings, (pct, label) => {
        setProgressPct(pct);
        setProgressLabel(label);
      });
    } catch (err) {
      setExportError(
        err instanceof Error
          ? `Falha ao gerar apostila ${d.code}: ${err.message}`
          : `Falha ao gerar apostila ${d.code}.`
      );
    } finally {
      setExporting(null);
      setProgressPct(0);
      setProgressLabel('');
    }
  };

  return (
    <div className="space-y-6">
      {/* Main Textbook Hero Banner */}
      <div className="bg-[#0A2540] text-white rounded-lg p-7 sm:p-8 space-y-5 no-print">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
          <div className="flex items-start gap-4 max-w-3xl">
            <BrandLogoSvg className="w-12 h-12 shrink-0 rounded-sm mt-0.5" />
            <div className="space-y-2">
              <div className="text-xs text-[#00B4D8] font-medium">
                Publicação Editorial Offline · Livro-Texto & Manual v{settings.contentVersion}
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold leading-tight">
                Engenharia de Proteção Contra Incêndio por Desempenho – Fundamentos, Metodologias e Aplicações
              </h1>
              <p className="text-xs text-slate-300 tabular-nums">
                UNIVERSYGMA · Coordenação: {settings.coordinatorName} · 9 capítulos ({settings.totalHours} h) · {VISUAL_GALLERY_META.length} figuras técnicas · 4 diagramas · {totalFormulasCount} fórmulas em imagem PNG de alta resolução
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0">
            <button
              type="button"
              disabled={exporting !== null}
              onClick={handleExportFullBook}
              className="inline-flex items-center justify-center gap-2 rounded-md bg-[#087EA4] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#066382] transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <Download className="w-4 h-4 shrink-0" />
              {exporting === 'book'
                ? 'Renderizando Livro-Texto...'
                : 'Baixar Livro-Texto Completo (PDF · Figuras + Fórmulas)'}
            </button>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={exporting !== null}
                onClick={handleExportManual}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-md border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/15 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <BookText className="w-3.5 h-3.5 shrink-0" />
                {exporting === 'manual'
                  ? 'Gerando Manual...'
                  : 'Baixar Manual do Usuário (PDF)'}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center justify-center gap-1.5 rounded-md border border-white/25 px-3.5 py-2 text-xs font-medium text-white hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
              >
                <Printer className="w-3.5 h-3.5 shrink-0" />
                Imprimir capítulo
              </button>
            </div>
          </div>
        </div>

        {/* Live async PDF export progress bar */}
        {exporting !== null && (
          <div className="rounded-md bg-[#06182A] border border-white/15 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-3 text-xs tabular-nums">
              <span className="text-slate-200 truncate">{progressLabel || 'Gerando PDF...'}</span>
              <span className="font-mono text-[#00B4D8] font-semibold shrink-0">
                {Math.min(100, Math.max(0, Math.round(progressPct)))}%
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full bg-[#00B4D8] transition-[width] duration-150"
                style={{ width: `${Math.min(100, Math.max(4, progressPct))}%` }}
              />
            </div>
          </div>
        )}

        {exportError && (
          <div role="alert" className="rounded-md bg-rose-950/80 border border-rose-400/40 px-4 py-2.5 text-xs text-rose-100">
            {exportError}
          </div>
        )}
      </div>

      {/* 9 Discipline Apostilas Grid */}
      <div className="bg-white rounded-lg border border-[#DCE3EC] p-6 no-print">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 className="font-display text-base font-bold text-[#0A2540]">
            Nove Apostilas Técnicas Individuais (PDF para Impressão A4)
          </h2>
          <span className="text-xs text-slate-500">
            Incluem logotipo UNIVERSYGMA, figuras técnicas, fórmulas renderizadas em imagem PNG, exemplos resolvidos, caso e bibliografia.
          </span>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {sorted.map((d) => (
            <div
              key={d.id}
              className="rounded-md border border-[#DCE3EC] p-3.5 flex items-center justify-between gap-3 bg-[#F9FBFD]"
            >
              <div className="min-w-0">
                <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                  {d.code} · {d.hours} h
                </div>
                <div className="text-xs font-semibold text-[#0A2540] truncate">{d.shortTitle}</div>
              </div>
              <button
                type="button"
                disabled={exporting !== null}
                onClick={() => handleExportApostila(d)}
                className="inline-flex items-center gap-1 rounded border border-[#DCE3EC] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#087EA4] hover:border-[#087EA4] whitespace-nowrap shrink-0 disabled:opacity-55"
              >
                <FileText className="w-3.5 h-3.5" />
                {exporting === d.id ? 'Gerando...' : 'PDF'}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Interactive Online/Offline Reader */}
      {activeDisc && (
        <div className="grid lg:grid-cols-12 gap-6">
          <aside className="lg:col-span-4 bg-white rounded-lg border border-[#DCE3EC] p-4 h-fit no-print">
            <div className="flex items-center gap-2 px-2 pb-3 border-b border-[#DCE3EC] mb-2">
              <BookOpen className="w-4 h-4 text-[#087EA4]" />
              <span className="font-display text-sm font-bold text-[#0A2540]">Sumário Interativo</span>
            </div>
            <nav className="space-y-1">
              {sorted.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setSelectedChapterId(d.id)}
                  className={`w-full text-left px-3 py-2 rounded-md text-xs transition-colors ${
                    d.id === activeDisc.id
                      ? 'bg-[#0A2540] text-white font-semibold'
                      : 'text-slate-700 hover:bg-[#F0F4F8]'
                  }`}
                >
                  <span className="font-mono opacity-75 mr-1.5">Cap. {d.order}.</span>
                  {d.shortTitle}
                </button>
              ))}
            </nav>
            <div className="mt-4 pt-3 border-t border-[#DCE3EC] px-2 text-[11px] text-slate-500 leading-relaxed">
              As equações abaixo são renderizadas como imagens PNG de alta definição ({formulaImages.size} neste capítulo), no mesmo padrão tipográfico gravado no PDF para exportação e impressão.
            </div>
          </aside>

          <article className="lg:col-span-8 print:col-span-12 bg-white rounded-lg border border-[#DCE3EC] print:border-0 p-7 sm:p-9 print:p-0 space-y-6">
            {/* Editorial Print Header (hidden on screen, shown in print) */}
            <div className="hidden print:flex items-center justify-between pb-4 mb-2 border-b-2 border-[#0A2540]">
              <div className="flex items-center gap-3">
                <BrandLogoSvg className="w-10 h-10" />
                <div>
                  <div className="font-display text-sm font-bold text-[#0A2540]">
                    UNIVERSYGMA – SCIE ENGINEERING ACADEMY
                  </div>
                  <div className="text-[11px] text-slate-600">
                    Livro-Texto EPCID · Engenharia de Proteção Contra Incêndio por Desempenho (360 h)
                  </div>
                </div>
              </div>
              <div className="text-right font-mono text-[10px] text-slate-500">
                <div>v{settings.contentVersion}</div>
                <div>{activeDisc.code}</div>
              </div>
            </div>

            <div className="pb-5 border-b border-[#DCE3EC] flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="text-xs font-mono text-[#087EA4] tabular-nums">
                  CAPÍTULO {String(activeDisc.order).padStart(2, '0')} · {activeDisc.code} · {activeDisc.hours} HORAS
                </div>
                <h2 className="font-display text-2xl font-bold text-[#0A2540] mt-1">
                  {activeDisc.title}
                </h2>
                <div className="text-xs text-slate-500 mt-1">
                  Docente de referência: {activeDisc.professor}
                </div>
              </div>
              <button
                type="button"
                disabled={exporting !== null}
                onClick={() => handleExportApostila(activeDisc)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#DCE3EC] px-3 py-1.5 text-xs font-semibold text-[#0A2540] hover:border-[#087EA4] whitespace-nowrap shrink-0 no-print disabled:opacity-55"
              >
                <Download className="w-3.5 h-3.5 text-[#087EA4]" />
                {exporting === activeDisc.id ? 'Gerando PDF...' : 'Exportar capítulo (PDF)'}
              </button>
            </div>

            {/* Chapter Lead Figure */}
            <figure className="rounded-lg overflow-hidden border border-[#DCE3EC] bg-[#F6F8FB] break-inside-avoid">
              <div className="bg-[#06182A] aspect-[16/9] overflow-hidden">
                <ResilientImage
                  src={activeDisc.imageUrl}
                  alt={activeDisc.imageCaption}
                  fallbackTitle={activeDisc.shortTitle}
                  className="w-full h-full object-cover"
                />
              </div>
              <figcaption className="px-4 py-2.5 text-xs text-slate-600 border-t border-[#DCE3EC]">
                <strong className="text-[#0A2540]">Figura principal do Capítulo {activeDisc.order}:</strong>{' '}
                {activeDisc.imageCaption}
              </figcaption>
            </figure>

            <div className="space-y-3 text-sm text-slate-700 leading-relaxed">
              <h3 className="font-display text-base font-bold text-[#0A2540]">Ementa e Objetivo</h3>
              <p>{activeDisc.ementa}</p>
              <p><strong>Objetivo geral:</strong> {activeDisc.generalObjective}</p>
            </div>

            {activeMods.map((mod) => {
              const mLes = activeLessons.filter((l) => l.moduleId === mod.id);
              return (
                <div key={mod.id} className="space-y-4 pt-4 border-t border-[#EDF1F6]">
                  <h3 className="font-display text-lg font-bold text-[#0A2540]">
                    {mod.code} — {mod.title} ({mod.hours} h)
                  </h3>
                  {mLes.map((les) => (
                    <div key={les.id} className="space-y-3 text-sm text-slate-700 leading-relaxed">
                      <h4 className="font-display text-base font-semibold text-[#087EA4]">{les.title}</h4>
                      <p>{les.introduction}</p>
                      {les.sections.map((s) => (
                        <div key={s.heading} className="space-y-1">
                          <div className="font-semibold text-[#0A2540]">{s.heading}</div>
                          <p>{s.body}</p>
                        </div>
                      ))}
                      {les.formulas.length > 0 && (
                        <div className="space-y-2.5 pt-1">
                          {les.formulas.map((f) => {
                            const rendered = formulaImages.get(f.id);
                            if (rendered?.dataUrl) {
                              return (
                                <figure
                                  key={f.id}
                                  className="rounded-md overflow-hidden border border-[#DCE3EC] bg-white break-inside-avoid"
                                >
                                  <img
                                    src={rendered.dataUrl}
                                    alt={`${rendered.eqNumber} — ${f.label}: ${f.expression}`}
                                    className="w-full h-auto block"
                                  />
                                </figure>
                              );
                            }
                            return (
                              <div key={f.id} className="rounded bg-[#F6F8FB] border border-[#DCE3EC] px-4 py-2.5 text-xs">
                                <span className="font-semibold text-[#0A2540]">{f.label}: </span>
                                <span className="font-mono text-[#087EA4]">{f.expression}</span>{' '}
                                <span className="text-slate-500">[{f.units} · {f.source}]</span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              );
            })}

            {/* Additional linked figures for this chapter */}
            {extraChapterFigures.length > 0 && (
              <div className="pt-4 border-t border-[#DCE3EC] space-y-3">
                <h3 className="font-display text-sm font-bold text-[#0A2540]">
                  Figuras Complementares do Capítulo
                </h3>
                <div className="grid sm:grid-cols-2 gap-4">
                  {extraChapterFigures.map((fig) => (
                    <figure
                      key={fig.id}
                      className="rounded-md overflow-hidden border border-[#DCE3EC] bg-[#F6F8FB] break-inside-avoid"
                    >
                      <div className="aspect-[16/10] bg-[#06182A] overflow-hidden">
                        <ResilientImage
                          src={fig.url}
                          alt={fig.title}
                          fallbackTitle={fig.figureCode}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <figcaption className="p-3 text-[11px] text-slate-600 leading-relaxed">
                        <span className="font-mono font-semibold text-[#087EA4]">{fig.figureCode}</span>{' '}
                        <strong className="text-[#0A2540]">{fig.title}.</strong> {fig.caption}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-4 border-t border-[#DCE3EC] space-y-2 text-xs text-slate-600 break-inside-avoid">
              <h3 className="font-display text-sm font-bold text-[#0A2540]">
                Estudo de Caso: {activeDisc.caseStudyTitle}
              </h3>
              <p>{activeDisc.caseStudySummary}</p>
              <ul className="list-disc pl-5 space-y-1">
                {activeDisc.caseStudyAnalysis.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </div>

            <div className="pt-4 border-t border-[#DCE3EC] space-y-1.5 text-xs text-slate-600">
              <h3 className="font-display text-sm font-bold text-[#0A2540]">Referências do Capítulo</h3>
              {activeBib.map((b) => (
                <p key={b.id}>
                  <strong>{b.authors}</strong>. <em>{b.title}</em>. {b.editionOrCode}. {b.publisherOrBody}, {b.year}.
                </p>
              ))}
            </div>
          </article>
        </div>
      )}
    </div>
  );
};
