import React, { useMemo } from 'react';
import { Award, Clock, Download, FileText } from 'lucide-react';
import type {
  CourseSettings,
  Discipline,
  ExamAttempt,
  Lesson,
  LessonProgress,
  SavedSimulation,
  UserAccount,
} from '../types/epcid';
import { generateVerificationCode } from '../utils/crypto';
import { exportAcademicDocumentPdf, type AcademicRowSummary } from '../utils/pdfGenerator';

interface AcademicHistoryViewProps {
  currentUser: UserAccount;
  disciplines: Discipline[];
  lessons: Lesson[];
  progress: LessonProgress[];
  attempts: ExamAttempt[];
  simulations: SavedSimulation[];
  settings: CourseSettings;
  onOpenDiscipline: (discId: string) => void;
}

export const AcademicHistoryView: React.FC<AcademicHistoryViewProps> = ({
  currentUser,
  disciplines,
  lessons,
  progress,
  attempts,
  simulations,
  settings,
  onOpenDiscipline,
}) => {
  const userProgress = useMemo(
    () => progress.filter((p) => p.userId === currentUser.id),
    [progress, currentUser.id]
  );

  const userAttempts = useMemo(
    () =>
      attempts
        .filter((a) => a.userId === currentUser.id)
        .sort((a, b) => b.finishedAt.localeCompare(a.finishedAt)),
    [attempts, currentUser.id]
  );

  const userSims = useMemo(
    () => simulations.filter((s) => s.userId === currentUser.id),
    [simulations, currentUser.id]
  );

  const rows: (AcademicRowSummary & { id: string; completedLessons: number; totalLessons: number })[] = useMemo(() => {
    return [...disciplines]
      .sort((a, b) => a.order - b.order)
      .map((d) => {
        const dLessons = lessons.filter((l) => l.disciplineId === d.id);
        const dProg = userProgress.filter((p) => p.disciplineId === d.id);
        const completedLessons = dProg.filter((p) => p.completed).length;
        const completionPercent = dLessons.length > 0 ? (completedLessons / dLessons.length) * 100 : 0;
        const studySeconds = dProg.reduce((s, p) => s + (p.studySeconds || 0), 0);
        const studyHours = studySeconds / 3600;

        const dExams = userAttempts.filter((a) => a.disciplineId === d.id && a.mode === 'discipline_exam');
        const bestGrade = dExams.length > 0 ? Math.max(...dExams.map((a) => a.manualScoreOverride ?? a.score)) : null;

        let status = 'Não iniciada';
        if (bestGrade !== null && bestGrade >= settings.passingGrade && completionPercent >= settings.minAttendancePercent) {
          status = 'Aprovado';
        } else if (bestGrade !== null && bestGrade < settings.passingGrade) {
          status = 'Recuperação';
        } else if (bestGrade !== null && bestGrade >= settings.passingGrade) {
          status = 'Nota ok · Freq. pendente';
        } else if (completedLessons > 0 || studySeconds > 0 || dExams.length > 0) {
          status = 'Em andamento';
        }

        return {
          id: d.id,
          code: d.code,
          title: d.title,
          hours: d.hours,
          completedLessons,
          totalLessons: dLessons.length,
          completionPercent,
          studyHours,
          bestGrade,
          attemptsCount: dExams.length,
          status,
        };
      });
  }, [disciplines, lessons, userProgress, userAttempts, settings]);

  const totals = useMemo(() => {
    const totalHours = rows.reduce((s, r) => s + r.hours, 0);
    const totalStudy = rows.reduce((s, r) => s + r.studyHours, 0);
    const avgFreq = rows.reduce((s, r) => s + r.completionPercent, 0) / Math.max(1, rows.length);
    const graded = rows.filter((r) => r.bestGrade !== null);
    const avgGrade = graded.length > 0 ? graded.reduce((s, r) => s + (r.bestGrade ?? 0), 0) / graded.length : null;
    const approvedCount = rows.filter((r) => r.status === 'Aprovado').length;
    return { totalHours, totalStudy, avgFreq, avgGrade, approvedCount };
  }, [rows]);

  const handleExport = async (kind: 'historico' | 'boletim' | 'frequencia' | 'atividades') => {
    const code = await generateVerificationCode(
      `${currentUser.registrationCode}|${kind}|${new Date().toISOString().slice(0, 10)}`
    );
    const extraNotes: string[] = [
      `Total de tentativas avaliativas registradas (incluindo prática/simulados): ${userAttempts.length}`,
      `Total de cenários salvos no EPCID Engineering Lab: ${userSims.length}`,
      ...userSims.slice(0, 8).map(
        (s) => `Simulação [${s.toolName}]: ${s.scenarioTitle} (${new Date(s.createdAt).toLocaleDateString('pt-BR')})`
      ),
    ];
    exportAcademicDocumentPdf(kind, currentUser, rows, settings, code, extraNotes);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-[#DCE3EC] pb-4">
        <div>
          <p className="text-xs font-medium text-[#087EA4]">
            Ambiente 10 · Registro acadêmico auditável · {currentUser.registrationCode}
          </p>
          <h1 className="font-display text-2xl font-bold text-[#0A2540] mt-0.5">
            Histórico Escolar, Notas e Frequência
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Todos os indicadores refletem exclusivamente aulas concluídas, tempo efetivo de estudo e avaliações gravadas no banco local.
          </p>
        </div>
      </div>

      {/* Export bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {(
          [
            { kind: 'historico', label: 'Histórico Escolar (PDF)' },
            { kind: 'boletim', label: 'Boletim de Notas (PDF)' },
            { kind: 'frequencia', label: 'Relatório de Frequência (PDF)' },
            { kind: 'atividades', label: 'Relatório de Atividades (PDF)' },
          ] as const
        ).map((btn) => (
          <button
            key={btn.kind}
            type="button"
            onClick={() => handleExport(btn.kind)}
            className="flex items-center justify-between gap-2 rounded-lg border border-[#DCE3EC] bg-white px-4 py-3 text-xs font-semibold text-[#0A2540] hover:bg-[#F0F4F8] transition-colors"
          >
            <span className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#087EA4] shrink-0" />
              {btn.label}
            </span>
            <Download className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          </button>
        ))}
      </div>

      {/* Consolidated metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-lg border border-[#DCE3EC] bg-white p-4">
          <div className="text-xs text-slate-500">Disciplinas aprovadas</div>
          <div className="font-mono text-2xl font-bold text-[#0A2540] tabular-nums mt-1">
            {totals.approvedCount} / {rows.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Meta: nota ≥ {settings.passingGrade.toFixed(1)} e freq. ≥ {settings.minAttendancePercent}%</div>
        </div>
        <div className="rounded-lg border border-[#DCE3EC] bg-white p-4">
          <div className="text-xs text-slate-500">Média das provas</div>
          <div className="font-mono text-2xl font-bold text-[#087EA4] tabular-nums mt-1">
            {totals.avgGrade !== null ? totals.avgGrade.toFixed(2) : '--'}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Escala 0,0 a 10,0</div>
        </div>
        <div className="rounded-lg border border-[#DCE3EC] bg-white p-4">
          <div className="text-xs text-slate-500">Frequência / conclusão média</div>
          <div className="font-mono text-2xl font-bold text-[#0A2540] tabular-nums mt-1">
            {totals.avgFreq.toFixed(1)}%
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Carga prevista: {totals.totalHours} h</div>
        </div>
        <div className="rounded-lg border border-[#DCE3EC] bg-white p-4">
          <div className="text-xs text-slate-500 flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-[#087EA4]" /> Tempo efetivo offline
          </div>
          <div className="font-mono text-2xl font-bold text-[#EA580C] tabular-nums mt-1">
            {totals.totalStudy.toFixed(2)} h
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">{userSims.length} simulações salvas</div>
        </div>
      </div>

      {/* Main 9-discipline transcript table */}
      <div className="rounded-lg border border-[#DCE3EC] bg-white p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-[#0A2540]">
            Matriz Curricular e Desempenho ({totals.totalHours} horas)
          </h2>
          <span className="text-xs text-slate-500">Clique na disciplina para abrir</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#DCE3EC] text-left text-slate-500">
                <th className="py-2 pr-3 font-medium">Código</th>
                <th className="py-2 pr-3 font-medium">Disciplina</th>
                <th className="py-2 px-2 text-right font-medium">CH</th>
                <th className="py-2 px-2 text-right font-medium">Aulas</th>
                <th className="py-2 px-2 text-right font-medium">Freq. %</th>
                <th className="py-2 px-2 text-right font-medium">Estudo</th>
                <th className="py-2 px-2 text-right font-medium">Provas</th>
                <th className="py-2 px-2 text-right font-medium">Melhor nota</th>
                <th className="py-2 pl-2 text-right font-medium">Situação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE3EC]">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-[#F6F8FB]">
                  <td className="py-3 pr-3 font-mono font-semibold text-[#0A2540] whitespace-nowrap">{r.code}</td>
                  <td className="py-3 pr-3">
                    <button
                      type="button"
                      onClick={() => onOpenDiscipline(r.id)}
                      className="text-left font-medium text-[#0A2540] hover:text-[#087EA4] hover:underline"
                    >
                      {r.title}
                    </button>
                  </td>
                  <td className="py-3 px-2 text-right font-mono tabular-nums text-slate-600">{r.hours}h</td>
                  <td className="py-3 px-2 text-right font-mono tabular-nums text-slate-600">
                    {r.completedLessons}/{r.totalLessons}
                  </td>
                  <td className="py-3 px-2 text-right font-mono tabular-nums text-[#0A2540]">
                    {r.completionPercent.toFixed(0)}%
                  </td>
                  <td className="py-3 px-2 text-right font-mono tabular-nums text-slate-600">
                    {r.studyHours.toFixed(2)}h
                  </td>
                  <td className="py-3 px-2 text-right font-mono tabular-nums text-slate-600">{r.attemptsCount}</td>
                  <td className="py-3 px-2 text-right font-mono font-bold tabular-nums text-[#0A2540]">
                    {r.bestGrade !== null ? r.bestGrade.toFixed(1) : '--'}
                  </td>
                  <td className="py-3 pl-2 text-right whitespace-nowrap font-semibold">
                    <span
                      className={
                        r.status === 'Aprovado'
                          ? 'text-emerald-700'
                          : r.status === 'Recuperação'
                          ? 'text-rose-700'
                          : r.status.startsWith('Nota ok')
                          ? 'text-amber-700'
                          : r.status === 'Em andamento'
                          ? 'text-[#087EA4]'
                          : 'text-slate-400'
                      }
                    >
                      {r.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Academic Disclaimer */}
      <div className="flex items-start gap-2.5 rounded-lg border border-[#DCE3EC] bg-white p-4 text-xs text-slate-600">
        <Award className="w-4 h-4 text-[#087EA4] shrink-0 mt-0.5" />
        <span>{settings.accreditationDisclaimer}</span>
      </div>
    </div>
  );
};
