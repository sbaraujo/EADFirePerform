import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ClipboardList,
  History,
  KeyRound,
  Plus,
  Save,
  Settings,
  Shield,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { db, logAudit } from '../db/epcidDb';
import type {
  AuditLogEntry,
  CourseModule,
  CourseSettings,
  DifficultyLevel,
  Discipline,
  ExamAttempt,
  Lesson,
  Question,
  QuestionType,
  UserAccount,
  UserRole,
} from '../types/epcid';
import { generateId, generateSalt, hashPassword } from '../utils/crypto';

interface AdminViewProps {
  currentUser: UserAccount;
  users: UserAccount[];
  disciplines: Discipline[];
  modules: CourseModule[];
  lessons: Lesson[];
  questions: Question[];
  attempts: ExamAttempt[];
  auditLog: AuditLogEntry[];
  settings: CourseSettings;
  onDataChanged: () => Promise<void>;
}

type AdminTab = 'users' | 'content' | 'questions' | 'grades' | 'settings' | 'audit';

export const AdminView: React.FC<AdminViewProps> = ({
  currentUser,
  users,
  disciplines,
  modules,
  lessons,
  questions,
  attempts,
  auditLog,
  settings,
  onDataChanged,
}) => {
  const isAdmin = currentUser.role === 'admin';
  const [tab, setTab] = useState<AdminTab>(isAdmin ? 'users' : 'questions');
  const [feedback, setFeedback] = useState<string | null>(null);

  const allowedDisciplines = useMemo(() => {
    const sorted = [...disciplines].sort((a, b) => a.order - b.order);
    if (isAdmin) return sorted;
    const ids = currentUser.authorizedDisciplineIds ?? [];
    return ids.length > 0 ? sorted.filter((d) => ids.includes(d.id)) : sorted;
  }, [disciplines, isAdmin, currentUser.authorizedDisciplineIds]);

  const showMsg = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 4000);
  };

  // --- USERS STATE ---
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newReg, setNewReg] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('student');
  const [newPassword, setNewPassword] = useState('Epcid@2026');
  const [resetUserId, setResetUserId] = useState<string | null>(null);
  const [resetPwd, setResetPwd] = useState('');

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newEmail.trim() || !newPassword.trim()) return;
    const emailClean = newEmail.trim().toLowerCase();
    if (users.some((u) => u.email.toLowerCase() === emailClean)) {
      showMsg('Erro: já existe um usuário com este e-mail.');
      return;
    }
    const salt = generateSalt();
    const pwdHash = await hashPassword(newPassword.trim(), salt);
    const now = new Date().toISOString();
    const regCode =
      newReg.trim() ||
      `${newRole === 'admin' ? 'ADM' : newRole === 'tutor' ? 'TUT' : 'EPCID'}-${new Date().getFullYear()}-${String(
        users.length + 1
      ).padStart(3, '0')}`;

    const acc: UserAccount = {
      id: generateId('usr'),
      registrationCode: regCode,
      name: newName.trim(),
      email: emailClean,
      role: newRole,
      passwordHash: pwdHash,
      passwordSalt: salt,
      active: true,
      enrolledAt: now,
      authorizedDisciplineIds: newRole === 'tutor' ? disciplines.map((d) => d.id) : undefined,
      organization: 'UNIVERSYGMA EPCID',
      updatedAt: now,
    };
    await db.users.add(acc);
    await logAudit(currentUser, 'CRIAR_USUARIO', 'user', acc.id, `${acc.name} (${acc.role})`);
    setNewName('');
    setNewEmail('');
    setNewReg('');
    setNewPassword('Epcid@2026');
    await onDataChanged();
    showMsg(`Usuário ${acc.name} criado com hash PBKDF2-SHA256.`);
  };

  const handleToggleActive = async (u: UserAccount) => {
    if (u.id === currentUser.id) return;
    await db.users.update(u.id, { active: !u.active, updatedAt: new Date().toISOString() });
    await logAudit(currentUser, u.active ? 'BLOQUEAR_USUARIO' : 'ATIVAR_USUARIO', 'user', u.id, u.email);
    await onDataChanged();
    showMsg(`Conta ${u.email} ${u.active ? 'bloqueada' : 'reativada'}.`);
  };

  const handleResetPassword = async (u: UserAccount) => {
    if (resetPwd.trim().length < 6) {
      showMsg('Informe uma senha com pelo menos 6 caracteres.');
      return;
    }
    const salt = generateSalt();
    const hash = await hashPassword(resetPwd.trim(), salt);
    await db.users.update(u.id, { passwordHash: hash, passwordSalt: salt, updatedAt: new Date().toISOString() });
    await logAudit(currentUser, 'REDEFINIR_SENHA', 'user', u.id, `Senha redefinida para ${u.email}`);
    setResetUserId(null);
    setResetPwd('');
    await onDataChanged();
    showMsg(`Senha de ${u.name} atualizada com sucesso.`);
  };

  // --- CONTENT EDITOR STATE ---
  const [editDiscId, setEditDiscId] = useState(allowedDisciplines[0]?.id ?? 'disc-01');
  const editDisc = useMemo(() => disciplines.find((d) => d.id === editDiscId), [disciplines, editDiscId]);
  const [discEmentaDraft, setDiscEmentaDraft] = useState(editDisc?.ementa ?? '');
  const [discProfDraft, setDiscProfDraft] = useState(editDisc?.professor ?? '');
  const [newModTitle, setNewModTitle] = useState('');
  const [newModHours, setNewModHours] = useState(8);
  const [newLessonModId, setNewLessonModId] = useState('');
  const [newLessonTitle, setNewLessonTitle] = useState('');
  const [newLessonIntro, setNewLessonIntro] = useState('');
  const [newLessonBody, setNewLessonBody] = useState('');

  React.useEffect(() => {
    if (editDisc) {
      setDiscEmentaDraft(editDisc.ementa);
      setDiscProfDraft(editDisc.professor);
      const firstMod = modules.find((m) => m.disciplineId === editDisc.id);
      setNewLessonModId(firstMod?.id ?? '');
    }
  }, [editDisc, modules]);

  const handleSaveDiscipline = async () => {
    if (!editDisc) return;
    await db.disciplines.update(editDisc.id, {
      ementa: discEmentaDraft.trim(),
      professor: discProfDraft.trim(),
      updatedAt: new Date().toISOString(),
    });
    await logAudit(currentUser, 'EDITAR_DISCIPLINA', 'discipline', editDisc.id, `Atualizou ementa/docente de ${editDisc.code}`);
    await onDataChanged();
    showMsg(`Disciplina ${editDisc.code} atualizada no banco local.`);
  };

  const handleAddModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editDisc || !newModTitle.trim()) return;
    const dMods = modules.filter((m) => m.disciplineId === editDisc.id);
    const order = dMods.length + 1;
    const mod: CourseModule = {
      id: generateId('mod'),
      disciplineId: editDisc.id,
      order,
      code: `${editDisc.code}-M${order}`,
      title: newModTitle.trim(),
      hours: newModHours,
      description: `Módulo adicionado via editor interno em ${new Date().toLocaleDateString('pt-BR')}.`,
      updatedAt: new Date().toISOString(),
    };
    await db.modules.add(mod);
    await logAudit(currentUser, 'CRIAR_MODULO', 'module', mod.id, `${mod.code} — ${mod.title}`);
    setNewModTitle('');
    await onDataChanged();
    showMsg(`Módulo ${mod.code} adicionado com sucesso.`);
  };

  const handleAddLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editDisc || !newLessonModId || !newLessonTitle.trim()) return;
    const mLessons = lessons.filter((l) => l.moduleId === newLessonModId);
    const les: Lesson = {
      id: generateId('les'),
      disciplineId: editDisc.id,
      moduleId: newLessonModId,
      order: mLessons.length + 1,
      title: newLessonTitle.trim(),
      durationMinutes: 45,
      claimType: 'Recomendação técnica',
      introduction: newLessonIntro.trim() || 'Aula complementar cadastrada pela coordenação.',
      sections: [
        {
          heading: 'Desenvolvimento Técnico',
          body: newLessonBody.trim() || 'Conteúdo técnico editável diretamente no painel administrativo offline.',
          claimType: 'Recomendação técnica',
        },
      ],
      formulas: [],
      solvedExamples: [],
      proposedExercises: [],
      slides: [
        {
          number: 1,
          title: newLessonTitle.trim(),
          bullets: [newLessonIntro.trim() || 'Síntese da aula'],
          keyTakeaway: 'Material complementar integrado ao banco local.',
        },
      ],
      audioScript: `${newLessonTitle.trim()}. ${newLessonIntro.trim()} ${newLessonBody.trim()}`,
      videoDurationLabel: '45 min',
      videoSummary: 'Anexe o arquivo de vídeo ou áudio local na Biblioteca Digital vinculando esta disciplina.',
      references: ['SFPE Handbook of Fire Protection Engineering, 5th ed.'],
      updatedAt: new Date().toISOString(),
    };
    await db.lessons.add(les);
    await logAudit(currentUser, 'CRIAR_AULA', 'lesson', les.id, `${editDisc.code}: ${les.title}`);
    setNewLessonTitle('');
    setNewLessonIntro('');
    setNewLessonBody('');
    await onDataChanged();
    showMsg(`Aula "${les.title}" criada sem perder progresso existente.`);
  };

  // --- QUESTIONS STATE ---
  const [qFilterDisc, setQFilterDisc] = useState(allowedDisciplines[0]?.id ?? 'disc-01');
  const [qType, setQType] = useState<QuestionType>('multiple_choice');
  const [qDiff, setQDiff] = useState<DifficultyLevel>('Intermediario');
  const [qTopic, setQTopic] = useState('');
  const [qStmt, setQStmt] = useState('');
  const [qOptA, setQOptA] = useState('');
  const [qOptB, setQOptB] = useState('');
  const [qOptC, setQOptC] = useState('');
  const [qOptD, setQOptD] = useState('');
  const [qCorrectIdx, setQCorrectIdx] = useState(0);
  const [qNumVal, setQNumVal] = useState(100);
  const [qNumUnit, setQNumUnit] = useState('kW');
  const [qResolution, setQResolution] = useState('');
  const [qRef, setQRef] = useState('SFPE Handbook, 5th ed.');
  const [confirmDelQ, setConfirmDelQ] = useState<string | null>(null);

  const filteredQuestions = useMemo(
    () => questions.filter((q) => q.disciplineId === qFilterDisc),
    [questions, qFilterDisc]
  );

  const handleAddQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qStmt.trim() || !qResolution.trim()) return;
    const disc = disciplines.find((d) => d.id === qFilterDisc);
    const firstMod = modules.find((m) => m.disciplineId === qFilterDisc);
    const code = `${disc?.code ?? 'EPCID'}-Q${String(filteredQuestions.length + 1).padStart(2, '0')}-${Date.now().toString(36).slice(-2).toUpperCase()}`;

    const q: Question = {
      id: generateId('q'),
      code,
      disciplineId: qFilterDisc,
      moduleId: firstMod?.id ?? 'mod-01',
      topic: qTopic.trim() || 'Fundamentos técnicos',
      type: qType,
      difficulty: qDiff,
      competency: 'Análise crítica em engenharia de incêndio por desempenho',
      statement: qStmt.trim(),
      options:
        qType === 'multiple_choice'
          ? [qOptA || 'Alternativa A', qOptB || 'Alternativa B', qOptC || 'Alternativa C', qOptD || 'Alternativa D']
          : qType === 'true_false'
          ? ['Verdadeiro', 'Falso']
          : undefined,
      correctOptionIndex: qType === 'multiple_choice' || qType === 'true_false' ? qCorrectIdx : undefined,
      correctNumericValue: qType === 'numeric' ? qNumVal : undefined,
      numericTolerance: qType === 'numeric' ? 0.05 : undefined,
      numericUnit: qType === 'numeric' ? qNumUnit : undefined,
      matchingPairs:
        qType === 'matching'
          ? [
              { left: qOptA || 'ASET', right: qOptB || 'Tempo disponível para fuga segura' },
              { left: qOptC || 'RSET', right: qOptD || 'Tempo requerido para fuga segura' },
            ]
          : undefined,
      resolution: qResolution.trim(),
      technicalBasis: 'Cadastrada via banco de questões institucional.',
      reference: qRef.trim(),
      claimType: 'Exemplo didático',
      updatedAt: new Date().toISOString(),
    };
    await db.questions.add(q);
    await logAudit(currentUser, 'CRIAR_QUESTAO', 'question', q.id, `${q.code} (${q.disciplineId})`);
    setQTopic('');
    setQStmt('');
    setQOptA('');
    setQOptB('');
    setQOptC('');
    setQOptD('');
    setQResolution('');
    await onDataChanged();
    showMsg(`Questão ${q.code} adicionada ao banco local.`);
  };

  const handleDeleteQuestion = async (q: Question) => {
    await db.questions.delete(q.id);
    await logAudit(currentUser, 'EXCLUIR_QUESTAO', 'question', q.id, q.code);
    setConfirmDelQ(null);
    await onDataChanged();
    showMsg(`Questão ${q.code} removida.`);
  };

  // --- GRADES OVERRIDE STATE ---
  const [overrideId, setOverrideId] = useState<string | null>(null);
  const [overrideScore, setOverrideScore] = useState('7.0');
  const [overrideReason, setOverrideReason] = useState('');

  const handleSaveOverride = async (att: ExamAttempt) => {
    const val = Number(overrideScore.replace(',', '.'));
    if (!Number.isFinite(val) || val < 0 || val > 10 || !overrideReason.trim()) {
      showMsg('Informe uma nota válida (0 a 10) e a justificativa obrigatória.');
      return;
    }
    await db.examAttempts.update(att.id, {
      manualScoreOverride: Number(val.toFixed(2)),
      overrideReason: overrideReason.trim(),
      overrideBy: currentUser.name,
      passed: val >= settings.passingGrade,
    });
    await logAudit(
      currentUser,
      'AJUSTAR_NOTA',
      'examAttempt',
      att.id,
      `Nota ${att.score} → ${val.toFixed(2)} | Motivo: ${overrideReason.trim()}`
    );
    setOverrideId(null);
    setOverrideReason('');
    await onDataChanged();
    showMsg('Nota ajustada com registro de auditoria.');
  };

  // --- SETTINGS STATE ---
  const [setDraft, setSetDraft] = useState<CourseSettings>(settings);
  React.useEffect(() => {
    setSetDraft(settings);
  }, [settings]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await db.courseSettings.put({ ...setDraft, updatedAt: new Date().toISOString() });
    await logAudit(currentUser, 'ATUALIZAR_CONFIGURACOES', 'courseSettings', 'primary', `v${setDraft.contentVersion} · nota mín ${setDraft.passingGrade}`);
    await onDataChanged();
    showMsg('Configurações acadêmicas salvas no banco local.');
  };

  const allTabs: { id: AdminTab; label: string; icon: React.ReactNode; adminOnly?: boolean }[] = [
    { id: 'users', label: 'Usuários', icon: <Users className="w-3.5 h-3.5" />, adminOnly: true },
    { id: 'content', label: 'Editor de Conteúdo', icon: <BookOpen className="w-3.5 h-3.5" />, adminOnly: true },
    { id: 'questions', label: `Questões (${questions.length})`, icon: <ClipboardList className="w-3.5 h-3.5" /> },
    { id: 'grades', label: `Notas (${attempts.length})`, icon: <Shield className="w-3.5 h-3.5" /> },
    { id: 'settings', label: 'Configurações', icon: <Settings className="w-3.5 h-3.5" />, adminOnly: true },
    { id: 'audit', label: `Auditoria (${auditLog.length})`, icon: <History className="w-3.5 h-3.5" />, adminOnly: true },
  ];
  const tabs = allTabs.filter((t) => !t.adminOnly || isAdmin);

  return (
    <div className="space-y-6">
      <div className="border-b border-[#DCE3EC] pb-4">
        <p className="text-xs font-medium text-[#087EA4]">
          Ambiente 13 · Perfil ativo: {isAdmin ? 'Administrador Geral' : 'Tutor / Professor'}
        </p>
        <h1 className="font-display text-2xl font-bold text-[#0A2540] mt-0.5">
          {isAdmin ? 'Painel Administrativo e Gestão Acadêmica' : 'Painel de Tutoria e Avaliações'}
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Edição direta no banco IndexedDB local sem alterar código-fonte e com trilha de auditoria.
        </p>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-[#DCE3EC] pb-3">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              tab === t.id
                ? 'bg-[#0A2540] text-white'
                : 'border border-[#DCE3EC] bg-white text-[#0A2540] hover:bg-[#F0F4F8]'
            }`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {feedback}
        </div>
      )}

      {/* TAB: USERS */}
      {tab === 'users' && isAdmin && (
        <div className="space-y-5">
          <form onSubmit={handleCreateUser} className="rounded-lg border border-[#DCE3EC] bg-white p-5 space-y-4">
            <h2 className="font-display text-sm font-semibold text-[#0A2540] flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#087EA4]" /> Cadastrar novo usuário local
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Nome completo"
                className="rounded-md border border-[#DCE3EC] px-3 py-2"
              />
              <input
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="E-mail de acesso"
                className="rounded-md border border-[#DCE3EC] px-3 py-2"
              />
              <input
                type="text"
                value={newReg}
                onChange={(e) => setNewReg(e.target.value)}
                placeholder="Matrícula (automática se vazia)"
                className="rounded-md border border-[#DCE3EC] px-3 py-2 font-mono"
              />
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as UserRole)}
                className="rounded-md border border-[#DCE3EC] px-3 py-2 bg-white"
              >
                <option value="student">Aluno</option>
                <option value="tutor">Tutor / Professor</option>
                <option value="admin">Administrador</option>
              </select>
              <input
                type="text"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Senha inicial"
                className="rounded-md border border-[#DCE3EC] px-3 py-2 font-mono"
              />
            </div>
            <button
              type="submit"
              className="rounded-md bg-[#087EA4] px-4 py-2 text-xs font-semibold text-white hover:bg-[#066888]"
            >
              Criar conta local
            </button>
          </form>

          <div className="rounded-lg border border-[#DCE3EC] bg-white p-5 overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#DCE3EC] text-left text-slate-500">
                  <th className="py-2 pr-3 font-medium">Matrícula</th>
                  <th className="py-2 pr-3 font-medium">Nome / E-mail</th>
                  <th className="py-2 px-2 font-medium">Perfil</th>
                  <th className="py-2 px-2 font-medium">Status</th>
                  <th className="py-2 text-right font-medium">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE3EC]">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-[#F6F8FB]">
                    <td className="py-2.5 pr-3 font-mono text-[#0A2540] whitespace-nowrap">{u.registrationCode}</td>
                    <td className="py-2.5 pr-3">
                      <div className="font-medium text-[#0A2540]">{u.name}</div>
                      <div className="text-[11px] text-slate-500">{u.email}</div>
                    </td>
                    <td className="py-2.5 px-2 capitalize text-slate-700">
                      {u.role === 'admin' ? 'Administrador' : u.role === 'tutor' ? 'Tutor' : 'Aluno'}
                    </td>
                    <td className={`py-2.5 px-2 font-semibold ${u.active ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {u.active ? 'Ativo' : 'Bloqueado'}
                    </td>
                    <td className="py-2.5 text-right whitespace-nowrap space-x-3">
                      {resetUserId === u.id ? (
                        <span className="inline-flex items-center gap-1.5">
                          <input
                            type="text"
                            value={resetPwd}
                            onChange={(e) => setResetPwd(e.target.value)}
                            placeholder="Nova senha"
                            className="w-28 rounded border border-[#DCE3EC] px-2 py-1 font-mono text-[11px]"
                          />
                          <button type="button" onClick={() => handleResetPassword(u)} className="text-[#087EA4] font-semibold hover:underline">
                            Salvar
                          </button>
                          <button type="button" onClick={() => setResetUserId(null)} className="text-slate-500 hover:underline">
                            Cancelar
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setResetUserId(u.id);
                            setResetPwd('');
                          }}
                          className="inline-flex items-center gap-1 text-[#087EA4] hover:underline"
                        >
                          <KeyRound className="w-3 h-3" /> Senha
                        </button>
                      )}
                      {u.id !== currentUser.id && (
                        <button
                          type="button"
                          onClick={() => handleToggleActive(u)}
                          className="text-slate-600 hover:text-rose-700 hover:underline"
                        >
                          {u.active ? 'Bloquear' : 'Ativar'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: CONTENT EDITOR */}
      {tab === 'content' && isAdmin && (
        <div className="space-y-5">
          <div className="rounded-lg border border-[#DCE3EC] bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-sm font-semibold text-[#0A2540]">Editar disciplina existente</h2>
              <select
                value={editDiscId}
                onChange={(e) => setEditDiscId(e.target.value)}
                className="rounded-md border border-[#DCE3EC] bg-white px-3 py-1.5 text-xs text-[#0A2540]"
              >
                {allowedDisciplines.map((d) => (
                  <option key={d.id} value={d.id}>{d.code} — {d.title}</option>
                ))}
              </select>
            </div>
            <label className="block text-xs text-slate-600 space-y-1">
              <span>Docente de referência</span>
              <input
                type="text"
                value={discProfDraft}
                onChange={(e) => setDiscProfDraft(e.target.value)}
                className="w-full rounded-md border border-[#DCE3EC] px-3 py-2 text-xs text-[#0A2540]"
              />
            </label>
            <label className="block text-xs text-slate-600 space-y-1">
              <span>Ementa da disciplina</span>
              <textarea
                rows={3}
                value={discEmentaDraft}
                onChange={(e) => setDiscEmentaDraft(e.target.value)}
                className="w-full rounded-md border border-[#DCE3EC] px-3 py-2 text-xs text-[#0A2540]"
              />
            </label>
            <button
              type="button"
              onClick={handleSaveDiscipline}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#0A2540] px-4 py-2 text-xs font-semibold text-white hover:bg-[#103558]"
            >
              <Save className="w-3.5 h-3.5" /> Salvar alterações da disciplina
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <form onSubmit={handleAddModule} className="rounded-lg border border-[#DCE3EC] bg-white p-5 space-y-3">
              <h3 className="font-display text-sm font-semibold text-[#0A2540] flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-[#087EA4]" /> Adicionar módulo em {editDisc?.code}
              </h3>
              <input
                type="text"
                required
                value={newModTitle}
                onChange={(e) => setNewModTitle(e.target.value)}
                placeholder="Título do novo módulo"
                className="w-full rounded-md border border-[#DCE3EC] px-3 py-2 text-xs"
              />
              <label className="block text-xs text-slate-600 space-y-1">
                <span>Carga horária [h]</span>
                <input
                  type="number"
                  min="2"
                  max="20"
                  value={newModHours}
                  onChange={(e) => setNewModHours(Number(e.target.value) || 4)}
                  className="w-28 rounded-md border border-[#DCE3EC] px-3 py-1.5 font-mono text-xs"
                />
              </label>
              <button type="submit" className="rounded-md bg-[#087EA4] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#066888]">
                Adicionar módulo
              </button>
            </form>

            <form onSubmit={handleAddLesson} className="rounded-lg border border-[#DCE3EC] bg-white p-5 space-y-3">
              <h3 className="font-display text-sm font-semibold text-[#0A2540] flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-[#087EA4]" /> Adicionar aula em {editDisc?.code}
              </h3>
              <select
                value={newLessonModId}
                onChange={(e) => setNewLessonModId(e.target.value)}
                className="w-full rounded-md border border-[#DCE3EC] bg-white px-3 py-2 text-xs"
              >
                {modules
                  .filter((m) => m.disciplineId === editDiscId)
                  .map((m) => (
                    <option key={m.id} value={m.id}>{m.code} — {m.title}</option>
                  ))}
              </select>
              <input
                type="text"
                required
                value={newLessonTitle}
                onChange={(e) => setNewLessonTitle(e.target.value)}
                placeholder="Título da aula"
                className="w-full rounded-md border border-[#DCE3EC] px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={newLessonIntro}
                onChange={(e) => setNewLessonIntro(e.target.value)}
                placeholder="Introdução / objetivo da aula"
                className="w-full rounded-md border border-[#DCE3EC] px-3 py-2 text-xs"
              />
              <textarea
                rows={3}
                value={newLessonBody}
                onChange={(e) => setNewLessonBody(e.target.value)}
                placeholder="Conteúdo técnico principal..."
                className="w-full rounded-md border border-[#DCE3EC] px-3 py-2 text-xs"
              />
              <button type="submit" className="rounded-md bg-[#087EA4] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#066888]">
                Salvar nova aula
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB: QUESTIONS */}
      {tab === 'questions' && (
        <div className="space-y-5">
          <form onSubmit={handleAddQuestion} className="rounded-lg border border-[#DCE3EC] bg-white p-5 space-y-3 text-xs">
            <h2 className="font-display text-sm font-semibold text-[#0A2540]">Nova questão no banco offline</h2>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <select value={qFilterDisc} onChange={(e) => setQFilterDisc(e.target.value)} className="rounded-md border border-[#DCE3EC] bg-white px-2.5 py-2">
                {allowedDisciplines.map((d) => <option key={d.id} value={d.id}>{d.code} — {d.shortTitle}</option>)}
              </select>
              <select value={qType} onChange={(e) => setQType(e.target.value as QuestionType)} className="rounded-md border border-[#DCE3EC] bg-white px-2.5 py-2">
                <option value="multiple_choice">Múltipla escolha</option>
                <option value="true_false">Verdadeiro / Falso</option>
                <option value="numeric">Cálculo numérico</option>
                <option value="matching">Associação</option>
              </select>
              <select value={qDiff} onChange={(e) => setQDiff(e.target.value as DifficultyLevel)} className="rounded-md border border-[#DCE3EC] bg-white px-2.5 py-2">
                <option value="Basico">Básico</option>
                <option value="Intermediario">Intermediário</option>
                <option value="Avancado">Avançado</option>
              </select>
              <input type="text" value={qTopic} onChange={(e) => setQTopic(e.target.value)} placeholder="Tópico técnico" className="rounded-md border border-[#DCE3EC] px-2.5 py-2" />
            </div>
            <textarea required rows={2} value={qStmt} onChange={(e) => setQStmt(e.target.value)} placeholder="Enunciado da questão..." className="w-full rounded-md border border-[#DCE3EC] px-3 py-2" />
            {qType === 'multiple_choice' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input type="text" required value={qOptA} onChange={(e) => setQOptA(e.target.value)} placeholder="Alternativa A" className="rounded border border-[#DCE3EC] px-2.5 py-1.5" />
                <input type="text" required value={qOptB} onChange={(e) => setQOptB(e.target.value)} placeholder="Alternativa B" className="rounded border border-[#DCE3EC] px-2.5 py-1.5" />
                <input type="text" required value={qOptC} onChange={(e) => setQOptC(e.target.value)} placeholder="Alternativa C" className="rounded border border-[#DCE3EC] px-2.5 py-1.5" />
                <input type="text" required value={qOptD} onChange={(e) => setQOptD(e.target.value)} placeholder="Alternativa D" className="rounded border border-[#DCE3EC] px-2.5 py-1.5" />
                <select value={qCorrectIdx} onChange={(e) => setQCorrectIdx(Number(e.target.value))} className="rounded border border-[#DCE3EC] bg-white px-2.5 py-1.5">
                  <option value={0}>Correta: A</option>
                  <option value={1}>Correta: B</option>
                  <option value={2}>Correta: C</option>
                  <option value={3}>Correta: D</option>
                </select>
              </div>
            )}
            {qType === 'true_false' && (
              <select value={qCorrectIdx} onChange={(e) => setQCorrectIdx(Number(e.target.value))} className="rounded border border-[#DCE3EC] bg-white px-2.5 py-1.5">
                <option value={0}>Gabarito: Verdadeiro</option>
                <option value={1}>Gabarito: Falso</option>
              </select>
            )}
            {qType === 'numeric' && (
              <div className="flex gap-2">
                <input type="number" step="any" value={qNumVal} onChange={(e) => setQNumVal(Number(e.target.value))} placeholder="Valor exato" className="w-36 rounded border border-[#DCE3EC] px-2.5 py-1.5 font-mono" />
                <input type="text" value={qNumUnit} onChange={(e) => setQNumUnit(e.target.value)} placeholder="Unidade (ex.: kW)" className="w-32 rounded border border-[#DCE3EC] px-2.5 py-1.5 font-mono" />
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input type="text" required value={qResolution} onChange={(e) => setQResolution(e.target.value)} placeholder="Resolução comentada..." className="rounded border border-[#DCE3EC] px-2.5 py-1.5" />
              <input type="text" value={qRef} onChange={(e) => setQRef(e.target.value)} placeholder="Referência bibliográfica" className="rounded border border-[#DCE3EC] px-2.5 py-1.5" />
            </div>
            <button type="submit" className="rounded-md bg-[#087EA4] px-4 py-2 font-semibold text-white hover:bg-[#066888]">
              Cadastrar questão
            </button>
          </form>

          <div className="rounded-lg border border-[#DCE3EC] bg-white p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-[#0A2540]">
                Questões cadastradas nesta disciplina ({filteredQuestions.length})
              </h3>
            </div>
            <div className="divide-y divide-[#DCE3EC] text-xs max-h-96 overflow-y-auto">
              {filteredQuestions.map((q) => (
                <div key={q.id} className="py-2.5 flex items-start justify-between gap-3">
                  <div>
                    <div className="font-mono text-[11px] text-slate-500">
                      {q.code} · {q.type} · {q.difficulty} · {q.topic}
                    </div>
                    <div className="text-[#0A2540] mt-0.5">{q.statement}</div>
                  </div>
                  {isAdmin && (
                    <div className="shrink-0">
                      {confirmDelQ === q.id ? (
                        <span className="inline-flex gap-2">
                          <button type="button" onClick={() => handleDeleteQuestion(q)} className="text-rose-700 font-semibold hover:underline">Confirmar</button>
                          <button type="button" onClick={() => setConfirmDelQ(null)} className="text-slate-500 hover:underline">Cancelar</button>
                        </span>
                      ) : (
                        <button type="button" onClick={() => setConfirmDelQ(q.id)} className="text-slate-400 hover:text-rose-600" aria-label="Excluir questão">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB: GRADES OVERRIDE */}
      {tab === 'grades' && (
        <div className="rounded-lg border border-[#DCE3EC] bg-white p-5 space-y-3">
          <h2 className="font-display text-sm font-semibold text-[#0A2540]">
            Revisão de tentativas e ajuste autorizado de notas (com auditoria)
          </h2>
          {attempts.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">Nenhuma tentativa avaliativa registrada ainda.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#DCE3EC] text-left text-slate-500">
                    <th className="py-2 pr-3 font-medium">Data</th>
                    <th className="py-2 pr-3 font-medium">Aluno</th>
                    <th className="py-2 pr-3 font-medium">Disciplina / Modo</th>
                    <th className="py-2 px-2 text-right font-medium">Nota orig.</th>
                    <th className="py-2 px-2 text-right font-medium">Nota final</th>
                    <th className="py-2 text-right font-medium">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE3EC]">
                  {[...attempts]
                    .sort((a, b) => b.finishedAt.localeCompare(a.finishedAt))
                    .map((att) => {
                      const stu = users.find((u) => u.id === att.userId);
                      const d = disciplines.find((x) => x.id === att.disciplineId);
                      return (
                        <tr key={att.id} className="hover:bg-[#F6F8FB]">
                          <td className="py-2.5 pr-3 font-mono text-slate-500 whitespace-nowrap">
                            {new Date(att.finishedAt).toLocaleString('pt-BR')}
                          </td>
                          <td className="py-2.5 pr-3 text-[#0A2540]">{stu?.name ?? att.userId}</td>
                          <td className="py-2.5 pr-3 text-slate-700">
                            {d ? d.code : 'Geral'} · {att.mode}
                            {att.overrideReason && (
                              <span className="block text-[10px] text-[#087EA4]">
                                Ajuste ({att.overrideBy}): {att.overrideReason}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono tabular-nums">{att.score.toFixed(2)}</td>
                          <td className="py-2.5 px-2 text-right font-mono font-bold tabular-nums text-[#0A2540]">
                            {(att.manualScoreOverride ?? att.score).toFixed(2)}
                          </td>
                          <td className="py-2.5 text-right whitespace-nowrap">
                            {overrideId === att.id ? (
                              <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                <input
                                  type="number"
                                  step="0.1"
                                  min="0"
                                  max="10"
                                  value={overrideScore}
                                  onChange={(e) => setOverrideScore(e.target.value)}
                                  className="w-16 rounded border border-[#DCE3EC] px-1.5 py-1 font-mono"
                                />
                                <input
                                  type="text"
                                  value={overrideReason}
                                  onChange={(e) => setOverrideReason(e.target.value)}
                                  placeholder="Justificativa obrigatória"
                                  className="w-40 rounded border border-[#DCE3EC] px-2 py-1"
                                />
                                <button type="button" onClick={() => handleSaveOverride(att)} className="text-[#087EA4] font-semibold hover:underline">
                                  Gravar
                                </button>
                                <button type="button" onClick={() => setOverrideId(null)} className="text-slate-500 hover:underline">
                                  Cancelar
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setOverrideId(att.id);
                                  setOverrideScore(String(att.manualScoreOverride ?? att.score));
                                  setOverrideReason('');
                                }}
                                className="text-[#087EA4] font-semibold hover:underline"
                              >
                                Ajustar nota
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB: SETTINGS */}
      {tab === 'settings' && isAdmin && (
        <form onSubmit={handleSaveSettings} className="rounded-lg border border-[#DCE3EC] bg-white p-5 space-y-4 text-xs">
          <h2 className="font-display text-sm font-semibold text-[#0A2540]">Parâmetros acadêmicos e institucionais</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="space-y-1 text-slate-600">
              <span>Versão do conteúdo</span>
              <input type="text" value={setDraft.contentVersion} onChange={(e) => setSetDraft((s) => ({ ...s, contentVersion: e.target.value }))} className="w-full rounded border border-[#DCE3EC] px-3 py-2 font-mono text-[#0A2540]" />
            </label>
            <label className="space-y-1 text-slate-600">
              <span>Nota mínima (0–10)</span>
              <input type="number" step="0.5" min="1" max="10" value={setDraft.passingGrade} onChange={(e) => setSetDraft((s) => ({ ...s, passingGrade: Number(e.target.value) || 7 }))} className="w-full rounded border border-[#DCE3EC] px-3 py-2 font-mono text-[#0A2540]" />
            </label>
            <label className="space-y-1 text-slate-600">
              <span>Frequência mínima (%)</span>
              <input type="number" min="10" max="100" value={setDraft.minAttendancePercent} onChange={(e) => setSetDraft((s) => ({ ...s, minAttendancePercent: Number(e.target.value) || 75 }))} className="w-full rounded border border-[#DCE3EC] px-3 py-2 font-mono text-[#0A2540]" />
            </label>
            <label className="space-y-1 text-slate-600">
              <span>Tentativas regulares</span>
              <input type="number" min="1" max="10" value={setDraft.maxStandardAttempts} onChange={(e) => setSetDraft((s) => ({ ...s, maxStandardAttempts: Number(e.target.value) || 2 }))} className="w-full rounded border border-[#DCE3EC] px-3 py-2 font-mono text-[#0A2540]" />
            </label>
          </div>
          <label className="block space-y-1 text-slate-600">
            <span>Coordenação acadêmica</span>
            <input type="text" value={setDraft.coordinatorName} onChange={(e) => setSetDraft((s) => ({ ...s, coordinatorName: e.target.value }))} className="w-full rounded border border-[#DCE3EC] px-3 py-2 text-[#0A2540]" />
          </label>
          <label className="block space-y-1 text-slate-600">
            <span>Status do PPC ({setDraft.ppcReferenceFilename})</span>
            <select
              value={setDraft.ppcAttachedStatus}
              onChange={(e) =>
                setSetDraft((s) => ({ ...s, ppcAttachedStatus: e.target.value as CourseSettings['ppcAttachedStatus'] }))
              }
              className="w-full rounded border border-[#DCE3EC] bg-white px-3 py-2 text-[#0A2540]"
            >
              <option value="referenciado_prompt_master">Referenciado via Prompt Master (aguardando anexo .docx)</option>
              <option value="importado_localmente">PPC .docx importado e conferido localmente</option>
            </select>
          </label>
          <label className="block space-y-1 text-slate-600">
            <span>Aviso legal obrigatório nos certificados</span>
            <textarea rows={3} value={setDraft.accreditationDisclaimer} onChange={(e) => setSetDraft((s) => ({ ...s, accreditationDisclaimer: e.target.value }))} className="w-full rounded border border-[#DCE3EC] px-3 py-2 text-[#0A2540]" />
          </label>
          <label className="inline-flex items-center gap-2 text-[#0A2540] cursor-pointer">
            <input type="checkbox" checked={setDraft.allowRecoveryExam} onChange={(e) => setSetDraft((s) => ({ ...s, allowRecoveryExam: e.target.checked }))} />
            Permitir avaliação de recuperação dirigida após esgotar tentativas regulares
          </label>
          <div>
            <button type="submit" className="inline-flex items-center gap-1.5 rounded-md bg-[#0A2540] px-4 py-2 font-semibold text-white hover:bg-[#103558]">
              <Save className="w-3.5 h-3.5" /> Salvar configurações
            </button>
          </div>
        </form>
      )}

      {/* TAB: AUDIT LOG */}
      {tab === 'audit' && isAdmin && (
        <div className="rounded-lg border border-[#DCE3EC] bg-white p-5 space-y-3">
          <h2 className="font-display text-sm font-semibold text-[#0A2540]">
            Registro de auditoria local ({auditLog.length} eventos)
          </h2>
          {auditLog.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">Nenhum evento auditado ainda.</p>
          ) : (
            <div className="overflow-x-auto max-h-[480px] overflow-y-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#DCE3EC] text-left text-slate-500">
                    <th className="py-2 pr-3 font-medium">Data / Hora</th>
                    <th className="py-2 pr-3 font-medium">Responsável</th>
                    <th className="py-2 pr-3 font-medium">Ação</th>
                    <th className="py-2 font-medium">Detalhes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE3EC]">
                  {[...auditLog]
                    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                    .slice(0, 120)
                    .map((ev) => (
                      <tr key={ev.id} className="hover:bg-[#F6F8FB]">
                        <td className="py-2 pr-3 font-mono text-[11px] text-slate-500 whitespace-nowrap tabular-nums">
                          {new Date(ev.createdAt).toLocaleString('pt-BR')}
                        </td>
                        <td className="py-2 pr-3 text-[#0A2540] whitespace-nowrap">{ev.actorName}</td>
                        <td className="py-2 pr-3 font-mono text-[11px] font-semibold text-[#087EA4] whitespace-nowrap">{ev.action}</td>
                        <td className="py-2 text-slate-600">{ev.details}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
