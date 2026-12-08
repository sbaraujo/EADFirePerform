import React, { useMemo } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Calculator,
  Clock,
  FileCheck2,
  PlayCircle,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  AppView,
  CourseSettings,
  Discipline,
  ExamAttempt,
  Lesson,
  LessonProgress,
  SavedSimulation,
  UserAccount,
} from '../types/epcid';

interface DashboardViewProps {
  user: UserAccount;
  settings: CourseSettings;
  disciplines: Discipline[];
  lessons: Lesson[];
  progress: LessonProgress[];
  attempts: ExamAttempt[];
  simulations: SavedSimulation[];
  onNavigate: (view: AppView) => void;
  onOpenDiscipline: (disciplineId: string) => void;
  onResumeLesson: (lesson: Lesson) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  user,
  settings,
  disciplines,
  lessons,
  progress,
  attempts,
  simulations,
  onNavigate,
  onOpenDiscipline,
  onResumeLesson,
}) => {
  const stats = useMemo(() => {
    const userProg = progress.filter((p) => p.userId === user.id);
    const userAttempts = attempts.filter((a) => a.userId === user.id);
    const completedLessons = userProg.filter((p) => p.completed).length;
    const totalLessons = lessons.length || 1;
    const overallPct = (completedLessons / totalLessons) * 100;
    const totalStudySeconds = userProg.reduce((s, p) => s + (p.studySeconds || 0), 0);
    const studyHours = totalStudySeconds / 3600;

    const perDisc = disciplines
      .slice()
      .sort((a, b) => a.order - b.order)
      .map((d) => {
        const dLessons = lessons.filter((l) => l.disciplineId === d.id);
        const dDone = userProg.filter((p) => p.disciplineId === d.id && p.completed).length;
        const pct = dLessons.length > 0 ? Math.round((dDone / dLessons.length) * 100) : 0;
        const dExams = userAttempts.filter(
          (a) => a.disciplineId === d.id && a.mode === 'discipline_exam'
        );
        const bestGrade =
          dExams.length > 0
            ? Math.max(...dExams.map((a) => a.manualScoreOverride ?? a.score))
            : null;
        return {
          id: d.id,
          code: d.code.replace('EPCID-', 'D'),
          fullCode: d.code,
          title: d.shortTitle,
          pct,
          bestGrade,
          gradeChart: bestGrade ?? 0,
          passed: bestGrade !== null && bestGrade >= settings.passingGrade && pct >= settings.minAttendancePercent,
          attemptsCount: dExams.length,
        };
      });

    const gradedDiscs = perDisc.filter((d) => d.bestGrade !== null);
    const averageGrade =
      gradedDiscs.length > 0
        ? gradedDiscs.reduce((s, d) => s + (d.bestGrade ?? 0), 0) / gradedDiscs.length
        : null;
    const pendingExams = perDisc.filter(
      (d) => d.bestGrade === null || d.bestGrade < settings.passingGrade
    );
    const approvedDiscs = perDisc.filter((d) => d.passed).length;

    const latestProg = userProg
      .slice()
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
    const resumeLesson =
      (latestProg && lessons.find((l) => l.id === latestProg.lessonId)) ||
      lessons.find((l) => l.disciplineId === 'disc-01') ||
      lessons[0];

    let academicStatus = 'Em andamento';
    if (approvedDiscs === disciplines.length && disciplines.length > 0) {
      academicStatus = 'Apto à certificação';
    } else if (userAttempts.some((a) => a.mode === 'discipline_exam' && (a.manualScoreOverride ?? a.score) < settings.passingGrade)) {
      academicStatus = 'Atenção · Revisão / Recuperação';
    }

    return {
      completedLessons,
      totalLessons,
      overallPct,
      studyHours,
      averageGrade,
      pendingExams,
      approvedDiscs,
      perDisc,
      resumeLesson,
      resumePct: latestProg?.percentComplete ?? 0,
      practiceCount: userAttempts.filter((a) => a.mode === 'practice').length,
      examCount: userAttempts.filter((a) => a.mode !== 'practice').length,
      academicStatus,
    };
  }, [user.id, progress, attempts, lessons, disciplines, settings.passingGrade, settings.minAttendancePercent]);

  const roleLabel =
    user.role === 'admin' ? 'Administrador' : user.role === 'tutor' ? 'Professor / Tutor' : 'Discente';

  return (
    <div className="space-y-6">
      {/* Header Identification Banner */}
      <div className="bg-white rounded-lg border border-[#DCE3EC] p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          {user.photoDataUrl ? (
            <img
              src={user.photoDataUrl}
              alt={user.name}
              className="w-14 h-14 rounded-lg object-cover border border-[#DCE3EC]"
            />
          ) : (
            <div className="w-14 h-14 rounded-lg bg-[#0A2540] text-white flex items-center justify-center font-display text-lg font-bold shrink-0">
              {user.name
                .split(' ')
                .slice(0, 2)
                .map((s) => s[0])
                .join('')
                .toUpperCase()}
            </div>
          )}
          <div>
            <div className="text-xs text-slate-500 tabular-nums">
              {roleLabel} · Matrícula {user.registrationCode} · Inscrição em{' '}
              {new Date(user.enrolledAt).toLocaleDateString('pt-BR')}
            </div>
            <h1 className="font-display text-2xl font-bold text-[#0A2540] mt-0.5">
              {user.name}
            </h1>
            <div className="text-xs text-slate-600 mt-1">
              Situação acadêmica:{' '}
              <strong className="text-[#087EA4]">{stats.academicStatus}</strong> ·{' '}
              {stats.approvedDiscs} de {disciplines.length} disciplinas concluídas com aprovação
            </div>
          </div>
        </div>

        {stats.resumeLesson && (
          <div className="rounded-lg bg-[#F6F8FB] border border-[#DCE3EC] p-4 flex flex-col sm:flex-row sm:items-center gap-4 lg:max-w-md w-full">
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-medium text-[#087EA4]">
                {stats.resumePct > 0 ? 'Retomar última aula' : 'Iniciar trilha de estudos'}
              </div>
              <div className="text-sm font-semibold text-[#0A2540] truncate mt-0.5">
                {stats.resumeLesson.title}
              </div>
              <div className="text-xs text-slate-500 tabular-nums mt-0.5">
                {stats.resumePct > 0 ? `${stats.resumePct}% registrado` : `${stats.resumeLesson.durationMinutes} min estimados`}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onResumeLesson(stats.resumeLesson!)}
              className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#0A2540] px-4 py-2 text-xs font-semibold text-white hover:bg-[#103558] transition-colors whitespace-nowrap shrink-0"
            >
              <PlayCircle className="w-4 h-4" />
              Abrir aula
            </button>
          </div>
        )}
      </div>

      {/* 4 Primary KPI Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
        <div className="bg-white rounded-lg border border-[#DCE3EC] p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Conclusão / Frequência</span>
            <TrendingUp className="w-4 h-4 text-[#087EA4]" />
          </div>
          <div className="font-display text-2xl font-bold text-[#0A2540] mt-2">
            {stats.overallPct.toFixed(0)}%
          </div>
          <div className="mt-2 h-1.5 w-full rounded-full bg-[#E8EEF5] overflow-hidden">
            <div
              className="h-full bg-[#087EA4] transition-all"
              style={{ width: `${Math.min(100, stats.overallPct)}%` }}
            />
          </div>
          <div className="text-[11px] text-slate-500 mt-1.5">
            {stats.completedLessons}/{stats.totalLessons} aulas · mín. {settings.minAttendancePercent}%
          </div>
        </div>

        <div className="bg-white rounded-lg border border-[#DCE3EC] p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Média das Avaliações</span>
            <Award className="w-4 h-4 text-[#087EA4]" />
          </div>
          <div className="font-display text-2xl font-bold text-[#0A2540] mt-2">
            {stats.averageGrade !== null ? stats.averageGrade.toFixed(1) : '—'}
          </div>
          <div className="text-[11px] text-slate-500 mt-3">
            Escala 0 a 10 · aprovação ≥ {settings.passingGrade.toFixed(1)}
          </div>
        </div>

        <div className="bg-white rounded-lg border border-[#DCE3EC] p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Horas Estudadas</span>
            <Clock className="w-4 h-4 text-[#087EA4]" />
          </div>
          <div className="font-display text-2xl font-bold text-[#0A2540] mt-2">
            {stats.studyHours.toFixed(1)} h
          </div>
          <div className="text-[11px] text-slate-500 mt-3">
            Registro automático local · CH total {settings.totalHours} h
          </div>
        </div>

        <div className="bg-white rounded-lg border border-[#DCE3EC] p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Atividades Realizadas</span>
            <FileCheck2 className="w-4 h-4 text-[#087EA4]" />
          </div>
          <div className="font-display text-2xl font-bold text-[#0A2540] mt-2">
            {stats.examCount + stats.practiceCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-3">
            {stats.examCount} provas · {stats.practiceCount} exercícios · {simulations.filter((s) => s.userId === user.id).length} simulações
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg border border-[#DCE3EC] p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#0A2540]">
                Progresso por Disciplina (%)
              </h2>
              <p className="text-xs text-slate-500">Meta de frequência mínima: {settings.minAttendancePercent}%</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('disciplines')}
              className="text-xs font-semibold text-[#087EA4] hover:underline whitespace-nowrap"
            >
              Ver todas
            </button>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.perDisc} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="code" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip
                  formatter={(v) => [`${v}%`, 'Concluído']}
                  labelFormatter={(l) => stats.perDisc.find((d) => d.code === l)?.title || String(l)}
                />
                <ReferenceLine y={settings.minAttendancePercent} stroke="#EA580C" strokeDasharray="4 4" />
                <Bar dataKey="pct" fill="#087EA4" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-lg border border-[#DCE3EC] p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#0A2540]">
                Melhor Nota por Disciplina (0–10)
              </h2>
              <p className="text-xs text-slate-500">Linha tracejada indica nota mínima de aprovação ({settings.passingGrade.toFixed(1)})</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('assessments')}
              className="text-xs font-semibold text-[#087EA4] hover:underline whitespace-nowrap"
            >
              Fazer prova
            </button>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.perDisc} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="code" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis domain={[0, 10]} tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip
                  formatter={(v) => [Number(v) > 0 ? Number(v).toFixed(1) : 'Sem avaliação', 'Melhor nota']}
                  labelFormatter={(l) => stats.perDisc.find((d) => d.code === l)?.title || String(l)}
                />
                <ReferenceLine y={settings.passingGrade} stroke="#059669" strokeDasharray="4 4" />
                <Bar dataKey="gradeChart" fill="#0A2540" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Discipline Quick Access Table & Shortcuts */}
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-lg border border-[#DCE3EC] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#DCE3EC] flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#0A2540]">
              Situação das 9 Disciplinas (360 h)
            </h2>
            <span className="text-xs text-slate-500 tabular-nums">
              {stats.pendingExams.length} avaliações pendentes
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm tabular-nums">
              <thead className="bg-[#F6F8FB] text-xs text-slate-600 border-b border-[#DCE3EC]">
                <tr>
                  <th className="px-5 py-2.5 font-semibold">Disciplina</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Progresso</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Nota</th>
                  <th className="px-5 py-2.5 font-semibold text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1F6]">
                {stats.perDisc.map((row) => (
                  <tr key={row.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-5 py-3">
                      <div className="font-medium text-[#0A2540]">{row.title}</div>
                      <div className="text-[11px] text-slate-500">{row.fullCode} · 40 h</div>
                    </td>
                    <td className="px-4 py-3 text-right text-xs text-slate-700">{row.pct}%</td>
                    <td className="px-4 py-3 text-right text-xs font-mono">
                      {row.bestGrade !== null ? (
                        <span className={row.bestGrade >= settings.passingGrade ? 'text-emerald-700 font-semibold' : 'text-[#C2410C] font-semibold'}>
                          {row.bestGrade.toFixed(1)}
                        </span>
                      ) : (
                        <span className="text-slate-400">Pendente</span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onOpenDiscipline(row.id)}
                        className="text-xs font-semibold text-[#087EA4] hover:underline whitespace-nowrap"
                      >
                        Estudar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-4">
          <div className="bg-white rounded-lg border border-[#DCE3EC] p-5">
            <h2 className="font-display text-base font-bold text-[#0A2540] mb-3">
              Atalhos Rápidos
            </h2>
            <div className="space-y-2">
              {[
                { label: 'EPCID Engineering Lab (18 ferramentas)', view: 'lab' as AppView, icon: Calculator },
                { label: 'Livro-Texto e Apostilas PDF', view: 'textbook' as AppView, icon: BookOpen },
                { label: 'Avaliações e Simulados (180 questões)', view: 'assessments' as AppView, icon: FileCheck2 },
                { label: 'Certificados e Histórico Escolar', view: 'certificates' as AppView, icon: Award },
              ].map((s) => (
                <button
                  key={s.view}
                  type="button"
                  onClick={() => onNavigate(s.view)}
                  className="w-full flex items-center justify-between gap-3 rounded-md border border-[#DCE3EC] px-3.5 py-2.5 text-left text-xs font-medium text-[#0A2540] hover:border-[#087EA4] hover:bg-[#F6F8FB] transition-colors"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <s.icon className="w-4 h-4 text-[#087EA4] shrink-0" />
                    <span className="truncate">{s.label}</span>
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-lg border border-[#DCE3EC] p-5">
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-display text-sm font-bold text-[#0A2540]">
                Simulações Salvas Localmente
              </h3>
              <span className="text-xs text-slate-500 tabular-nums">
                {simulations.filter((s) => s.userId === user.id).length}
              </span>
            </div>
            {simulations.filter((s) => s.userId === user.id).length === 0 ? (
              <p className="text-xs text-slate-500 leading-relaxed">
                Nenhuma simulação salva ainda. Execute qualquer calculadora no Engineering Lab e salve o cenário para acompanhá-lo aqui.
              </p>
            ) : (
              <ul className="divide-y divide-[#EDF1F6] text-xs">
                {simulations
                  .filter((s) => s.userId === user.id)
                  .slice(0, 4)
                  .map((sim) => (
                    <li key={sim.id} className="py-2">
                      <div className="font-medium text-[#0A2540] truncate">{sim.scenarioTitle}</div>
                      <div className="text-[11px] text-slate-500">
                        {sim.toolName} · {new Date(sim.createdAt).toLocaleDateString('pt-BR')}
                      </div>
                    </li>
                  ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
