import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Info,
  MessageSquare,
  Send,
  Upload,
} from 'lucide-react';
import { db, logAudit } from '../db/epcidDb';
import type { Discipline, Lesson, TutorMessage, UserAccount } from '../types/epcid';
import { generateId } from '../utils/crypto';

interface TutoringViewProps {
  currentUser: UserAccount;
  disciplines: Discipline[];
  lessons: Lesson[];
  messages: TutorMessage[];
  onDataChanged: () => Promise<void>;
}

export const TutoringView: React.FC<TutoringViewProps> = ({
  currentUser,
  disciplines,
  lessons,
  messages,
  onDataChanged,
}) => {
  const sortedDisciplines = useMemo(
    () => [...disciplines].sort((a, b) => a.order - b.order),
    [disciplines]
  );

  const [filterDisc, setFilterDisc] = useState<string>('todas');
  const [filterStatus, setFilterStatus] = useState<string>('todos');
  const [discId, setDiscId] = useState<string>(sortedDisciplines[0]?.id ?? 'disc-01');
  const [lessonId, setLessonId] = useState<string>('');
  const [subject, setSubject] = useState('');
  const [questionText, setQuestionText] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const canReply = currentUser.role === 'admin' || currentUser.role === 'tutor';

  const discLessons = useMemo(
    () => lessons.filter((l) => l.disciplineId === discId).sort((a, b) => a.order - b.order),
    [lessons, discId]
  );

  const visibleMessages = useMemo(() => {
    return messages
      .filter((m) => {
        if (currentUser.role === 'student' && m.studentId !== currentUser.id) return false;
        if (
          currentUser.role === 'tutor' &&
          currentUser.authorizedDisciplineIds &&
          currentUser.authorizedDisciplineIds.length > 0 &&
          !currentUser.authorizedDisciplineIds.includes(m.disciplineId)
        ) {
          return false;
        }
        if (filterDisc !== 'todas' && m.disciplineId !== filterDisc) return false;
        if (filterStatus !== 'todos' && m.status !== filterStatus) return false;
        return true;
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [messages, currentUser, filterDisc, filterStatus]);

  const handleSubmitDoubt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !questionText.trim()) return;
    const now = new Date().toISOString();
    const record: TutorMessage = {
      id: generateId('tut'),
      disciplineId: discId,
      lessonId: lessonId || undefined,
      studentId: currentUser.id,
      studentName: currentUser.name,
      subject: subject.trim(),
      questionText: questionText.trim(),
      status: 'pendente_local',
      createdAt: now,
      updatedAt: now,
    };
    await db.tutorMessages.add(record);
    await logAudit(currentUser, 'ENVIAR_DUVIDA_TUTORIA', 'tutorMessage', record.id, record.subject);
    setSubject('');
    setQuestionText('');
    setLessonId('');
    setFeedback('Dúvida registrada localmente. Para enviar ao tutor em outro computador, exporte o pacote JSON.');
    await onDataChanged();
  };

  const handleReply = async (msg: TutorMessage) => {
    const reply = (replyDrafts[msg.id] ?? '').trim();
    if (!reply) return;
    const now = new Date().toISOString();
    await db.tutorMessages.update(msg.id, {
      replyText: reply,
      repliedByName: currentUser.name,
      repliedAt: now,
      status: 'respondida',
      updatedAt: now,
    });
    await logAudit(currentUser, 'RESPONDER_TUTORIA', 'tutorMessage', msg.id, `Respondida para ${msg.studentName}`);
    setReplyDrafts((p) => ({ ...p, [msg.id]: '' }));
    setFeedback('Resposta gravada localmente no banco IndexedDB.');
    await onDataChanged();
  };

  const handleExportSync = async () => {
    const payload = {
      packageType: 'UNIVERSYGMA_EPCID_TUTORIA_SYNC',
      version: 1,
      exportedAt: new Date().toISOString(),
      exportedBy: currentUser.name,
      messages: visibleMessages,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `epcid-tutoria-sync-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);

    // Mark pending student messages as exported
    for (const m of visibleMessages) {
      if (m.status === 'pendente_local') {
        await db.tutorMessages.update(m.id, { status: 'exportada', updatedAt: new Date().toISOString() });
      }
    }
    await logAudit(currentUser, 'EXPORTAR_PACOTE_TUTORIA', 'tutorMessage', 'batch', `${visibleMessages.length} mensagens`);
    await onDataChanged();
    setFeedback(`Pacote offline exportado com ${visibleMessages.length} mensagem(ns).`);
  };

  const handleImportSync = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (parsed.packageType !== 'UNIVERSYGMA_EPCID_TUTORIA_SYNC' || !Array.isArray(parsed.messages)) {
        setFeedback('Arquivo inválido: selecione um pacote epcid-tutoria-sync.json válido.');
        return;
      }
      let merged = 0;
      for (const incoming of parsed.messages as TutorMessage[]) {
        if (!incoming.id || !incoming.questionText) continue;
        const existing = await db.tutorMessages.get(incoming.id);
        if (!existing || incoming.updatedAt > existing.updatedAt) {
          await db.tutorMessages.put(incoming);
          merged++;
        }
      }
      await logAudit(currentUser, 'IMPORTAR_PACOTE_TUTORIA', 'tutorMessage', 'batch', `${merged} mensagens mescladas`);
      await onDataChanged();
      setFeedback(`Sincronização offline concluída: ${merged} registro(s) inserido(s)/atualizado(s) sem perda de histórico.`);
    } catch {
      setFeedback('Não foi possível ler o arquivo JSON informado.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const getDiscCode = (id: string) => disciplines.find((d) => d.id === id)?.code ?? id;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-[#DCE3EC] pb-4">
        <div>
          <p className="text-xs font-medium text-[#087EA4]">
            Ambiente 11 · Comunicação assíncrona offline · Troca por pacote JSON
          </p>
          <h1 className="font-display text-2xl font-bold text-[#0A2540] mt-0.5">
            Tutoria e Fórum de Dúvidas (Offline)
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Registre dúvidas técnicas por disciplina/aula, responda como tutor e sincronize entre máquinas via arquivo JSON.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <input ref={fileRef} type="file" accept=".json" onChange={handleImportSync} className="hidden" />
          <button
            type="button"
            onClick={handleExportSync}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#DCE3EC] bg-white px-3 py-2 text-xs font-semibold text-[#0A2540] hover:bg-[#F6F8FB] whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-[#087EA4]" />
            Exportar pacote JSON
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#0A2540] px-3 py-2 text-xs font-semibold text-white hover:bg-[#103558] whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5" />
            Importar pacote JSON
          </button>
        </div>
      </div>

      {/* Honest Offline Disclosure */}
      <div className="flex items-start gap-2.5 rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-950">
        <Info className="w-4 h-4 text-[#087EA4] shrink-0 mt-0.5" />
        <span>
          <strong>Operação 100% local (sem simulação de chat online):</strong> As mensagens são gravadas no banco IndexedDB deste navegador. Em operação multiusuário no mesmo computador, o perfil Tutor/Admin responde diretamente; entre computadores distintos, utilize os botões de exportar/importar pacote <code className="font-mono">epcid-tutoria-sync.json</code>.
        </span>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {feedback}
        </div>
      )}

      {/* New Doubt Form */}
      <form onSubmit={handleSubmitDoubt} className="rounded-lg border border-[#DCE3EC] bg-white p-5 space-y-4">
        <h2 className="font-display text-base font-semibold text-[#0A2540] flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-[#087EA4]" />
          Registrar nova dúvida ou encaminhamento pedagógico
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="text-xs text-slate-600 space-y-1">
            <span>Disciplina</span>
            <select
              value={discId}
              onChange={(e) => {
                setDiscId(e.target.value);
                setLessonId('');
              }}
              className="w-full rounded-md border border-[#DCE3EC] bg-white px-3 py-2 text-xs text-[#0A2540]"
            >
              {sortedDisciplines.map((d) => (
                <option key={d.id} value={d.id}>{d.code} — {d.shortTitle}</option>
              ))}
            </select>
          </label>
          <label className="text-xs text-slate-600 space-y-1">
            <span>Aula relacionada (opcional)</span>
            <select
              value={lessonId}
              onChange={(e) => setLessonId(e.target.value)}
              className="w-full rounded-md border border-[#DCE3EC] bg-white px-3 py-2 text-xs text-[#0A2540]"
            >
              <option value="">Geral da disciplina</option>
              {discLessons.map((l) => (
                <option key={l.id} value={l.id}>{l.title}</option>
              ))}
            </select>
          </label>
        </div>
        <label className="block text-xs text-slate-600 space-y-1">
          <span>Assunto técnico</span>
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Ex.: Critério D*/dx na definição da malha do FDS"
            className="w-full rounded-md border border-[#DCE3EC] bg-white px-3 py-2 text-sm text-[#0A2540] focus:border-[#087EA4] focus:outline-none"
          />
        </label>
        <label className="block text-xs text-slate-600 space-y-1">
          <span>Descrição detalhada da dúvida</span>
          <textarea
            required
            rows={3}
            value={questionText}
            onChange={(e) => setQuestionText(e.target.value)}
            placeholder="Descreva o cenário, equação ou trecho da aula em que surgiu a dúvida..."
            className="w-full rounded-md border border-[#DCE3EC] bg-white px-3 py-2 text-sm text-[#0A2540] focus:border-[#087EA4] focus:outline-none"
          />
        </label>
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-md bg-[#087EA4] px-4 py-2 text-xs font-semibold text-white hover:bg-[#066888]"
        >
          <Send className="w-3.5 h-3.5" /> Salvar dúvida localmente
        </button>
      </form>

      {/* Filter & Thread list */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-base font-semibold text-[#0A2540]">
            Mensagens registradas ({visibleMessages.length})
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterDisc}
              onChange={(e) => setFilterDisc(e.target.value)}
              className="rounded-md border border-[#DCE3EC] bg-white px-2.5 py-1.5 text-xs text-[#0A2540]"
            >
              <option value="todas">Todas as disciplinas</option>
              {sortedDisciplines.map((d) => (
                <option key={d.id} value={d.id}>{d.code}</option>
              ))}
            </select>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="rounded-md border border-[#DCE3EC] bg-white px-2.5 py-1.5 text-xs text-[#0A2540]"
            >
              <option value="todos">Todos os status</option>
              <option value="pendente_local">Pendente local</option>
              <option value="exportada">Exportada</option>
              <option value="respondida">Respondida</option>
            </select>
          </div>
        </div>

        {visibleMessages.length === 0 ? (
          <div className="rounded-lg border border-[#DCE3EC] bg-white p-8 text-center text-sm text-slate-500">
            Nenhuma mensagem encontrada para os filtros selecionados.
          </div>
        ) : (
          visibleMessages.map((msg) => {
            const lessonTitle = msg.lessonId ? lessons.find((l) => l.id === msg.lessonId)?.title : null;
            const statusText =
              msg.status === 'respondida'
                ? 'Respondida'
                : msg.status === 'exportada'
                ? 'Exportada (aguardando retorno)'
                : 'Pendente local';
            const statusCls =
              msg.status === 'respondida'
                ? 'text-emerald-700'
                : msg.status === 'exportada'
                ? 'text-[#087EA4]'
                : 'text-amber-700';

            return (
              <div key={msg.id} className="rounded-lg border border-[#DCE3EC] bg-white p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#DCE3EC] pb-2.5">
                  <div>
                    <div className="text-xs text-slate-500 font-mono">
                      {getDiscCode(msg.disciplineId)}
                      {lessonTitle ? ` · ${lessonTitle}` : ''} · {msg.studentName} ·{' '}
                      {new Date(msg.createdAt).toLocaleString('pt-BR')}
                    </div>
                    <h3 className="font-display text-sm font-semibold text-[#0A2540] mt-0.5">{msg.subject}</h3>
                  </div>
                  <span className={`text-xs font-semibold ${statusCls}`}>{statusText}</span>
                </div>

                <p className="text-sm text-slate-700 whitespace-pre-line">{msg.questionText}</p>

                {msg.replyText && (
                  <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3.5 space-y-1 text-xs text-emerald-950">
                    <div className="font-semibold">
                      Resposta da tutoria — {msg.repliedByName} ({msg.repliedAt ? new Date(msg.repliedAt).toLocaleString('pt-BR') : ''})
                    </div>
                    <p className="text-sm whitespace-pre-line">{msg.replyText}</p>
                  </div>
                )}

                {canReply && (
                  <div className="pt-2 space-y-2">
                    <textarea
                      rows={2}
                      value={replyDrafts[msg.id] ?? ''}
                      onChange={(e) => setReplyDrafts((p) => ({ ...p, [msg.id]: e.target.value }))}
                      placeholder={msg.replyText ? 'Atualizar comentário pedagógico...' : 'Escrever resposta técnica da tutoria...'}
                      className="w-full rounded-md border border-[#DCE3EC] bg-[#F6F8FB] px-3 py-2 text-xs text-[#0A2540] focus:bg-white focus:border-[#087EA4] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleReply(msg)}
                      className="rounded-md bg-[#0A2540] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#103558]"
                    >
                      {msg.replyText ? 'Atualizar resposta' : 'Registrar resposta'}
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
