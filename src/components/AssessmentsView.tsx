import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  Play,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { db, logAudit } from '../db/epcidDb';
import type {
  CourseSettings,
  Discipline,
  ExamAnswerRecord,
  ExamAttempt,
  ExamMode,
  Question,
  UserAccount,
} from '../types/epcid';
import { generateId } from '../utils/crypto';
import { exportExamReportPdf } from '../utils/pdfGenerator';

interface AssessmentsViewProps {
  currentUser: UserAccount;
  disciplines: Discipline[];
  questions: Question[];
  attempts: ExamAttempt[];
  settings: CourseSettings;
  initialDisciplineId?: string;
  onDataChanged: () => Promise<void>;
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const MODE_LABELS: Record<ExamMode, string> = {
  practice: 'Modo Prática (Feedback imediato)',
  discipline_exam: 'Avaliação da Disciplina (10 questões)',
  mock_exam: 'Simulado Geral (18 questões)',
  final_exam: 'Exame Final Integrado (27 questões)',
};

function evaluateQuestion(
  q: Question,
  draft: { option?: number; numeric?: string; matching?: Record<string, string> }
): ExamAnswerRecord {
  if (q.type === 'multiple_choice' || q.type === 'true_false') {
    const sel = draft.option;
    return {
      questionId: q.id,
      selectedOptionIndex: sel,
      isCorrect: sel !== undefined && sel === q.correctOptionIndex,
    };
  }
  if (q.type === 'numeric') {
    const parsed = Number((draft.numeric ?? '').replace(',', '.').trim());
    const target = q.correctNumericValue ?? 0;
    const rawTol = q.numericTolerance ?? 0.05;
    // Support both relative tolerance (<= 0.25 when target > 5) and absolute tolerance
    const allowedDiff = Math.abs(target) > 5 && rawTol <= 0.25 ? Math.abs(target) * rawTol : rawTol;
    const isOk =
      (draft.numeric ?? '').trim() !== '' &&
      Number.isFinite(parsed) &&
      Math.abs(parsed - target) <= Math.max(allowedDiff, 0.01);
    return {
      questionId: q.id,
      numericAnswer: Number.isFinite(parsed) ? parsed : undefined,
      isCorrect: isOk,
    };
  }
  // matching
  const pairs = q.matchingPairs ?? [];
  const ans = draft.matching ?? {};
  const allMatch = pairs.length > 0 && pairs.every((p) => ans[p.left] === p.right);
  return {
    questionId: q.id,
    matchingAnswer: ans,
    isCorrect: allMatch,
  };
}

export const AssessmentsView: React.FC<AssessmentsViewProps> = ({
  currentUser,
  disciplines,
  questions,
  attempts,
  settings,
  initialDisciplineId,
  onDataChanged,
}) => {
  const sortedDisciplines = useMemo(
    () => [...disciplines].sort((a, b) => a.order - b.order),
    [disciplines]
  );

  const [selectedDiscId, setSelectedDiscId] = useState<string>(
    initialDisciplineId && disciplines.some((d) => d.id === initialDisciplineId)
      ? initialDisciplineId
      : sortedDisciplines[0]?.id ?? 'disc-01'
  );
  const [selectedMode, setSelectedMode] = useState<ExamMode>('discipline_exam');
  const [practiceCount, setPracticeCount] = useState<number>(6);

  // Active exam runner state
  const [activeQuestions, setActiveQuestions] = useState<Question[] | null>(null);
  const [activeMode, setActiveMode] = useState<ExamMode>('discipline_exam');
  const [activeDiscId, setActiveDiscId] = useState<string>('disc-01');
  const [isRecoveryRun, setIsRecoveryRun] = useState(false);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [startedAtIso, setStartedAtIso] = useState('');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [drafts, setDrafts] = useState<
    Record<string, { option?: number; numeric?: string; matching?: Record<string, string> }>
  >({});
  const [checkedPracticeIds, setCheckedPracticeIds] = useState<Record<string, boolean>>({});
  const [shuffledRightMap, setShuffledRightMap] = useState<Record<string, string[]>>({});
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  // Review state (after submit or inspecting past attempt)
  const [reviewAttempt, setReviewAttempt] = useState<ExamAttempt | null>(null);

  useEffect(() => {
    if (initialDisciplineId && disciplines.some((d) => d.id === initialDisciplineId)) {
      setSelectedDiscId(initialDisciplineId);
    }
  }, [initialDisciplineId, disciplines]);

  useEffect(() => {
    if (!activeQuestions) return;
    const timer = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeQuestions]);

  const userAttempts = useMemo(
    () =>
      attempts
        .filter((a) => a.userId === currentUser.id)
        .sort((a, b) => b.finishedAt.localeCompare(a.finishedAt)),
    [attempts, currentUser.id]
  );

  const discStandardAttempts = (discId: string) =>
    userAttempts.filter((a) => a.disciplineId === discId && a.mode === 'discipline_exam' && !a.isRecovery);

  const discRecoveryAttempts = (discId: string) =>
    userAttempts.filter((a) => a.disciplineId === discId && a.mode === 'discipline_exam' && a.isRecovery);

  const discBestGrade = (discId: string): number | null => {
    const list = userAttempts.filter((a) => a.disciplineId === discId && a.mode === 'discipline_exam');
    if (list.length === 0) return null;
    return Math.max(...list.map((a) => a.manualScoreOverride ?? a.score));
  };

  const startSession = (mode: ExamMode, discId: string, forceRecovery = false) => {
    setStatusError(null);
    setReviewAttempt(null);
    setConfirmSubmit(false);

    let chosen: Question[] = [];
    let isRec = forceRecovery;

    if (mode === 'discipline_exam') {
      const stdCount = discStandardAttempts(discId).length;
      const best = discBestGrade(discId);
      if (stdCount >= settings.maxStandardAttempts && (best === null || best < settings.passingGrade)) {
        if (!settings.allowRecoveryExam) {
          setStatusError(
            `Limite de ${settings.maxStandardAttempts} tentativas atingido para esta disciplina e a recuperação está desabilitada.`
          );
          return;
        }
        isRec = true;
      }

      const pool = questions.filter((q) => q.disciplineId === discId);
      if (pool.length === 0) {
        setStatusError('Nenhuma questão cadastrada para esta disciplina.');
        return;
      }

      if (isRec) {
        // Prioritize topics previously missed
        const missedTopics = new Set(
          userAttempts
            .filter((a) => a.disciplineId === discId)
            .flatMap((a) => a.weakTopics)
        );
        const priority = shuffleArray(pool.filter((q) => missedTopics.has(q.topic)));
        const others = shuffleArray(pool.filter((q) => !missedTopics.has(q.topic)));
        chosen = [...priority, ...others].slice(0, Math.min(10, pool.length));
      } else {
        // Avoid repeating questions from most recent attempt when pool allows
        const prev = userAttempts.find((a) => a.disciplineId === discId && a.mode === 'discipline_exam');
        const prevIds = new Set(prev?.questionIds ?? []);
        const fresh = shuffleArray(pool.filter((q) => !prevIds.has(q.id)));
        const repeated = shuffleArray(pool.filter((q) => prevIds.has(q.id)));
        chosen = [...fresh, ...repeated].slice(0, Math.min(10, pool.length));
      }
    } else if (mode === 'practice') {
      const pool = questions.filter((q) => q.disciplineId === discId);
      chosen = shuffleArray(pool).slice(0, Math.min(practiceCount, pool.length));
    } else if (mode === 'mock_exam') {
      // 2 questions per discipline = 18
      for (const d of sortedDisciplines) {
        const pool = shuffleArray(questions.filter((q) => q.disciplineId === d.id));
        chosen.push(...pool.slice(0, 2));
      }
      chosen = shuffleArray(chosen);
    } else {
      // final_exam: 3 questions per discipline = 27
      for (const d of sortedDisciplines) {
        const pool = shuffleArray(questions.filter((q) => q.disciplineId === d.id));
        chosen.push(...pool.slice(0, 3));
      }
      chosen = shuffleArray(chosen);
    }

    if (chosen.length === 0) {
      setStatusError('Banco de questões insuficiente para iniciar esta modalidade.');
      return;
    }

    // Pre-shuffle right-side options for matching questions
    const rMap: Record<string, string[]> = {};
    for (const q of chosen) {
      if (q.type === 'matching' && q.matchingPairs) {
        rMap[q.id] = shuffleArray(q.matchingPairs.map((p) => p.right));
      }
    }

    setShuffledRightMap(rMap);
    setActiveQuestions(chosen);
    setActiveMode(mode);
    setActiveDiscId(mode === 'mock_exam' || mode === 'final_exam' ? 'geral' : discId);
    setIsRecoveryRun(isRec);
    setCurrentIdx(0);
    setDrafts({});
    setCheckedPracticeIds({});
    setStartedAtIso(new Date().toISOString());
    setElapsedSec(0);
  };

  const handleFinishSession = async () => {
    if (!activeQuestions) return;
    const answers: ExamAnswerRecord[] = activeQuestions.map((q) => evaluateQuestion(q, drafts[q.id] ?? {}));
    const correctCount = answers.filter((a) => a.isCorrect).length;
    const score = Number(((correctCount / activeQuestions.length) * 10).toFixed(2));
    const passed = score >= settings.passingGrade;

    const weakTopicSet = new Set<string>();
    answers.forEach((a, idx) => {
      if (!a.isCorrect) weakTopicSet.add(activeQuestions[idx].topic);
    });

    const prevCount = userAttempts.filter(
      (a) => a.disciplineId === activeDiscId && a.mode === activeMode
    ).length;

    const record: ExamAttempt = {
      id: generateId('att'),
      userId: currentUser.id,
      disciplineId: activeDiscId,
      mode: activeMode,
      attemptNumber: prevCount + 1,
      isRecovery: isRecoveryRun,
      questionIds: activeQuestions.map((q) => q.id),
      answers,
      score,
      passed,
      durationSeconds: Math.max(1, elapsedSec),
      startedAt: startedAtIso,
      finishedAt: new Date().toISOString(),
      weakTopics: Array.from(weakTopicSet),
    };

    await db.examAttempts.add(record);
    await logAudit(
      currentUser,
      'SUBMETER_AVALIACAO',
      'examAttempt',
      record.id,
      `${activeMode} (${activeDiscId}) · Nota ${score.toFixed(2)} · ${passed ? 'Aprovado' : 'Abaixo da média'}`
    );
    await onDataChanged();
    setActiveQuestions(null);
    setConfirmSubmit(false);
    setReviewAttempt(record);
  };

  const getDiscLabel = (discId: string) => {
    if (discId === 'geral') return 'Todas as 9 disciplinas (Integrado)';
    const d = disciplines.find((x) => x.id === discId);
    return d ? `${d.code} — ${d.shortTitle}` : discId;
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // RENDER: Active Exam Runner
  if (activeQuestions) {
    const q = activeQuestions[currentIdx];
    const draft = drafts[q.id] ?? {};
    const isPractice = activeMode === 'practice';
    const isChecked = isPractice && Boolean(checkedPracticeIds[q.id]);
    const evalNow = isChecked ? evaluateQuestion(q, draft) : null;

    const answeredCount = activeQuestions.filter((item) => {
      const d = drafts[item.id];
      if (!d) return false;
      if (item.type === 'multiple_choice' || item.type === 'true_false') return d.option !== undefined;
      if (item.type === 'numeric') return (d.numeric ?? '').trim() !== '';
      const pairs = item.matchingPairs ?? [];
      return pairs.length > 0 && pairs.every((p) => Boolean(d.matching?.[p.left]));
    }).length;

    return (
      <div className="space-y-5">
        {/* Runner Top Strip */}
        <div className="rounded-lg border border-[#DCE3EC] bg-white p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[#087EA4]">
              {MODE_LABELS[activeMode]} {isRecoveryRun ? '· Recuperação' : ''}
            </p>
            <h2 className="font-display text-lg font-bold text-[#0A2540]">
              {getDiscLabel(activeDiscId)}
            </h2>
          </div>
          <div className="flex items-center gap-4 text-xs font-mono text-[#0A2540] tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-[#087EA4]" />
              {formatTimer(elapsedSec)}
            </span>
            <span>
              Respondidas: <strong>{answeredCount}</strong>/{activeQuestions.length}
            </span>
            <button
              type="button"
              onClick={() => setActiveQuestions(null)}
              className="rounded-md border border-[#DCE3EC] px-2.5 py-1.5 font-sans text-xs text-slate-600 hover:bg-slate-50"
            >
              Sair sem salvar
            </button>
          </div>
        </div>

        {/* Question Navigator */}
        <div className="rounded-lg border border-[#DCE3EC] bg-white p-3 flex flex-wrap gap-1.5">
          {activeQuestions.map((item, idx) => {
            const d = drafts[item.id];
            const hasAns =
              item.type === 'numeric'
                ? Boolean((d?.numeric ?? '').trim())
                : item.type === 'matching'
                ? Boolean(item.matchingPairs?.every((p) => d?.matching?.[p.left]))
                : d?.option !== undefined;
            const active = idx === currentIdx;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setCurrentIdx(idx)}
                className={`w-8 h-8 rounded text-xs font-mono font-semibold tabular-nums transition-colors ${
                  active
                    ? 'bg-[#0A2540] text-white'
                    : hasAns
                    ? 'bg-[#087EA4]/15 text-[#0A2540] border border-[#087EA4]/40'
                    : 'bg-[#F6F8FB] text-slate-600 border border-[#DCE3EC] hover:bg-slate-100'
                }`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>

        {/* Question Card */}
        <div className="rounded-lg border border-[#DCE3EC] bg-white p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 border-b border-[#DCE3EC] pb-3">
            <span className="font-mono font-semibold text-[#0A2540]">
              Questão {currentIdx + 1} de {activeQuestions.length} · {q.code}
            </span>
            <span>
              {q.topic} · {q.difficulty} · {q.claimType}
            </span>
          </div>

          <p className="text-base text-[#0A2540] leading-relaxed font-medium">{q.statement}</p>

          {/* Multiple choice & True/False */}
          {(q.type === 'multiple_choice' || q.type === 'true_false') && q.options && (
            <div className="space-y-2.5">
              {q.options.map((opt, oIdx) => {
                const selected = draft.option === oIdx;
                let stateCls = 'border-[#DCE3EC] bg-white hover:bg-[#F6F8FB]';
                if (isChecked) {
                  if (oIdx === q.correctOptionIndex) stateCls = 'border-emerald-400 bg-emerald-50 text-emerald-950';
                  else if (selected) stateCls = 'border-rose-400 bg-rose-50 text-rose-950';
                } else if (selected) {
                  stateCls = 'border-[#087EA4] bg-[#087EA4]/10 text-[#0A2540]';
                }
                return (
                  <button
                    key={oIdx}
                    type="button"
                    disabled={isChecked}
                    onClick={() =>
                      setDrafts((prev) => ({ ...prev, [q.id]: { ...prev[q.id], option: oIdx } }))
                    }
                    className={`w-full text-left rounded-lg border px-4 py-3 text-sm transition-colors flex items-start gap-3 ${stateCls}`}
                  >
                    <span className="font-mono text-xs font-bold mt-0.5 text-[#087EA4] shrink-0">
                      {q.type === 'true_false' ? (oIdx === 0 ? 'V' : 'F') : String.fromCharCode(65 + oIdx)}.
                    </span>
                    <span>{opt}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Numeric */}
          {q.type === 'numeric' && (
            <div className="max-w-sm space-y-2">
              <label className="block text-xs font-medium text-slate-600">
                Informe o valor numérico calculado {q.numericUnit ? `(${q.numericUnit})` : ''}
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  inputMode="decimal"
                  disabled={isChecked}
                  value={draft.numeric ?? ''}
                  onChange={(e) =>
                    setDrafts((prev) => ({ ...prev, [q.id]: { ...prev[q.id], numeric: e.target.value } }))
                  }
                  placeholder="Ex.: 125.4"
                  className="w-full rounded-md border border-[#DCE3EC] bg-white px-3.5 py-2.5 font-mono text-sm text-[#0A2540] tabular-nums focus:border-[#087EA4] focus:outline-none"
                />
                {q.numericUnit && (
                  <span className="font-mono text-xs text-slate-600 shrink-0">{q.numericUnit}</span>
                )}
              </div>
              <p className="text-[11px] text-slate-500">
                Aceita ponto ou vírgula como separador decimal. Tolerância de arredondamento aplicada automaticamente.
              </p>
            </div>
          )}

          {/* Matching */}
          {q.type === 'matching' && q.matchingPairs && (
            <div className="space-y-3">
              <p className="text-xs text-slate-500">Associe cada conceito da coluna esquerda ao item correspondente:</p>
              {q.matchingPairs.map((pair) => (
                <div
                  key={pair.left}
                  className="grid grid-cols-1 md:grid-cols-2 gap-3 items-center rounded-md border border-[#DCE3EC] bg-[#F6F8FB] p-3"
                >
                  <div className="text-sm font-medium text-[#0A2540]">{pair.left}</div>
                  <select
                    disabled={isChecked}
                    value={draft.matching?.[pair.left] ?? ''}
                    onChange={(e) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [q.id]: {
                          ...prev[q.id],
                          matching: { ...(prev[q.id]?.matching ?? {}), [pair.left]: e.target.value },
                        },
                      }))
                    }
                    className="rounded-md border border-[#DCE3EC] bg-white px-3 py-2 text-xs text-[#0A2540] focus:border-[#087EA4] focus:outline-none"
                  >
                    <option value="">Selecionar correspondência...</option>
                    {(shuffledRightMap[q.id] ?? (q.matchingPairs ?? []).map((p) => p.right)).map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          )}

          {/* Practice mode immediate feedback */}
          {isPractice && !isChecked && (
            <div>
              <button
                type="button"
                onClick={() => setCheckedPracticeIds((p) => ({ ...p, [q.id]: true }))}
                className="rounded-md bg-[#087EA4] px-4 py-2 text-xs font-semibold text-white hover:bg-[#066888]"
              >
                Conferir resposta agora
              </button>
            </div>
          )}

          {evalNow && (
            <div
              className={`rounded-lg border p-4 space-y-2 text-xs ${
                evalNow.isCorrect
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                  : 'border-rose-200 bg-rose-50 text-rose-950'
              }`}
            >
              <div className="font-semibold flex items-center gap-1.5 text-sm">
                {evalNow.isCorrect ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-700" /> Resposta correta
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4 text-rose-700" /> Resposta incorreta
                  </>
                )}
              </div>
              {q.type === 'numeric' && (
                <p className="font-mono">
                  Valor de referência: <strong>{q.correctNumericValue} {q.numericUnit}</strong>
                </p>
              )}
              <p><strong>Resolução comentada:</strong> {q.resolution}</p>
              <p><strong>Fundamentação técnica:</strong> {q.technicalBasis}</p>
              <p className="text-slate-600"><strong>Referência:</strong> {q.reference}</p>
            </div>
          )}

          {/* Navigation buttons */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#DCE3EC]">
            <button
              type="button"
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              className="rounded-md border border-[#DCE3EC] px-4 py-2 text-xs font-medium text-[#0A2540] hover:bg-[#F6F8FB] disabled:opacity-40"
            >
              Questão anterior
            </button>

            <div className="flex items-center gap-2">
              {currentIdx < activeQuestions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setCurrentIdx((i) => i + 1)}
                  className="rounded-md bg-[#0A2540] px-4 py-2 text-xs font-semibold text-white hover:bg-[#103558]"
                >
                  Próxima questão
                </button>
              ) : null}

              {!confirmSubmit ? (
                <button
                  type="button"
                  onClick={() => setConfirmSubmit(true)}
                  className="rounded-md bg-[#EA580C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#C2410C]"
                >
                  Finalizar e corrigir
                </button>
              ) : (
                <div className="flex items-center gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs">
                  <span className="text-amber-950 font-medium">
                    Confirmar envio ({answeredCount}/{activeQuestions.length})?
                  </span>
                  <button
                    type="button"
                    onClick={handleFinishSession}
                    className="rounded bg-[#0A2540] px-2.5 py-1 font-semibold text-white hover:bg-[#103558]"
                  >
                    Sim, corrigir
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmSubmit(false)}
                    className="text-slate-600 hover:underline"
                  >
                    Cancelar
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // RENDER: Post-Exam / Attempt Review Screen
  if (reviewAttempt) {
    const finalScore = reviewAttempt.manualScoreOverride ?? reviewAttempt.score;
    const passed = finalScore >= settings.passingGrade;
    const correctCount = reviewAttempt.answers.filter((a) => a.isCorrect).length;

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE3EC] pb-4">
          <div>
            <p className="text-xs font-medium text-[#087EA4]">
              Resultado da Avaliação · {MODE_LABELS[reviewAttempt.mode]} · Tentativa #{reviewAttempt.attemptNumber}
              {reviewAttempt.isRecovery ? ' (Recuperação)' : ''}
            </p>
            <h1 className="font-display text-2xl font-bold text-[#0A2540] mt-0.5">
              {getDiscLabel(reviewAttempt.disciplineId)}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                exportExamReportPdf(
                  reviewAttempt,
                  getDiscLabel(reviewAttempt.disciplineId),
                  questions,
                  currentUser.name,
                  settings
                )
              }
              className="inline-flex items-center gap-1.5 rounded-md bg-[#0A2540] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#103558]"
            >
              <Download className="w-3.5 h-3.5" /> Exportar relatório PDF
            </button>
            <button
              type="button"
              onClick={() => setReviewAttempt(null)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#DCE3EC] bg-white px-3.5 py-2 text-xs font-semibold text-[#0A2540] hover:bg-[#F6F8FB]"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Voltar às avaliações
            </button>
          </div>
        </div>

        {/* Summary KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className={`rounded-lg border p-4 ${passed ? 'border-emerald-200 bg-emerald-50' : 'border-rose-200 bg-rose-50'}`}>
            <div className="text-xs text-slate-600">Nota final (mín. {settings.passingGrade.toFixed(1)})</div>
            <div className={`font-mono text-3xl font-bold tabular-nums mt-1 ${passed ? 'text-emerald-800' : 'text-rose-800'}`}>
              {finalScore.toFixed(2)}
            </div>
            <div className={`text-xs font-semibold mt-1 ${passed ? 'text-emerald-800' : 'text-rose-800'}`}>
              {passed ? 'APROVADO' : 'ABAIXO DA MÉDIA'}
            </div>
          </div>
          <div className="rounded-lg border border-[#DCE3EC] bg-white p-4">
            <div className="text-xs text-slate-500">Acertos</div>
            <div className="font-mono text-2xl font-bold text-[#0A2540] tabular-nums mt-1">
              {correctCount} / {reviewAttempt.answers.length}
            </div>
            <div className="text-xs text-slate-500 mt-1 tabular-nums">
              {((correctCount / Math.max(1, reviewAttempt.answers.length)) * 100).toFixed(0)}% de aproveitamento
            </div>
          </div>
          <div className="rounded-lg border border-[#DCE3EC] bg-white p-4">
            <div className="text-xs text-slate-500">Tempo decorrido</div>
            <div className="font-mono text-2xl font-bold text-[#087EA4] tabular-nums mt-1">
              {formatTimer(reviewAttempt.durationSeconds)}
            </div>
          </div>
          <div className="rounded-lg border border-[#DCE3EC] bg-white p-4">
            <div className="text-xs text-slate-500">Registro local</div>
            <div className="font-mono text-sm font-semibold text-[#0A2540] mt-2 tabular-nums">
              {new Date(reviewAttempt.finishedAt).toLocaleString('pt-BR')}
            </div>
          </div>
        </div>

        {reviewAttempt.overrideReason && (
          <div className="rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-950">
            <strong>Ajuste de nota autorizado por {reviewAttempt.overrideBy}:</strong> nota original {reviewAttempt.score.toFixed(2)} ajustada para {finalScore.toFixed(2)}. Motivo: {reviewAttempt.overrideReason}
          </div>
        )}

        {reviewAttempt.weakTopics.length > 0 && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 space-y-1.5">
            <div className="text-xs font-semibold text-amber-950 flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-amber-700" />
              Recomendações de revisão (tópicos com erros nesta tentativa)
            </div>
            <p className="text-xs text-amber-900">
              {reviewAttempt.weakTopics.join(' · ')}
            </p>
          </div>
        )}

        {/* Question-by-question commented review */}
        <div className="space-y-3">
          <h2 className="font-display text-base font-semibold text-[#0A2540]">
            Resolução comentada questão a questão
          </h2>
          {reviewAttempt.answers.map((ans, idx) => {
            const q = questions.find((item) => item.id === ans.questionId);
            if (!q) return null;
            return (
              <div
                key={ans.questionId}
                className={`rounded-lg border p-4 space-y-2 text-xs ${
                  ans.isCorrect ? 'border-emerald-200 bg-white' : 'border-rose-200 bg-white'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#DCE3EC]">
                  <span className="font-mono font-semibold text-[#0A2540]">
                    Q{idx + 1} · {q.code} · {q.topic}
                  </span>
                  <span className={`font-semibold inline-flex items-center gap-1 ${ans.isCorrect ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {ans.isCorrect ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                    {ans.isCorrect ? 'Correta' : 'Incorreta'}
                  </span>
                </div>
                <p className="text-sm text-[#0A2540] font-medium">{q.statement}</p>
                {(q.type === 'multiple_choice' || q.type === 'true_false') && q.options && (
                  <p className="text-slate-700">
                    <strong>Sua resposta:</strong>{' '}
                    {ans.selectedOptionIndex !== undefined ? q.options[ans.selectedOptionIndex] : 'Em branco'} ·{' '}
                    <strong>Gabarito:</strong>{' '}
                    {q.correctOptionIndex !== undefined ? q.options[q.correctOptionIndex] : '--'}
                  </p>
                )}
                {q.type === 'numeric' && (
                  <p className="font-mono text-slate-700">
                    <strong>Sua resposta:</strong> {ans.numericAnswer ?? 'Em branco'} ·{' '}
                    <strong>Referência:</strong> {q.correctNumericValue} {q.numericUnit}
                  </p>
                )}
                {q.type === 'matching' && q.matchingPairs && (
                  <div className="text-slate-700 space-y-0.5">
                    {q.matchingPairs.map((p) => (
                      <div key={p.left}>
                        {p.left} → <strong>{p.right}</strong>{' '}
                        <span className="text-slate-500">(sua: {ans.matchingAnswer?.[p.left] || 'vazia'})</span>
                      </div>
                    ))}
                  </div>
                )}
                <div className="rounded bg-[#F6F8FB] border border-[#DCE3EC] p-3 space-y-1">
                  <p><strong>Resolução:</strong> {q.resolution}</p>
                  <p><strong>Fundamentação:</strong> {q.technicalBasis}</p>
                  <p className="text-slate-500"><strong>Referência:</strong> {q.reference}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // RENDER: Lobby
  return (
    <div className="space-y-6">
      <div className="border-b border-[#DCE3EC] pb-4">
        <p className="text-xs font-medium text-[#087EA4]">
          Ambiente 09 · Banco local com {questions.length} questões técnicas · Correção offline automática
        </p>
        <h1 className="font-display text-2xl font-bold text-[#0A2540] mt-0.5">
          Sistema de Avaliações e Simulados
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Critério de aprovação: nota mínima <strong>{settings.passingGrade.toFixed(1)}</strong> (0 a 10) · até {settings.maxStandardAttempts} tentativas regulares + recuperação dirigida por disciplina.
        </p>
      </div>

      {statusError && (
        <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {statusError}
        </div>
      )}

      {/* Launcher Card */}
      <div className="rounded-lg border border-[#DCE3EC] bg-white p-5 space-y-5">
        <h2 className="font-display text-base font-semibold text-[#0A2540] flex items-center gap-2">
          <ClipboardCheck className="w-4 h-4 text-[#087EA4]" />
          Iniciar nova atividade avaliativa
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {(
            [
              { id: 'discipline_exam', title: 'Prova da Disciplina', desc: '10 questões sorteadas sem repetição · gabarito após envio' },
              { id: 'practice', title: 'Modo Prática', desc: 'Treino com feedback imediato e resolução comentada' },
              { id: 'mock_exam', title: 'Simulado Geral', desc: '18 questões (2 por disciplina) · revisão integradora' },
              { id: 'final_exam', title: 'Exame Final', desc: '27 questões (3 por disciplina) · consolidação dos 360h' },
            ] as const
          ).map((m) => {
            const active = selectedMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedMode(m.id)}
                className={`text-left rounded-lg border p-3.5 transition-colors ${
                  active
                    ? 'border-[#0A2540] bg-[#0A2540] text-white'
                    : 'border-[#DCE3EC] bg-[#F6F8FB] text-[#0A2540] hover:bg-white'
                }`}
              >
                <div className="text-sm font-semibold">{m.title}</div>
                <div className={`text-xs mt-1 ${active ? 'text-white/80' : 'text-slate-600'}`}>{m.desc}</div>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-end gap-4 pt-2 border-t border-[#DCE3EC]">
          {(selectedMode === 'discipline_exam' || selectedMode === 'practice') && (
            <label className="text-xs text-slate-600 space-y-1 flex-1 min-w-[240px]">
              <span>Disciplina</span>
              <select
                value={selectedDiscId}
                onChange={(e) => setSelectedDiscId(e.target.value)}
                className="w-full rounded-md border border-[#DCE3EC] bg-white px-3 py-2 text-sm text-[#0A2540] focus:border-[#087EA4] focus:outline-none"
              >
                {sortedDisciplines.map((d) => {
                  const qLen = questions.filter((q) => q.disciplineId === d.id).length;
                  return (
                    <option key={d.id} value={d.id}>
                      {d.code} — {d.title} ({qLen} questões)
                    </option>
                  );
                })}
              </select>
            </label>
          )}

          {selectedMode === 'practice' && (
            <label className="text-xs text-slate-600 space-y-1 w-36">
              <span>Qtd. de questões</span>
              <select
                value={practiceCount}
                onChange={(e) => setPracticeCount(Number(e.target.value))}
                className="w-full rounded-md border border-[#DCE3EC] bg-white px-3 py-2 text-sm font-mono text-[#0A2540]"
              >
                {[4, 6, 10, 15, 20].map((n) => (
                  <option key={n} value={n}>{n} questões</option>
                ))}
              </select>
            </label>
          )}

          <button
            type="button"
            onClick={() => startSession(selectedMode, selectedDiscId)}
            className="inline-flex items-center gap-2 rounded-md bg-[#087EA4] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#066888] transition-colors whitespace-nowrap shrink-0"
          >
            <Play className="w-3.5 h-3.5" />
            Iniciar agora
          </button>
        </div>
      </div>

      {/* Status per Discipline */}
      <div className="rounded-lg border border-[#DCE3EC] bg-white p-5 space-y-3">
        <h2 className="font-display text-base font-semibold text-[#0A2540]">
          Situação avaliativa por disciplina (9 × 40 h)
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#DCE3EC] text-left text-slate-500">
                <th className="py-2 pr-3 font-medium">Disciplina</th>
                <th className="py-2 px-2 text-right font-medium">Banco</th>
                <th className="py-2 px-2 text-right font-medium">Tentativas</th>
                <th className="py-2 px-2 text-right font-medium">Melhor nota</th>
                <th className="py-2 px-2 font-medium">Situação</th>
                <th className="py-2 text-right font-medium">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE3EC]">
              {sortedDisciplines.map((d) => {
                const qLen = questions.filter((q) => q.disciplineId === d.id).length;
                const std = discStandardAttempts(d.id).length;
                const rec = discRecoveryAttempts(d.id).length;
                const best = discBestGrade(d.id);
                const passed = best !== null && best >= settings.passingGrade;
                const needRec = !passed && std >= settings.maxStandardAttempts;
                return (
                  <tr key={d.id} className="hover:bg-[#F6F8FB]">
                    <td className="py-2.5 pr-3">
                      <span className="font-mono font-semibold text-[#0A2540] mr-2">{d.code}</span>
                      <span className="text-slate-700">{d.shortTitle}</span>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-600">{qLen} q</td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-600">
                      {std}/{settings.maxStandardAttempts}{rec > 0 ? ` +${rec}R` : ''}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono font-semibold tabular-nums text-[#0A2540]">
                      {best !== null ? best.toFixed(1) : '--'}
                    </td>
                    <td className="py-2.5 px-2 font-medium">
                      {passed ? (
                        <span className="text-emerald-700">Aprovado</span>
                      ) : needRec ? (
                        <span className="text-amber-700">Recuperação</span>
                      ) : best !== null ? (
                        <span className="text-rose-700">Abaixo da média</span>
                      ) : (
                        <span className="text-slate-400">Não avaliada</span>
                      )}
                    </td>
                    <td className="py-2.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => startSession('discipline_exam', d.id, needRec)}
                        className="text-[#087EA4] font-semibold hover:underline"
                      >
                        {needRec ? 'Fazer recuperação' : passed ? 'Refazer prova' : 'Fazer prova'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Attempt History */}
      <div className="rounded-lg border border-[#DCE3EC] bg-white p-5 space-y-3">
        <h2 className="font-display text-base font-semibold text-[#0A2540]">
          Histórico de tentativas registradas ({userAttempts.length})
        </h2>
        {userAttempts.length === 0 ? (
          <p className="text-sm text-slate-500 py-6 text-center">
            Nenhuma tentativa concluída ainda. Seus resultados reais aparecerão aqui imediatamente após o envio.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#DCE3EC] text-left text-slate-500">
                  <th className="py-2 pr-3 font-medium">Data</th>
                  <th className="py-2 pr-3 font-medium">Modalidade</th>
                  <th className="py-2 pr-3 font-medium">Disciplina</th>
                  <th className="py-2 px-2 text-right font-medium">Nota</th>
                  <th className="py-2 px-2 font-medium">Resultado</th>
                  <th className="py-2 text-right font-medium">Revisão</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE3EC]">
                {userAttempts.map((att) => {
                  const sc = att.manualScoreOverride ?? att.score;
                  const ok = sc >= settings.passingGrade;
                  return (
                    <tr key={att.id} className="hover:bg-[#F6F8FB]">
                      <td className="py-2.5 pr-3 font-mono text-slate-500 whitespace-nowrap tabular-nums">
                        {new Date(att.finishedAt).toLocaleString('pt-BR')}
                      </td>
                      <td className="py-2.5 pr-3 text-[#0A2540] whitespace-nowrap">
                        {att.mode === 'practice'
                          ? 'Prática'
                          : att.mode === 'discipline_exam'
                          ? `Prova #${att.attemptNumber}${att.isRecovery ? ' (Rec.)' : ''}`
                          : att.mode === 'mock_exam'
                          ? 'Simulado'
                          : 'Exame Final'}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-700">{getDiscLabel(att.disciplineId)}</td>
                      <td className="py-2.5 px-2 text-right font-mono font-bold tabular-nums text-[#0A2540]">
                        {sc.toFixed(2)}
                      </td>
                      <td className={`py-2.5 px-2 font-medium ${ok ? 'text-emerald-700' : 'text-rose-700'}`}>
                        {ok ? 'Aprovado' : 'Revisar'}
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap space-x-3">
                        <button
                          type="button"
                          onClick={() => setReviewAttempt(att)}
                          className="text-[#087EA4] font-semibold hover:underline"
                        >
                          Ver resolução
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            exportExamReportPdf(
                              att,
                              getDiscLabel(att.disciplineId),
                              questions,
                              currentUser.name,
                              settings
                            )
                          }
                          className="text-slate-600 hover:text-[#0A2540] hover:underline"
                        >
                          PDF
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
