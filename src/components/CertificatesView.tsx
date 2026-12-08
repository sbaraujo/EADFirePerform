import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Download,
  FileCheck,
  Search,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { db, logAudit } from '../db/epcidDb';
import type {
  CertificateRecord,
  CourseSettings,
  Discipline,
  ExamAttempt,
  Lesson,
  LessonProgress,
  UserAccount,
} from '../types/epcid';
import { generateId, generateVerificationCode } from '../utils/crypto';
import { exportCertificatePdf } from '../utils/pdfGenerator';

interface CertificatesViewProps {
  currentUser: UserAccount;
  users: UserAccount[];
  disciplines: Discipline[];
  lessons: Lesson[];
  progress: LessonProgress[];
  attempts: ExamAttempt[];
  certificates: CertificateRecord[];
  settings: CourseSettings;
  onDataChanged: () => Promise<void>;
}

export const CertificatesView: React.FC<CertificatesViewProps> = ({
  currentUser,
  users,
  disciplines,
  lessons,
  progress,
  attempts,
  certificates,
  settings,
  onDataChanged,
}) => {
  const isAdmin = currentUser.role === 'admin';
  const [targetUserId, setTargetUserId] = useState(currentUser.id);
  const [allowOverride, setAllowOverride] = useState(false);
  const [lookupCode, setLookupCode] = useState('');
  const [lookupResult, setLookupResult] = useState<CertificateRecord | 'not_found' | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [downloadingCertId, setDownloadingCertId] = useState<string | null>(null);

  const targetUser = useMemo(
    () => (isAdmin ? users.find((u) => u.id === targetUserId) ?? currentUser : currentUser),
    [isAdmin, users, targetUserId, currentUser]
  );

  const summary = useMemo(() => {
    const sorted = [...disciplines].sort((a, b) => a.order - b.order);
    const uProg = progress.filter((p) => p.userId === targetUser.id);
    const uAtt = attempts.filter((a) => a.userId === targetUser.id && a.mode === 'discipline_exam');

    const details = sorted.map((d) => {
      const dLessons = lessons.filter((l) => l.disciplineId === d.id);
      const completed = uProg.filter((p) => p.disciplineId === d.id && p.completed).length;
      const freq = dLessons.length > 0 ? (completed / dLessons.length) * 100 : 0;
      const dExams = uAtt.filter((a) => a.disciplineId === d.id);
      const grade = dExams.length > 0 ? Math.max(...dExams.map((a) => a.manualScoreOverride ?? a.score)) : null;
      const okFreq = freq >= settings.minAttendancePercent;
      const okGrade = grade !== null && grade >= settings.passingGrade;
      return {
        code: d.code,
        title: d.shortTitle,
        freq,
        grade,
        ok: okFreq && okGrade,
      };
    });

    const graded = details.filter((d) => d.grade !== null);
    const avgGrade = graded.length > 0 ? graded.reduce((s, d) => s + (d.grade ?? 0), 0) / graded.length : 0;
    const avgFreq = details.reduce((s, d) => s + d.freq, 0) / Math.max(1, details.length);
    const allApproved = details.length > 0 && details.every((d) => d.ok);
    const approvedCount = details.filter((d) => d.ok).length;

    return { details, avgGrade, avgFreq, allApproved, approvedCount };
  }, [disciplines, lessons, progress, attempts, targetUser.id, settings]);

  const userCerts = useMemo(
    () =>
      certificates
        .filter((c) => isAdmin || c.userId === currentUser.id)
        .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt)),
    [certificates, isAdmin, currentUser.id]
  );

  const handleIssue = async (docType: 'certificado' | 'declaracao') => {
    if (docType === 'certificado' && !summary.allApproved && !(isAdmin && allowOverride)) {
      setFeedback(
        'Requisitos pendentes para emissão do certificado: conclua as 9 disciplinas com nota e frequência mínimas.'
      );
      return;
    }

    const now = new Date().toISOString();
    const code = await generateVerificationCode(
      `${targetUser.id}|${targetUser.registrationCode}|${docType}|${now}|${summary.avgGrade.toFixed(2)}`
    );

    const record: CertificateRecord = {
      id: generateId('cert'),
      verificationCode: code,
      userId: targetUser.id,
      studentName: targetUser.name,
      registrationCode: targetUser.registrationCode,
      documentType: docType,
      courseName: settings.courseSubtitle || settings.courseTitle,
      totalHours: settings.totalHours,
      averageGrade: Number(summary.avgGrade.toFixed(2)),
      attendancePercent: Number(summary.avgFreq.toFixed(1)),
      authorizedBy: currentUser.role === 'admin' ? currentUser.name : 'Sistema Automático (Critérios Cumpridos)',
      authorizedOverride: docType === 'certificado' && !summary.allApproved && isAdmin && allowOverride,
      issuedAt: now,
      status: 'emitido',
    };

    await db.certificates.add(record);
    await logAudit(
      currentUser,
      `EMITIR_${docType.toUpperCase()}`,
      'certificate',
      record.id,
      `${record.studentName} · código ${record.verificationCode}${record.authorizedOverride ? ' (autorização especial admin)' : ''}`
    );
    await onDataChanged();
    await exportCertificatePdf(record, settings);
    setFeedback(
      `${docType === 'certificado' ? 'Certificado' : 'Declaração'} emitido(a) com código ${record.verificationCode} e PDF baixado.`
    );
  };

  const handleToggleRevoke = async (cert: CertificateRecord) => {
    const nextStatus = cert.status === 'emitido' ? 'revogado' : 'emitido';
    await db.certificates.update(cert.id, { status: nextStatus });
    await logAudit(currentUser, 'ALTERAR_STATUS_CERTIFICADO', 'certificate', cert.id, `${cert.verificationCode} → ${nextStatus}`);
    await onDataChanged();
  };

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = lookupCode.trim().toUpperCase();
    if (!clean) return;
    const found = certificates.find((c) => c.verificationCode.toUpperCase() === clean);
    setLookupResult(found ?? 'not_found');
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#DCE3EC] pb-4">
        <p className="text-xs font-medium text-[#087EA4]">
          Ambiente 12 · Emissão offline em PDF · Verificação local SHA-256
        </p>
        <h1 className="font-display text-2xl font-bold text-[#0A2540] mt-0.5">
          Certificados, Declarações e Autenticação Local
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Acompanhe os requisitos de conclusão dos 360 horas, emita declarações parciais ou certificado final e valide códigos localmente.
        </p>
      </div>

      {/* Mandatory Legal Disclaimer */}
      <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
        <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <div>
          <strong className="block mb-0.5">Nota Legal Obrigatória — Certificação Lato Sensu</strong>
          {settings.accreditationDisclaimer}
        </div>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {feedback}
        </div>
      )}

      {/* Eligibility & Issue Box */}
      <div className="rounded-lg border border-[#DCE3EC] bg-white p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE3EC] pb-3">
          <h2 className="font-display text-base font-semibold text-[#0A2540] flex items-center gap-2">
            <Award className="w-4 h-4 text-[#087EA4]" />
            Verificação de elegibilidade — {targetUser.name}
          </h2>
          {isAdmin && (
            <select
              value={targetUserId}
              onChange={(e) => {
                setTargetUserId(e.target.value);
                setAllowOverride(false);
              }}
              className="rounded-md border border-[#DCE3EC] bg-white px-3 py-1.5 text-xs text-[#0A2540]"
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.registrationCode})
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-lg border border-[#DCE3EC] bg-[#F6F8FB] p-3.5">
            <div className="text-xs text-slate-500">Disciplinas concluídas (critérios plenos)</div>
            <div className="font-mono text-2xl font-bold text-[#0A2540] tabular-nums mt-1">
              {summary.approvedCount} / {summary.details.length}
            </div>
          </div>
          <div className="rounded-lg border border-[#DCE3EC] bg-[#F6F8FB] p-3.5">
            <div className="text-xs text-slate-500">Média global das avaliações</div>
            <div className="font-mono text-2xl font-bold text-[#087EA4] tabular-nums mt-1">
              {summary.avgGrade.toFixed(2)} / 10
            </div>
            <div className="text-[11px] text-slate-500">Mínimo por disciplina: {settings.passingGrade.toFixed(1)}</div>
          </div>
          <div className="rounded-lg border border-[#DCE3EC] bg-[#F6F8FB] p-3.5">
            <div className="text-xs text-slate-500">Frequência / conclusão média</div>
            <div className="font-mono text-2xl font-bold text-[#0A2540] tabular-nums mt-1">
              {summary.avgFreq.toFixed(1)}%
            </div>
            <div className="text-[11px] text-slate-500">Mínimo por disciplina: {settings.minAttendancePercent}%</div>
          </div>
        </div>

        {/* Per-discipline compact checklist */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
          {summary.details.map((d) => (
            <div
              key={d.code}
              className={`flex items-center justify-between rounded-md border px-3 py-2 ${
                d.ok ? 'border-emerald-200 bg-emerald-50/60' : 'border-[#DCE3EC] bg-white'
              }`}
            >
              <div className="truncate pr-2">
                <span className="font-mono font-semibold text-[#0A2540] mr-1.5">{d.code}</span>
                <span className="text-slate-600">{d.title}</span>
              </div>
              <div className="flex items-center gap-1.5 font-mono text-[11px] shrink-0 tabular-nums">
                <span>{d.grade !== null ? d.grade.toFixed(1) : '--'}</span>
                <span className="text-slate-300">|</span>
                <span>{d.freq.toFixed(0)}%</span>
                {d.ok ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                ) : (
                  <XCircle className="w-3.5 h-3.5 text-slate-300" />
                )}
              </div>
            </div>
          ))}
        </div>

        {isAdmin && !summary.allApproved && (
          <label className="flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950 cursor-pointer">
            <input
              type="checkbox"
              checked={allowOverride}
              onChange={(e) => setAllowOverride(e.target.checked)}
            />
            <span>
              <strong>Autorização administrativa (override):</strong> emitir certificado excepcionalmente para fins de homologação/teste (ação registrada no log de auditoria).
            </span>
          </label>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#DCE3EC]">
          <button
            type="button"
            disabled={!summary.allApproved && !(isAdmin && allowOverride)}
            onClick={() => handleIssue('certificado')}
            className="inline-flex items-center gap-2 rounded-md bg-[#0A2540] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#103558] disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <FileCheck className="w-4 h-4 text-[#00B4D8]" />
            Emitir Certificado de Conclusão (PDF)
          </button>
          <button
            type="button"
            onClick={() => handleIssue('declaracao')}
            className="inline-flex items-center gap-2 rounded-md border border-[#DCE3EC] bg-white px-4 py-2.5 text-xs font-semibold text-[#0A2540] hover:bg-[#F6F8FB]"
          >
            <Download className="w-4 h-4 text-[#087EA4]" />
            Emitir Declaração Parcial de Participação (PDF)
          </button>
        </div>
      </div>

      {/* Local verification lookup */}
      <div className="rounded-lg border border-[#DCE3EC] bg-white p-5 space-y-3">
        <h2 className="font-display text-base font-semibold text-[#0A2540] flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#087EA4]" />
          Consulta local de código de verificação
        </h2>
        <form onSubmit={handleLookup} className="flex flex-wrap gap-2">
          <input
            type="text"
            value={lookupCode}
            onChange={(e) => setLookupCode(e.target.value)}
            placeholder="Ex.: EPCID-A1B2-C3D4-E5F6"
            className="flex-1 min-w-[220px] rounded-md border border-[#DCE3EC] bg-white px-3 py-2 font-mono text-xs text-[#0A2540] uppercase focus:border-[#087EA4] focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-md bg-[#087EA4] px-4 py-2 text-xs font-semibold text-white hover:bg-[#066888]"
          >
            <Search className="w-3.5 h-3.5" /> Verificar no banco local
          </button>
        </form>
        {lookupResult === 'not_found' && (
          <p className="text-xs text-rose-700">
            Código não encontrado nesta instância local do banco IndexedDB.
          </p>
        )}
        {lookupResult && lookupResult !== 'not_found' && (
          <div className={`rounded-md border p-3.5 text-xs space-y-1 ${lookupResult.status === 'emitido' ? 'border-emerald-200 bg-emerald-50 text-emerald-950' : 'border-rose-200 bg-rose-50 text-rose-950'}`}>
            <div className="font-semibold">
              {lookupResult.status === 'emitido' ? 'Documento válido neste banco local' : 'Documento REVOGADO'} · {lookupResult.verificationCode}
            </div>
            <div>
              Titular: <strong>{lookupResult.studentName}</strong> ({lookupResult.registrationCode}) · Tipo: {lookupResult.documentType.toUpperCase()}
            </div>
            <div>
              Média: {lookupResult.averageGrade.toFixed(2)} · Frequência: {lookupResult.attendancePercent.toFixed(1)}% · Emitido em {new Date(lookupResult.issuedAt).toLocaleString('pt-BR')}
            </div>
          </div>
        )}
      </div>

      {/* Issued history */}
      <div className="rounded-lg border border-[#DCE3EC] bg-white p-5 space-y-3">
        <h2 className="font-display text-base font-semibold text-[#0A2540]">
          Documentos emitidos ({userCerts.length})
        </h2>
        {userCerts.length === 0 ? (
          <p className="text-sm text-slate-500 py-5 text-center">
            Nenhum certificado ou declaração emitido nesta base local até o momento.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#DCE3EC] text-left text-slate-500">
                  <th className="py-2 pr-3 font-medium">Código</th>
                  <th className="py-2 pr-3 font-medium">Tipo</th>
                  <th className="py-2 pr-3 font-medium">Titular</th>
                  <th className="py-2 px-2 text-right font-medium">Média / Freq.</th>
                  <th className="py-2 px-2 font-medium">Status</th>
                  <th className="py-2 text-right font-medium">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE3EC]">
                {userCerts.map((c) => (
                  <tr key={c.id} className="hover:bg-[#F6F8FB]">
                    <td className="py-2.5 pr-3 font-mono font-semibold text-[#0A2540] whitespace-nowrap">
                      {c.verificationCode}
                    </td>
                    <td className="py-2.5 pr-3 capitalize text-slate-700">
                      {c.documentType}{c.authorizedOverride ? ' (exceção)' : ''}
                    </td>
                    <td className="py-2.5 pr-3 text-[#0A2540]">{c.studentName}</td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-600">
                      {c.averageGrade.toFixed(1)} · {c.attendancePercent.toFixed(0)}%
                    </td>
                    <td className={`py-2.5 px-2 font-semibold ${c.status === 'emitido' ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {c.status === 'emitido' ? 'Emitido' : 'Revogado'}
                    </td>
                    <td className="py-2.5 text-right whitespace-nowrap space-x-3">
                      <button
                        type="button"
                        disabled={downloadingCertId === c.id}
                        onClick={async () => {
                          setDownloadingCertId(c.id);
                          try {
                            await exportCertificatePdf(c, settings);
                          } finally {
                            setDownloadingCertId(null);
                          }
                        }}
                        className="text-[#087EA4] font-semibold hover:underline disabled:opacity-55"
                      >
                        {downloadingCertId === c.id ? 'Gerando...' : 'Baixar PDF'}
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => handleToggleRevoke(c)}
                          className="text-slate-500 hover:text-rose-700 hover:underline"
                        >
                          {c.status === 'emitido' ? 'Revogar' : 'Reativar'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
