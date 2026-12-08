import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Calculator,
  CheckCircle2,
  Download,
  FileCheck2,
  FileCode2,
  FileText,
  PlayCircle,
  Search,
} from 'lucide-react';
import type {
  BibliographyItem,
  CourseModule,
  CourseSettings,
  Discipline,
  ExamAttempt,
  GlossaryTerm,
  Lesson,
  LessonProgress,
  LibraryFile,
  UserAccount,
} from '../types/epcid';
import { exportApostilaPdf } from '../utils/pdfGenerator';
import { ResilientImage } from './BrandMark';

interface DisciplinesViewProps {
  user: UserAccount;
  settings: CourseSettings;
  disciplines: Discipline[];
  modules: CourseModule[];
  lessons: Lesson[];
  progress: LessonProgress[];
  attempts: ExamAttempt[];
  bibliography: BibliographyItem[];
  glossary: GlossaryTerm[];
  libraryFiles: LibraryFile[];
  questionCounts: Record<string, number>;
  selectedDisciplineId: string | null;
  onSelectDiscipline: (id: string | null) => void;
  onOpenLesson: (lesson: Lesson) => void;
  onOpenExam: (disciplineId: string) => void;
  onOpenSimulator: (toolId: string) => void;
}

type DiscTab = 'modulos' | 'ementa' | 'materiais' | 'glossario';

const SIM_LABELS: Record<string, string> = {
  hrr: 'Calculadora de HRR',
  fire_load: 'Carga de Incêndio',
  t_squared: 'Curvas t²',
  temp_time: 'Curvas Temp.-Tempo',
  heat_transfer: 'Transferência de Calor',
  smoke_plume: 'Pluma de Fumaça',
  risk_analysis: 'Análise de Riscos',
  risk_matrix: 'Matriz de Riscos 5×5',
  fault_tree: 'Árvore de Falhas',
  fire_resistance: 'Resistência R, E, I',
  thermal_props: 'Propriedades Aço/Concreto',
  people_flow: 'Fluxo de Pessoas SFPE',
  rset: 'Estimativa de RSET',
  aset_rset: 'Comparação ASET/RSET',
  evac_sim: 'Simulação de Evacuação 2D',
  scenario_viewer: 'Visualizador FDS/CSV',
  protection_compare: 'Comparativo de Proteção',
  sensitivity: 'Análise de Sensibilidade',
};

export const DisciplinesView: React.FC<DisciplinesViewProps> = ({
  user,
  settings,
  disciplines,
  modules,
  lessons,
  progress,
  attempts,
  bibliography,
  glossary,
  libraryFiles,
  questionCounts,
  selectedDisciplineId,
  onSelectDiscipline,
  onOpenLesson,
  onOpenExam,
  onOpenSimulator,
}) => {
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<DiscTab>('modulos');
  const [exportingApostila, setExportingApostila] = useState(false);

  const sortedDisciplines = useMemo(
    () => disciplines.slice().sort((a, b) => a.order - b.order),
    [disciplines]
  );

  const userProgMap = useMemo(() => {
    const map = new Map<string, LessonProgress>();
    progress.filter((p) => p.userId === user.id).forEach((p) => map.set(p.lessonId, p));
    return map;
  }, [progress, user.id]);

  const getDiscStats = (discId: string) => {
    const dLessons = lessons.filter((l) => l.disciplineId === discId);
    const done = dLessons.filter((l) => userProgMap.get(l.id)?.completed).length;
    const pct = dLessons.length > 0 ? Math.round((done / dLessons.length) * 100) : 0;
    const dExams = attempts.filter(
      (a) => a.userId === user.id && a.disciplineId === discId && a.mode === 'discipline_exam'
    );
    const bestGrade =
      dExams.length > 0 ? Math.max(...dExams.map((a) => a.manualScoreOverride ?? a.score)) : null;
    return { total: dLessons.length, done, pct, bestGrade };
  };

  const downloadTextFile = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const selectedDisc = selectedDisciplineId
    ? disciplines.find((d) => d.id === selectedDisciplineId) || null
    : null;

  if (selectedDisc) {
    const dStats = getDiscStats(selectedDisc.id);
    const dModules = modules
      .filter((m) => m.disciplineId === selectedDisc.id)
      .sort((a, b) => a.order - b.order);
    const dLessons = lessons.filter((l) => l.disciplineId === selectedDisc.id);
    const dBib = bibliography.filter(
      (b) => b.disciplineId === selectedDisc.id || b.disciplineId === 'geral'
    );
    const dGlossary = glossary.filter((g) => g.disciplineId === selectedDisc.id);
    const dFiles = libraryFiles.filter((f) => f.disciplineId === selectedDisc.id);
    const qCount = questionCounts[selectedDisc.id] || 0;

    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => {
            onSelectDiscipline(null);
            setActiveTab('modulos');
          }}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#087EA4] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Voltar à Matriz Curricular (9 disciplinas)
        </button>

        {/* Discipline Header */}
        <div className="bg-white rounded-lg border border-[#DCE3EC] overflow-hidden grid lg:grid-cols-12">
          <div className="lg:col-span-8 p-6 sm:p-7 flex flex-col justify-between gap-5">
            <div>
              <div className="text-xs text-slate-500 tabular-nums">
                Disciplina {String(selectedDisc.order).padStart(2, '0')} · {selectedDisc.code} · {selectedDisc.hours} horas · {dModules.length} módulos/unidades
              </div>
              <h1 className="font-display text-2xl font-bold text-[#0A2540] mt-1">
                {selectedDisc.title}
              </h1>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">{selectedDisc.summary}</p>
              <div className="text-xs text-slate-500 mt-3">
                Docente de referência: <strong className="text-[#0A2540]">{selectedDisc.professor}</strong>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                <span className="text-slate-600">
                  Progresso: <strong className="text-[#0A2540]">{dStats.pct}%</strong> ({dStats.done}/{dStats.total} aulas)
                </span>
                <span className="text-slate-600">
                  Melhor nota:{' '}
                  <strong className={dStats.bestGrade !== null && dStats.bestGrade >= settings.passingGrade ? 'text-emerald-700' : 'text-[#0A2540]'}>
                    {dStats.bestGrade !== null ? `${dStats.bestGrade.toFixed(1)} / 10,0` : 'Ainda não avaliada'}
                  </strong>
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-[#E8EEF5] overflow-hidden">
                <div className="h-full bg-[#087EA4]" style={{ width: `${dStats.pct}%` }} />
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  disabled={exportingApostila}
                  onClick={async () => {
                    if (exportingApostila) return;
                    setExportingApostila(true);
                    try {
                      await exportApostilaPdf(selectedDisc, dModules, dLessons, dBib, settings);
                    } finally {
                      setExportingApostila(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#0A2540] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#103558] whitespace-nowrap disabled:opacity-60"
                >
                  <Download className="w-3.5 h-3.5" />
                  {exportingApostila ? 'Gerando apostila PDF...' : 'Exportar apostila PDF'}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenExam(selectedDisc.id)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#087EA4] px-3.5 py-2 text-xs font-semibold text-[#087EA4] hover:bg-[#087EA4]/5 whitespace-nowrap"
                >
                  <FileCheck2 className="w-3.5 h-3.5" />
                  Prova & exercícios ({qCount} questões)
                </button>
                {selectedDisc.recommendedSimulators[0] && (
                  <button
                    type="button"
                    onClick={() => onOpenSimulator(selectedDisc.recommendedSimulators[0])}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#DCE3EC] bg-[#F6F8FB] px-3.5 py-2 text-xs font-medium text-[#0A2540] hover:border-[#087EA4] whitespace-nowrap"
                  >
                    <Calculator className="w-3.5 h-3.5 text-[#087EA4]" />
                    Abrir simulador
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="lg:col-span-4 bg-[#0A2540] relative min-h-[210px]">
            <ResilientImage
              src={selectedDisc.imageUrl}
              alt={selectedDisc.imageCaption}
              fallbackTitle={selectedDisc.shortTitle}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-3 text-[11px] text-white/90">
              {selectedDisc.imageCaption}
            </div>
          </div>
        </div>

        {/* Discipline Internal Tabs */}
        <div className="flex flex-wrap gap-1 p-1 bg-[#E9EFF6] rounded-lg w-fit">
          {[
            { id: 'modulos' as DiscTab, label: 'Módulos e Aulas' },
            { id: 'ementa' as DiscTab, label: 'Ementa, Objetivos e Caso' },
            { id: 'materiais' as DiscTab, label: `Materiais, FDS e Lab (${dFiles.length})` },
            { id: 'glossario' as DiscTab, label: `Bibliografia e Glossário (${dBib.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                activeTab === t.id ? 'bg-white text-[#0A2540] shadow-sm' : 'text-slate-600 hover:text-[#0A2540]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Tab: Módulos e Aulas */}
        {activeTab === 'modulos' && (
          <div className="space-y-4">
            {dModules.map((mod) => {
              const modLessons = dLessons
                .filter((l) => l.moduleId === mod.id)
                .sort((a, b) => a.order - b.order);
              return (
                <div key={mod.id} className="bg-white rounded-lg border border-[#DCE3EC] overflow-hidden">
                  <div className="px-6 py-4 bg-[#F6F8FB] border-b border-[#DCE3EC] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-[#087EA4] tabular-nums">
                        {mod.code} · {mod.hours} horas
                      </div>
                      <h2 className="font-display text-base font-bold text-[#0A2540]">{mod.title}</h2>
                      <p className="text-xs text-slate-600 mt-0.5">{mod.description}</p>
                    </div>
                  </div>
                  <div className="divide-y divide-[#EDF1F6]">
                    {modLessons.length === 0 ? (
                      <div className="px-6 py-4 text-xs text-slate-500">
                        Nenhuma aula cadastrada neste módulo. Administradores podem adicionar aulas no Painel Administrativo.
                      </div>
                    ) : (
                      modLessons.map((les) => {
                        const lp = userProgMap.get(les.id);
                        return (
                          <div
                            key={les.id}
                            className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#F9FBFD] transition-colors"
                          >
                            <div className="flex items-start gap-3 min-w-0">
                              {lp?.completed ? (
                                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                              ) : (
                                <PlayCircle className="w-5 h-5 text-[#087EA4] shrink-0 mt-0.5" />
                              )}
                              <div className="min-w-0">
                                <div className="font-medium text-sm text-[#0A2540]">{les.title}</div>
                                <div className="text-xs text-slate-500 tabular-nums mt-0.5">
                                  {les.durationMinutes} min · Vídeo {les.videoDurationLabel} · {les.slides.length} slides · {les.formulas.length} equações · {les.claimType}
                                  {lp && !lp.completed && lp.percentComplete > 0 ? ` · Retomar (${lp.percentComplete}%)` : ''}
                                  {lp?.completed ? ' · Concluída' : ''}
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => onOpenLesson(les)}
                              className="px-3.5 py-1.5 rounded-md border border-[#DCE3EC] bg-white text-xs font-semibold text-[#0A2540] hover:border-[#087EA4] hover:text-[#087EA4] transition-colors whitespace-nowrap shrink-0"
                            >
                              {lp?.completed ? 'Revisar aula' : lp && lp.percentComplete > 0 ? 'Retomar aula' : 'Iniciar aula'}
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Tab: Ementa, Objetivos e Estudo de Caso */}
        {activeTab === 'ementa' && (
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white rounded-lg border border-[#DCE3EC] p-6 space-y-5 text-sm text-slate-700 leading-relaxed">
              <div>
                <h2 className="font-display text-base font-bold text-[#0A2540]">Ementa</h2>
                <p className="mt-1.5">{selectedDisc.ementa}</p>
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-[#0A2540]">Objetivo Geral</h2>
                <p className="mt-1.5">{selectedDisc.generalObjective}</p>
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-[#0A2540]">Objetivos Específicos</h2>
                <ul className="mt-1.5 space-y-1.5 list-disc pl-5">
                  {selectedDisc.specificObjectives.map((o) => (
                    <li key={o}>{o}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-[#0A2540]">Competências Desenvolvidas</h2>
                <ul className="mt-1.5 space-y-1.5 list-disc pl-5">
                  {selectedDisc.competencies.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="lg:col-span-5 space-y-5">
              <div className="bg-white rounded-lg border border-[#DCE3EC] p-6">
                <h2 className="font-display text-base font-bold text-[#0A2540]">Conteúdo Programático</h2>
                <ol className="mt-2.5 space-y-1.5 text-xs text-slate-700 list-decimal pl-5">
                  {selectedDisc.syllabus.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ol>
              </div>
              <div className="bg-white rounded-lg border border-[#DCE3EC] p-6 space-y-2.5">
                <div className="text-xs font-semibold text-[#087EA4]">Estudo de Caso Integrador · Exemplo didático</div>
                <h3 className="font-display text-base font-bold text-[#0A2540]">
                  {selectedDisc.caseStudyTitle}
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">{selectedDisc.caseStudySummary}</p>
                <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4 pt-1">
                  {selectedDisc.caseStudyAnalysis.map((a) => (
                    <li key={a}>{a}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* Tab: Materiais, FDS e Simuladores */}
        {activeTab === 'materiais' && (
          <div className="space-y-6">
            <div className="bg-white rounded-lg border border-[#DCE3EC] p-6">
              <h2 className="font-display text-base font-bold text-[#0A2540] mb-3">
                Simuladores Recomendados (EPCID Engineering Lab)
              </h2>
              <div className="flex flex-wrap gap-2.5">
                {selectedDisc.recommendedSimulators.map((toolId) => (
                  <button
                    key={toolId}
                    type="button"
                    onClick={() => onOpenSimulator(toolId)}
                    className="inline-flex items-center gap-2 rounded-md border border-[#DCE3EC] bg-[#F6F8FB] px-3.5 py-2 text-xs font-semibold text-[#0A2540] hover:border-[#087EA4] hover:text-[#087EA4]"
                  >
                    <Calculator className="w-3.5 h-3.5 text-[#087EA4]" />
                    {SIM_LABELS[toolId] || toolId}
                  </button>
                ))}
              </div>
            </div>

            {selectedDisc.fdsExampleCode && (
              <div className="bg-white rounded-lg border border-[#DCE3EC] overflow-hidden">
                <div className="px-6 py-4 bg-[#F6F8FB] border-b border-[#DCE3EC] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <FileCode2 className="w-4 h-4 text-[#087EA4]" />
                    <div>
                      <h3 className="font-display text-sm font-bold text-[#0A2540]">
                        Atividade Guiada FDS / Smokeview — {selectedDisc.fdsExampleTitle}
                      </h3>
                      <p className="text-xs text-slate-500">
                        O navegador não executa o solver FDS Fortran/MPI; baixe o script para rodar localmente no FDS 6.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile(
                        selectedDisc.fdsExampleTitle || 'exemplo_epcid.fds',
                        selectedDisc.fdsExampleCode!
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#0A2540] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#103558]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Baixar .fds
                  </button>
                </div>
                <pre className="p-5 bg-[#06182A] text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed">
                  {selectedDisc.fdsExampleCode}
                </pre>
              </div>
            )}

            <div className="bg-white rounded-lg border border-[#DCE3EC] p-6">
              <h2 className="font-display text-base font-bold text-[#0A2540] mb-3">
                Arquivos da Disciplina na Biblioteca Offline
              </h2>
              {dFiles.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Nenhum arquivo específico vinculado além da apostila PDF. Adicione PDFs, vídeos MP4, áudios MP3 ou planilhas na aba <strong>Biblioteca Técnica</strong>.
                </p>
              ) : (
                <div className="divide-y divide-[#EDF1F6]">
                  {dFiles.map((f) => (
                    <div key={f.id} className="py-3 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#0A2540] truncate">{f.title}</div>
                        <div className="text-xs text-slate-500">
                          {f.category} · {f.fileName} · {(f.sizeBytes / 1024).toFixed(0)} KB
                        </div>
                      </div>
                      {f.textContent ? (
                        <button
                          type="button"
                          onClick={() => downloadTextFile(f.fileName, f.textContent!)}
                          className="text-xs font-semibold text-[#087EA4] hover:underline whitespace-nowrap"
                        >
                          Baixar
                        </button>
                      ) : f.blob ? (
                        <button
                          type="button"
                          onClick={() => {
                            const url = URL.createObjectURL(f.blob!);
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = f.fileName;
                            a.click();
                            URL.revokeObjectURL(url);
                          }}
                          className="text-xs font-semibold text-[#087EA4] hover:underline whitespace-nowrap"
                        >
                          Baixar
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">Embutido</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab: Bibliografia & Glossário */}
        {activeTab === 'glossario' && (
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-lg border border-[#DCE3EC] p-6">
              <div className="flex items-center gap-2 mb-3">
                <BookOpen className="w-4 h-4 text-[#087EA4]" />
                <h2 className="font-display text-base font-bold text-[#0A2540]">
                  Bibliografia Básica, Complementar e Normas
                </h2>
              </div>
              <div className="divide-y divide-[#EDF1F6] text-xs">
                {dBib.map((b) => (
                  <div key={b.id} className="py-3 space-y-1">
                    <div className="text-slate-500">
                      {b.type === 'basica' ? 'Básica' : b.type === 'norma' ? 'Norma de referência' : 'Complementar'} ·{' '}
                      <span className={b.status === 'verificada' ? 'text-emerald-700' : 'text-amber-700'}>
                        {b.status === 'verificada' ? 'Referência verificada' : 'Pendente de conferência com PPC'}
                      </span>
                    </div>
                    <div className="text-[#0A2540] leading-relaxed">
                      <strong>{b.authors}</strong>. <em>{b.title}</em>. {b.editionOrCode}. {b.publisherOrBody}, {b.year}.
                    </div>
                    {b.notes && <div className="text-slate-500">{b.notes}</div>}
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-lg border border-[#DCE3EC] p-6">
              <div className="flex items-center gap-2 mb-3">
                <FileText className="w-4 h-4 text-[#087EA4]" />
                <h2 className="font-display text-base font-bold text-[#0A2540]">
                  Glossário Técnico Bilíngue (PT / EN)
                </h2>
              </div>
              {dGlossary.length === 0 ? (
                <p className="text-xs text-slate-500">Consulte o glossário completo na Biblioteca Técnica.</p>
              ) : (
                <div className="divide-y divide-[#EDF1F6] text-xs">
                  {dGlossary.map((g) => (
                    <div key={g.id} className="py-3">
                      <div className="font-semibold text-[#0A2540]">
                        {g.termPt} {g.symbol ? <span className="font-mono text-[#087EA4]">({g.symbol})</span> : null}
                      </div>
                      <div className="text-slate-500 italic">
                        {g.termEn}{g.units ? ` · Unidade: ${g.units}` : ''}
                      </div>
                      <p className="text-slate-700 mt-1 leading-relaxed">{g.definition}</p>
                      <div className="text-[11px] text-slate-400 mt-0.5">Fonte: {g.source}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Matrix Overview of all 9 disciplines
  const filtered = sortedDisciplines.filter(
    (d) =>
      d.title.toLowerCase().includes(search.toLowerCase()) ||
      d.code.toLowerCase().includes(search.toLowerCase()) ||
      d.summary.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-xs text-slate-500 tabular-nums">
            Matriz Curricular Obrigatória · {disciplines.length} disciplinas · {disciplines.reduce((s, d) => s + d.hours, 0)} horas totais
          </div>
          <h1 className="font-display text-2xl font-bold text-[#0A2540] mt-0.5">
            Ambiente de Disciplinas
          </h1>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrar por tema ou código..."
            className="w-full h-9 rounded-md border border-[#CBD5E1] bg-white pl-9 pr-3 text-xs text-[#0A2540]"
          />
        </div>
      </div>

      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
        {filtered.map((d) => {
          const st = getDiscStats(d.id);
          const mCount = modules.filter((m) => m.disciplineId === d.id).length;
          return (
            <article
              key={d.id}
              className="bg-white rounded-lg border border-[#DCE3EC] overflow-hidden flex flex-col justify-between hover:border-[#087EA4] transition-colors"
            >
              <div>
                <div className="h-32 bg-[#0A2540] relative overflow-hidden">
                  <ResilientImage
                    src={d.imageUrl}
                    alt={d.title}
                    fallbackTitle={d.shortTitle}
                    className="w-full h-full object-cover opacity-90"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0A2540]/85 via-[#0A2540]/20 to-transparent" />
                  <div className="absolute bottom-3 left-4 right-4 text-xs text-white/90 tabular-nums flex items-center justify-between">
                    <span className="font-mono font-semibold">{d.code}</span>
                    <span>{d.hours} h · {mCount} módulos</span>
                  </div>
                </div>
                <div className="p-5">
                  <h2 className="font-display text-base font-bold text-[#0A2540] leading-snug">
                    {String(d.order).padStart(2, '0')}. {d.title}
                  </h2>
                  <p className="text-xs text-slate-600 mt-2 leading-relaxed line-clamp-3">
                    {d.summary}
                  </p>
                </div>
              </div>

              <div className="px-5 pb-5 pt-3 border-t border-[#EDF1F6] space-y-3">
                <div className="flex items-center justify-between text-xs tabular-nums text-slate-600">
                  <span>Progresso: <strong className="text-[#0A2540]">{st.pct}%</strong></span>
                  <span>
                    Nota:{' '}
                    <strong className={st.bestGrade !== null && st.bestGrade >= settings.passingGrade ? 'text-emerald-700' : 'text-[#0A2540]'}>
                      {st.bestGrade !== null ? st.bestGrade.toFixed(1) : '—'}
                    </strong>
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#E8EEF5] overflow-hidden">
                  <div className="h-full bg-[#087EA4]" style={{ width: `${st.pct}%` }} />
                </div>
                <button
                  type="button"
                  onClick={() => onSelectDiscipline(d.id)}
                  className="w-full py-2 rounded-md bg-[#0A2540] text-xs font-semibold text-white hover:bg-[#103558] transition-colors"
                >
                  Acessar disciplina
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
