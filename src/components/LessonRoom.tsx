import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Pause,
  Play,
  Square,
  Volume2,
} from 'lucide-react';
import type {
  CourseModule,
  Discipline,
  Lesson,
  LessonProgress,
  LibraryFile,
  UserAccount,
} from '../types/epcid';
import { db } from '../db/epcidDb';
import { LessonTechnicalDiagram } from './TechnicalDiagrams';
import { ResilientImage } from './BrandMark';

interface LessonRoomProps {
  user: UserAccount;
  discipline: Discipline;
  module: CourseModule;
  lesson: Lesson;
  allDisciplineLessons: Lesson[];
  initialProgress?: LessonProgress;
  mediaFiles: LibraryFile[];
  onBack: () => void;
  onSelectLesson: (lesson: Lesson) => void;
  onProgressChanged: () => Promise<void>;
}

type LessonTab = 'conteudo' | 'media' | 'slides' | 'exercicios';

export const LessonRoom: React.FC<LessonRoomProps> = ({
  user,
  discipline,
  module,
  lesson,
  allDisciplineLessons,
  initialProgress,
  mediaFiles,
  onBack,
  onSelectLesson,
  onProgressChanged,
}) => {
  const [tab, setTab] = useState<LessonTab>('conteudo');
  const [completed, setCompleted] = useState(Boolean(initialProgress?.completed));
  const [sectionIdx, setSectionIdx] = useState(initialProgress?.lastSectionIndex ?? 0);
  const [studySeconds, setStudySeconds] = useState(initialProgress?.studySeconds ?? 0);
  const [slideIdx, setSlideIdx] = useState(0);
  const [revealedAnswers, setRevealedAnswers] = useState<Record<number, boolean>>({});
  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const [saveNote, setSaveNote] = useState('');

  const secondsRef = useRef(studySeconds);
  secondsRef.current = studySeconds;
  const completedRef = useRef(completed);
  completedRef.current = completed;
  const sectionRef = useRef(sectionIdx);
  sectionRef.current = sectionIdx;

  // Reset local view states when switching lessons
  useEffect(() => {
    setCompleted(Boolean(initialProgress?.completed));
    setSectionIdx(initialProgress?.lastSectionIndex ?? 0);
    setStudySeconds(initialProgress?.studySeconds ?? 0);
    setSlideIdx(0);
    setRevealedAnswers({});
    setTab('conteudo');
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
    setPaused(false);
  }, [lesson.id, initialProgress?.completed, initialProgress?.lastSectionIndex, initialProgress?.studySeconds]);

  const persistProgress = async (
    nextCompleted = completedRef.current,
    nextSection = sectionRef.current,
    nextSeconds = secondsRef.current
  ) => {
    const totalSections = Math.max(lesson.sections.length, 1);
    const computedPct = nextCompleted
      ? 100
      : Math.min(95, Math.max(15, Math.round(((nextSection + 1) / totalSections) * 100)));
    const now = new Date().toISOString();
    const record: LessonProgress = {
      id: `${user.id}::${lesson.id}`,
      userId: user.id,
      disciplineId: discipline.id,
      moduleId: module.id,
      lessonId: lesson.id,
      completed: nextCompleted,
      percentComplete: computedPct,
      lastSectionIndex: nextSection,
      lastScrollY: Math.round(window.scrollY || 0),
      studySeconds: nextSeconds,
      completedAt: nextCompleted ? initialProgress?.completedAt || now : undefined,
      updatedAt: now,
    };
    await db.lessonProgress.put(record);
  };

  // Automatic real-time study timer saved periodically to IndexedDB
  useEffect(() => {
    const tick = window.setInterval(() => {
      setStudySeconds((s) => s + 1);
    }, 1000);
    const flush = window.setInterval(() => {
      void persistProgress();
    }, 12000);

    return () => {
      window.clearInterval(tick);
      window.clearInterval(flush);
      void persistProgress().then(() => onProgressChanged());
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson.id, user.id]);

  const handleToggleComplete = async () => {
    const next = !completed;
    setCompleted(next);
    completedRef.current = next;
    await persistProgress(next, sectionIdx, studySeconds);
    await onProgressChanged();
    setSaveNote(next ? 'Aula marcada como concluída.' : 'Status atualizado para em andamento.');
    window.setTimeout(() => setSaveNote(''), 3000);
  };

  const handleBookmarkSection = async (idx: number) => {
    setSectionIdx(idx);
    sectionRef.current = idx;
    await persistProgress(completed, idx, studySeconds);
    await onProgressChanged();
    setSaveNote(`Ponto de retomada salvo na seção ${idx + 1}.`);
    window.setTimeout(() => setSaveNote(''), 2500);
  };

  // Local offline speech synthesis for audio lesson script
  const handlePlayAudio = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (paused) {
      window.speechSynthesis.resume();
      setPaused(false);
      setSpeaking(true);
      return;
    }
    window.speechSynthesis.cancel();
    const textToSpeak = `${lesson.title}. ${lesson.audioScript}`;
    const utter = new SpeechSynthesisUtterance(textToSpeak);
    utter.lang = 'pt-BR';
    utter.rate = 0.98;
    utter.onend = () => {
      setSpeaking(false);
      setPaused(false);
    };
    window.speechSynthesis.speak(utter);
    setSpeaking(true);
    setPaused(false);
  };

  const handlePauseAudio = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.pause();
    setPaused(true);
    setSpeaking(false);
  };

  const handleStopAudio = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    setSpeaking(false);
    setPaused(false);
  };

  const sortedAll = allDisciplineLessons.slice().sort((a, b) => a.order - b.order);
  const currentIdx = sortedAll.findIndex((l) => l.id === lesson.id);
  const prevLesson = currentIdx > 0 ? sortedAll[currentIdx - 1] : null;
  const nextLesson = currentIdx >= 0 && currentIdx < sortedAll.length - 1 ? sortedAll[currentIdx + 1] : null;

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const attachedVideos = mediaFiles.filter(
    (f) => f.disciplineId === discipline.id && f.mimeType.startsWith('video/') && f.blob
  );
  const attachedAudios = mediaFiles.filter(
    (f) => f.disciplineId === discipline.id && f.mimeType.startsWith('audio/') && f.blob
  );

  return (
    <div className="space-y-6">
      {/* Top Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={async () => {
            await persistProgress();
            await onProgressChanged();
            onBack();
          }}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#087EA4] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Voltar para {discipline.code} — {discipline.shortTitle}
        </button>

        <div className="flex items-center gap-4 text-xs tabular-nums">
          <span className="inline-flex items-center gap-1.5 text-slate-600">
            <Clock className="w-3.5 h-3.5 text-[#087EA4]" />
            Tempo registrado: <strong className="font-mono text-[#0A2540]">{formatDuration(studySeconds)}</strong>
          </span>
          <button
            type="button"
            onClick={handleToggleComplete}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              completed
                ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                : 'bg-[#0A2540] text-white hover:bg-[#103558]'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {completed ? 'Aula concluída' : 'Marcar como concluída'}
          </button>
        </div>
      </div>

      {saveNote && (
        <div role="status" className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md px-3.5 py-2">
          {saveNote}
        </div>
      )}

      {/* Lesson Title Block */}
      <div className="bg-white rounded-lg border border-[#DCE3EC] p-6">
        <div className="text-xs text-slate-500 tabular-nums">
          {discipline.code} · {module.code}: {module.title} · {lesson.durationMinutes} min · Classificação predominante: {lesson.claimType}
        </div>
        <h1 className="font-display text-2xl font-bold text-[#0A2540] mt-1.5">{lesson.title}</h1>
        <p className="text-sm text-slate-700 mt-3 leading-relaxed max-w-4xl">{lesson.introduction}</p>

        {/* Internal Lesson Tabs */}
        <div className="mt-5 flex flex-wrap gap-1 p-1 bg-[#E9EFF6] rounded-lg w-fit">
          {[
            { id: 'conteudo' as LessonTab, label: `Conteúdo & Equações (${lesson.formulas.length})` },
            { id: 'media' as LessonTab, label: 'Videoaula & Podcast' },
            { id: 'slides' as LessonTab, label: `Slides (${lesson.slides.length})` },
            {
              id: 'exercicios' as LessonTab,
              label: `Exemplos & Exercícios (${lesson.solvedExamples.length + lesson.proposedExercises.length})`,
            },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === t.id ? 'bg-white text-[#0A2540] shadow-sm' : 'text-slate-600 hover:text-[#0A2540]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab 1: Conteúdo & Equações */}
      {tab === 'conteudo' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-5">
            {lesson.sections.map((sec, idx) => (
              <section
                key={sec.heading}
                className={`bg-white rounded-lg border p-6 space-y-3 ${
                  sectionIdx === idx ? 'border-[#087EA4]' : 'border-[#DCE3EC]'
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    {sec.claimType && (
                      <div className="text-[11px] font-medium text-[#087EA4] mb-0.5">{sec.claimType}</div>
                    )}
                    <h2 className="font-display text-lg font-bold text-[#0A2540]">{sec.heading}</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleBookmarkSection(idx)}
                    className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-1 rounded border whitespace-nowrap shrink-0 ${
                      sectionIdx === idx
                        ? 'border-[#087EA4] text-[#087EA4] bg-[#087EA4]/5'
                        : 'border-[#DCE3EC] text-slate-500 hover:text-[#0A2540]'
                    }`}
                    title="Salvar ponto de leitura"
                  >
                    <BookmarkCheck className="w-3.5 h-3.5" />
                    {sectionIdx === idx ? 'Ponto salvo' : 'Marcar aqui'}
                  </button>
                </div>
                <p className="text-[15px] text-slate-700 leading-[1.7]">{sec.body}</p>
                {sec.highlight && (
                  <div className="rounded-md bg-[#F0F5FA] border border-[#CBD8E6] px-4 py-3 text-xs font-medium text-[#0A2540]">
                    <strong>Síntese técnica:</strong> {sec.highlight}
                  </div>
                )}
              </section>
            ))}

            <LessonTechnicalDiagram diagramKey={lesson.diagramKey} />

            {lesson.formulas.length > 0 && (
              <div className="bg-white rounded-lg border border-[#DCE3EC] p-6 space-y-4">
                <h2 className="font-display text-lg font-bold text-[#0A2540]">
                  Equações Fundamentais e Rastreabilidade
                </h2>
                <div className="space-y-3">
                  {lesson.formulas.map((f) => (
                    <div key={f.id} className="rounded-md bg-[#F6F8FB] border border-[#DCE3EC] p-4 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#0A2540]">{f.label}</span>
                        <span className="text-slate-500">{f.claimType} · Unidade: {f.units}</span>
                      </div>
                      <div className="font-mono text-base font-semibold text-[#087EA4] py-1 tabular-nums">
                        {f.expression}
                      </div>
                      <div className="text-xs text-slate-600">{f.variables}</div>
                      <div className="text-[11px] text-slate-500">Fonte técnica: {f.source}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <aside className="lg:col-span-4 space-y-4">
            <div className="bg-white rounded-lg border border-[#DCE3EC] overflow-hidden">
              <div className="aspect-[4/3] bg-[#0A2540]">
                <ResilientImage
                  src={discipline.imageUrl}
                  alt={discipline.imageCaption}
                  fallbackTitle={discipline.shortTitle}
                />
              </div>
              <div className="p-4 text-xs text-slate-600 leading-relaxed">
                {discipline.imageCaption}
              </div>
            </div>

            <div className="bg-white rounded-lg border border-[#DCE3EC] p-5 space-y-2.5">
              <h3 className="font-display text-sm font-bold text-[#0A2540]">Sumário da Aula</h3>
              <ul className="space-y-1.5 text-xs">
                {lesson.sections.map((s, idx) => (
                  <li key={s.heading}>
                    <button
                      type="button"
                      onClick={() => handleBookmarkSection(idx)}
                      className={`text-left hover:text-[#087EA4] ${
                        sectionIdx === idx ? 'font-semibold text-[#087EA4]' : 'text-slate-600'
                      }`}
                    >
                      {s.heading}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-white rounded-lg border border-[#DCE3EC] p-5 space-y-2">
              <h3 className="font-display text-sm font-bold text-[#0A2540]">Referências da Aula</h3>
              <ul className="space-y-1.5 text-xs text-slate-600 list-disc pl-4">
                {lesson.references.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </div>
          </aside>
        </div>
      )}

      {/* Tab 2: Videoaula & Podcast */}
      {tab === 'media' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-lg border border-[#DCE3EC] p-6 space-y-4">
            <h2 className="font-display text-base font-bold text-[#0A2540]">
              Videoaula Offline ({lesson.videoDurationLabel})
            </h2>
            {attachedVideos.length > 0 ? (
              attachedVideos.map((vid) => (
                <div key={vid.id} className="space-y-2">
                  <video
                    controls
                    src={URL.createObjectURL(vid.blob!)}
                    className="w-full rounded-md bg-black max-h-72"
                  />
                  <p className="text-xs text-slate-600">{vid.title}</p>
                </div>
              ))
            ) : (
              <div className="rounded-lg bg-[#06182A] text-white p-6 space-y-3">
                <div className="text-xs text-[#00B4D8] font-medium">Repositório local MP4 pronto</div>
                <p className="text-sm font-semibold">{lesson.title}</p>
                <p className="text-xs text-slate-300 leading-relaxed">{lesson.videoSummary}</p>
                <p className="text-[11px] text-slate-400 border-t border-white/10 pt-3">
                  Nenhum arquivo MP4 externo foi importado ainda para esta disciplina. O administrador pode enviar videoaulas MP4 em <strong>Biblioteca Técnica → Enviar arquivo</strong> (armazenamento binário 100% offline no IndexedDB) que aparecerão automaticamente aqui.
                </p>
              </div>
            )}
          </div>

          <div className="bg-white rounded-lg border border-[#DCE3EC] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-[#087EA4]" />
                <h2 className="font-display text-base font-bold text-[#0A2540]">
                  Aula em Áudio / Podcast Offline
                </h2>
              </div>
              <div className="flex items-center gap-1.5">
                {!speaking ? (
                  <button
                    type="button"
                    onClick={handlePlayAudio}
                    className="inline-flex items-center gap-1 rounded-md bg-[#0A2540] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#103558]"
                  >
                    <Play className="w-3.5 h-3.5" />
                    {paused ? 'Retomar' : 'Ouvir síntese'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handlePauseAudio}
                    className="inline-flex items-center gap-1 rounded-md border border-[#DCE3EC] px-3 py-1.5 text-xs font-semibold text-[#0A2540]"
                  >
                    <Pause className="w-3.5 h-3.5" />
                    Pausar
                  </button>
                )}
                {(speaking || paused) && (
                  <button
                    type="button"
                    onClick={handleStopAudio}
                    className="inline-flex items-center gap-1 rounded-md border border-[#DCE3EC] px-2.5 py-1.5 text-xs text-slate-600"
                    aria-label="Parar áudio"
                  >
                    <Square className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
            <div className="rounded-md bg-[#F6F8FB] border border-[#DCE3EC] p-4 text-sm text-slate-700 leading-relaxed">
              <div className="text-[11px] font-semibold text-slate-500 mb-1.5">
                Roteiro narrado (reprodução via síntese local do navegador)
              </div>
              {lesson.audioScript}
            </div>
            {attachedAudios.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-[#DCE3EC]">
                <div className="text-xs font-semibold text-[#0A2540]">Áudios MP3 locais da disciplina</div>
                {attachedAudios.map((aud) => (
                  <div key={aud.id} className="space-y-1">
                    <div className="text-xs text-slate-600">{aud.title}</div>
                    <audio controls src={URL.createObjectURL(aud.blob!)} className="w-full" />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Slides Didáticos */}
      {tab === 'slides' && (
        <div className="bg-white rounded-lg border border-[#DCE3EC] p-6 space-y-5">
          {lesson.slides.length === 0 ? (
            <p className="text-xs text-slate-500">Nenhum slide cadastrado para esta aula.</p>
          ) : (
            <>
              <div className="rounded-lg bg-[#0A2540] text-white p-8 sm:p-12 min-h-[300px] flex flex-col justify-between">
                <div>
                  <div className="text-xs text-[#00B4D8] font-mono tabular-nums">
                    {discipline.code} · Slide {slideIdx + 1} de {lesson.slides.length}
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold mt-2">
                    {lesson.slides[slideIdx].title}
                  </h2>
                  <ul className="mt-6 space-y-3 text-base text-slate-200 list-disc pl-6">
                    {lesson.slides[slideIdx].bullets.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                </div>
                <div className="mt-8 pt-4 border-t border-white/15 text-xs text-[#00B4D8]">
                  <strong>Ponto-chave:</strong> {lesson.slides[slideIdx].keyTakeaway}
                </div>
              </div>
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  disabled={slideIdx === 0}
                  onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#DCE3EC] px-3.5 py-2 text-xs font-semibold text-[#0A2540] disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Slide anterior
                </button>
                <span className="text-xs text-slate-500 tabular-nums">
                  {slideIdx + 1} / {lesson.slides.length}
                </span>
                <button
                  type="button"
                  disabled={slideIdx >= lesson.slides.length - 1}
                  onClick={() => setSlideIdx((i) => Math.min(lesson.slides.length - 1, i + 1))}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#DCE3EC] px-3.5 py-2 text-xs font-semibold text-[#0A2540] disabled:opacity-40"
                >
                  Próximo slide
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Tab 4: Exemplos Resolvidos e Exercícios Propostos */}
      {tab === 'exercicios' && (
        <div className="space-y-6">
          <div className="bg-white rounded-lg border border-[#DCE3EC] p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-[#0A2540]">Exemplos Resolvidos</h2>
            {lesson.solvedExamples.length === 0 ? (
              <p className="text-xs text-slate-500">Esta aula foca em síntese conceitual. Veja os exercícios propostos abaixo ou o banco de 180 questões.</p>
            ) : (
              lesson.solvedExamples.map((ex) => (
                <div key={ex.id} className="rounded-md bg-[#F6F8FB] border border-[#DCE3EC] p-5 space-y-2.5 text-sm">
                  <div className="text-xs text-[#087EA4] font-medium">{ex.claimType}</div>
                  <h3 className="font-display font-bold text-[#0A2540]">{ex.title}</h3>
                  <p className="text-slate-700">{ex.statement}</p>
                  <ol className="list-decimal pl-5 space-y-1 text-slate-700 font-mono text-xs pt-1">
                    {ex.steps.map((st, si) => (
                      <li key={si}>{st}</li>
                    ))}
                  </ol>
                  <div className="text-sm font-semibold text-emerald-800 pt-1">
                    Resultado: {ex.result}
                  </div>
                  <p className="text-xs text-slate-500">{ex.note}</p>
                </div>
              ))
            )}
          </div>

          <div className="bg-white rounded-lg border border-[#DCE3EC] p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-[#0A2540]">Exercícios Propostos</h2>
            {lesson.proposedExercises.map((pe, idx) => (
              <div key={idx} className="rounded-md border border-[#DCE3EC] p-4 space-y-2 text-sm">
                <div className="font-medium text-[#0A2540]">
                  {idx + 1}. {pe.prompt}
                </div>
                <div className="text-xs text-slate-500">Dica: {pe.hint}</div>
                <button
                  type="button"
                  onClick={() =>
                    setRevealedAnswers((prev) => ({ ...prev, [idx]: !prev[idx] }))
                  }
                  className="text-xs font-semibold text-[#087EA4] hover:underline"
                >
                  {revealedAnswers[idx] ? 'Ocultar resposta comentada' : 'Ver resposta esperada'}
                </button>
                {revealedAnswers[idx] && (
                  <div className="rounded bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-900">
                    <strong>Referência de resposta:</strong> {pe.expectedAnswer}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Prev / Next Lesson Footer */}
      <div className="flex items-center justify-between gap-4 pt-2 border-t border-[#DCE3EC]">
        {prevLesson ? (
          <button
            type="button"
            onClick={async () => {
              await persistProgress();
              await onProgressChanged();
              onSelectLesson(prevLesson);
            }}
            className="inline-flex items-center gap-2 rounded-md border border-[#DCE3EC] bg-white px-4 py-2.5 text-xs font-semibold text-[#0A2540] hover:border-[#087EA4]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="truncate max-w-[200px]">{prevLesson.title}</span>
          </button>
        ) : (
          <div />
        )}
        {nextLesson && (
          <button
            type="button"
            onClick={async () => {
              await persistProgress();
              await onProgressChanged();
              onSelectLesson(nextLesson);
            }}
            className="inline-flex items-center gap-2 rounded-md bg-[#0A2540] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#103558]"
          >
            <span className="truncate max-w-[200px]">{nextLesson.title}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};
