import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookMarked,
  BookOpen,
  Building2,
  Calculator,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Database,
  FileBarChart,
  FolderArchive,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Shield,
  X,
} from 'lucide-react';
import { AcademicHistoryView } from './components/AcademicHistoryView';
import { AdminView } from './components/AdminView';
import { AssessmentsView } from './components/AssessmentsView';
import { AuthLanding } from './components/AuthLanding';
import { BackupView } from './components/BackupView';
import { BrandLogoSvg, OfflineIndicator, PWAInstallButton } from './components/BrandMark';
import { CertificatesView } from './components/CertificatesView';
import { DashboardView } from './components/DashboardView';
import { DisciplinesView } from './components/DisciplinesView';
import { EngineeringLab } from './components/EngineeringLab';
import { InstitutionalView } from './components/InstitutionalView';
import { LessonRoom } from './components/LessonRoom';
import { LibraryView } from './components/LibraryView';
import { TextbookView } from './components/TextbookView';
import { TutoringView } from './components/TutoringView';
import { DEFAULT_COURSE_SETTINGS, db, initializeDatabase, logAudit } from './db/epcidDb';
import type {
  AppView,
  AuditLogEntry,
  BibliographyItem,
  CertificateRecord,
  CourseModule,
  CourseSettings,
  Discipline,
  ExamAttempt,
  GlossaryTerm,
  Lesson,
  LessonProgress,
  LibraryFile,
  Question,
  SavedSimulation,
  TutorMessage,
  UserAccount,
} from './types/epcid';
import { generateId } from './utils/crypto';

const SESSION_STORAGE_KEY = 'universygma_epcid_session_id';

interface NavItem {
  id: AppView;
  label: string;
  icon: React.ReactNode;
  group: 'Acadêmico' | 'Prática & Avaliação' | 'Sistema';
  roles?: UserAccount['role'][];
}

const VIEW_TITLES: Record<AppView, string> = {
  dashboard: 'Painel Geral do Curso',
  institutional: 'Institucional & Manual do Aluno',
  disciplines: 'Disciplinas (9 × 40 h)',
  lesson: 'Sala de Aula Offline',
  textbook: 'Livro-Texto & Apostilas',
  library: 'Biblioteca Digital Offline',
  lab: 'EPCID Engineering Lab',
  assessments: 'Avaliações & Simulados',
  history: 'Histórico, Notas & Frequência',
  tutoring: 'Tutoria Offline',
  certificates: 'Certificados & Declarações',
  backup: 'Backup, Integridade & Atualizações',
  admin: 'Gestão Acadêmica & Administração',
};

export default function App() {
  const [booting, setBooting] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);

  // Auth & Navigation
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [view, setView] = useState<AppView>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Cross-view routing state
  const [selectedDisciplineId, setSelectedDisciplineId] = useState<string | null>(null);
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const [activeLabToolId, setActiveLabToolId] = useState<string | undefined>(undefined);
  const [examDisciplineId, setExamDisciplineId] = useState<string | undefined>(undefined);

  // IndexedDB state
  const [settings, setSettings] = useState<CourseSettings>(DEFAULT_COURSE_SETTINGS);
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [disciplines, setDisciplines] = useState<Discipline[]>([]);
  const [modules, setModules] = useState<CourseModule[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [progress, setProgress] = useState<LessonProgress[]>([]);
  const [libraryFiles, setLibraryFiles] = useState<LibraryFile[]>([]);
  const [bibliography, setBibliography] = useState<BibliographyItem[]>([]);
  const [glossary, setGlossary] = useState<GlossaryTerm[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [attempts, setAttempts] = useState<ExamAttempt[]>([]);
  const [simulations, setSimulations] = useState<SavedSimulation[]>([]);
  const [tutorMessages, setTutorMessages] = useState<TutorMessage[]>([]);
  const [certificates, setCertificates] = useState<CertificateRecord[]>([]);
  const [auditLog, setAuditLog] = useState<AuditLogEntry[]>([]);

  const refreshData = useCallback(async () => {
    const [
      st,
      usrs,
      discs,
      mods,
      les,
      prog,
      files,
      bib,
      glos,
      qs,
      atts,
      sims,
      msgs,
      certs,
      aud,
    ] = await Promise.all([
      db.courseSettings.get('primary'),
      db.users.toArray(),
      db.disciplines.toArray(),
      db.modules.toArray(),
      db.lessons.toArray(),
      db.lessonProgress.toArray(),
      db.libraryFiles.toArray(),
      db.bibliography.toArray(),
      db.glossary.toArray(),
      db.questions.toArray(),
      db.examAttempts.toArray(),
      db.simulations.toArray(),
      db.tutorMessages.toArray(),
      db.certificates.toArray(),
      db.auditLog.toArray(),
    ]);

    if (st) setSettings(st);
    setUsers(usrs);
    setDisciplines(discs);
    setModules(mods);
    setLessons(les);
    setProgress(prog);
    setLibraryFiles(files);
    setBibliography(bib);
    setGlossary(glos);
    setQuestions(qs);
    setAttempts(atts);
    setSimulations(sims);
    setTutorMessages(msgs);
    setCertificates(certs);
    setAuditLog(aud);

    // Keep current user record synced if modified in Admin
    setCurrentUser((prev) => {
      if (!prev) return null;
      const updated = usrs.find((u) => u.id === prev.id);
      if (!updated || !updated.active) return null;
      return updated;
    });
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await initializeDatabase();
        await refreshData();

        // Restore valid local session
        const savedSessionId = localStorage.getItem(SESSION_STORAGE_KEY);
        if (savedSessionId) {
          const sess = await db.sessions.get(savedSessionId);
          if (sess && sess.expiresAt > new Date().toISOString()) {
            const usr = await db.users.get(sess.userId);
            if (usr && usr.active && mounted) {
              setCurrentUser(usr);
            }
          } else {
            if (sess) await db.sessions.delete(savedSessionId);
            localStorage.removeItem(SESSION_STORAGE_KEY);
          }
        }
      } catch (err) {
        if (mounted) {
          setBootError(err instanceof Error ? err.message : 'Falha ao inicializar banco IndexedDB local.');
        }
      } finally {
        if (mounted) setBooting(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [refreshData]);

  const handleLoginSuccess = async (user: UserAccount) => {
    const now = new Date();
    const expires = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
    const sessionId = generateId('sess');
    await db.sessions.put({
      id: sessionId,
      userId: user.id,
      createdAt: now.toISOString(),
      expiresAt: expires.toISOString(),
    });
    await db.users.update(user.id, { lastLoginAt: now.toISOString() });
    await logAudit(user, 'LOGIN_LOCAL', 'session', sessionId, `Perfil: ${user.role}`);
    localStorage.setItem(SESSION_STORAGE_KEY, sessionId);
    setCurrentUser(user);
    setView('dashboard');
    await refreshData();
  };

  const handleLogout = async () => {
    const savedSessionId = localStorage.getItem(SESSION_STORAGE_KEY);
    if (savedSessionId) {
      await db.sessions.delete(savedSessionId);
      localStorage.removeItem(SESSION_STORAGE_KEY);
    }
    if (currentUser) {
      await logAudit(currentUser, 'LOGOUT_LOCAL', 'session', savedSessionId || 'local', 'Sessão encerrada');
    }
    setCurrentUser(null);
    setActiveLessonId(null);
    setSelectedDisciplineId(null);
    setMobileMenuOpen(false);
  };

  const handleUpdateSettings = async (partial: Partial<CourseSettings>) => {
    const next: CourseSettings = {
      ...settings,
      ...partial,
      updatedAt: new Date().toISOString(),
    };
    await db.courseSettings.put(next);
    if (currentUser) {
      await logAudit(currentUser, 'ATUALIZAR_CONFIGURACOES', 'courseSettings', 'primary', Object.keys(partial).join(', '));
    }
    await refreshData();
  };

  const navigateTo = (nextView: AppView) => {
    setView(nextView);
    setMobileMenuOpen(false);
    if (nextView !== 'lesson') {
      setActiveLessonId(null);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openDiscipline = (disciplineId: string) => {
    setSelectedDisciplineId(disciplineId);
    setView('disciplines');
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openLesson = (lesson: Lesson) => {
    setSelectedDisciplineId(lesson.disciplineId);
    setActiveLessonId(lesson.id);
    setView('lesson');
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openExamForDiscipline = (disciplineId: string) => {
    setExamDisciplineId(disciplineId);
    setView('assessments');
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openSimulator = (toolId: string) => {
    setActiveLabToolId(toolId);
    setView('lab');
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const questionCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const q of questions) {
      map[q.disciplineId] = (map[q.disciplineId] || 0) + 1;
    }
    return map;
  }, [questions]);

  const navItems: NavItem[] = useMemo(
    () => [
      { id: 'dashboard', label: 'Painel Geral', icon: <LayoutDashboard className="w-4 h-4 shrink-0" />, group: 'Acadêmico' },
      { id: 'institutional', label: 'Institucional & Manual', icon: <Building2 className="w-4 h-4 shrink-0" />, group: 'Acadêmico' },
      { id: 'disciplines', label: 'Disciplinas (9)', icon: <BookOpen className="w-4 h-4 shrink-0" />, group: 'Acadêmico' },
      { id: 'textbook', label: 'Livro-Texto & Apostilas', icon: <BookMarked className="w-4 h-4 shrink-0" />, group: 'Acadêmico' },
      { id: 'library', label: 'Biblioteca Digital', icon: <FolderArchive className="w-4 h-4 shrink-0" />, group: 'Acadêmico' },
      { id: 'lab', label: 'Engineering Lab (18)', icon: <Calculator className="w-4 h-4 shrink-0" />, group: 'Prática & Avaliação' },
      { id: 'assessments', label: 'Avaliações & Simulados', icon: <ClipboardCheck className="w-4 h-4 shrink-0" />, group: 'Prática & Avaliação' },
      { id: 'history', label: 'Histórico & Boletim', icon: <FileBarChart className="w-4 h-4 shrink-0" />, group: 'Prática & Avaliação' },
      { id: 'tutoring', label: 'Tutoria Offline', icon: <MessageSquare className="w-4 h-4 shrink-0" />, group: 'Prática & Avaliação' },
      { id: 'certificates', label: 'Certificados', icon: <Award className="w-4 h-4 shrink-0" />, group: 'Prática & Avaliação' },
      { id: 'backup', label: 'Backup & Integridade', icon: <Database className="w-4 h-4 shrink-0" />, group: 'Sistema' },
      {
        id: 'admin',
        label: currentUser?.role === 'admin' ? 'Administração' : 'Painel do Tutor',
        icon: <Shield className="w-4 h-4 shrink-0" />,
        group: 'Sistema',
        roles: ['admin', 'tutor'],
      },
    ],
    [currentUser?.role]
  );

  // Boot state
  if (booting) {
    return (
      <div className="min-h-screen bg-[#0A2540] text-white flex flex-col items-center justify-center p-6 text-center">
        <BrandLogoSvg className="w-14 h-14 mb-4" />
        <h1 className="font-display text-xl font-bold tracking-tight">UNIVERSYGMA EPCID</h1>
        <p className="text-xs text-white/75 mt-1.5">
          Inicializando banco acadêmico offline (IndexedDB · 360 horas · 180 questões)...
        </p>
      </div>
    );
  }

  if (bootError) {
    return (
      <div className="min-h-screen bg-[#F6F8FB] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-lg border border-rose-200 bg-white p-6 space-y-3 text-center">
          <h1 className="font-display text-lg font-bold text-[#0A2540]">Erro ao abrir banco local</h1>
          <p className="text-sm text-slate-600">{bootError}</p>
          <p className="text-xs text-slate-500">
            Verifique se o navegador permite armazenamento IndexedDB (evite modo privado restrito).
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-md bg-[#0A2540] px-4 py-2 text-xs font-semibold text-white hover:bg-[#103558]"
          >
            Tentar novamente
          </button>
        </div>
      </div>
    );
  }

  // Unauthenticated Landing + PBKDF2 Login Gate
  if (!currentUser) {
    return (
      <>
        <AuthLanding settings={settings} onLoginSuccess={handleLoginSuccess} />
        <OfflineIndicator />
      </>
    );
  }

  const activeLesson = activeLessonId ? lessons.find((l) => l.id === activeLessonId) ?? null : null;
  const activeLessonDisc = activeLesson ? disciplines.find((d) => d.id === activeLesson.disciplineId) ?? null : null;
  const activeLessonMod = activeLesson ? modules.find((m) => m.id === activeLesson.moduleId) ?? null : null;
  const activeLessonProgress = activeLesson
    ? progress.find((p) => p.userId === currentUser.id && p.lessonId === activeLesson.id)
    : undefined;

  const visibleNavGroups: ('Acadêmico' | 'Prática & Avaliação' | 'Sistema')[] = [
    'Acadêmico',
    'Prática & Avaliação',
    'Sistema',
  ];

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col bg-[#0A2540] text-white">
      {/* Brand header */}
      <div className="flex h-14 items-center justify-between border-b border-white/10 px-3.5 shrink-0">
        <button
          type="button"
          onClick={() => navigateTo('dashboard')}
          className="flex items-center gap-2.5 text-left min-w-0"
        >
          <BrandLogoSvg className="w-8 h-8 shrink-0" />
          {(!sidebarCollapsed || isMobile) && (
            <div className="min-w-0">
              <div className="font-display text-sm font-bold leading-tight tracking-tight truncate">
                UNIVERSYGMA
              </div>
              <div className="font-mono text-[10px] text-[#00B4D8] truncate">
                EPCID · 360h EAD
              </div>
            </div>
          )}
        </button>
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="p-1.5 text-white/75 hover:text-white"
            aria-label="Fechar menu"
          >
            <X className="w-5 h-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            className="hidden lg:inline-flex p-1 text-white/60 hover:text-white rounded"
            aria-label={sidebarCollapsed ? 'Expandir barra lateral' : 'Recolher barra lateral'}
          >
            {sidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        )}
      </div>

      {/* Navigation links */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5" aria-label="Navegação principal">
        {visibleNavGroups.map((grp) => {
          const items = navItems.filter(
            (item) => item.group === grp && (!item.roles || item.roles.includes(currentUser.role))
          );
          if (items.length === 0) return null;
          return (
            <div key={grp}>
              {(!sidebarCollapsed || isMobile) && (
                <div className="px-2.5 pb-1.5 text-[11px] font-medium text-white/45">
                  {grp}
                </div>
              )}
              <div className="space-y-0.5">
                {items.map((item) => {
                  const isActive =
                    view === item.id || (view === 'lesson' && item.id === 'disciplines');
                  return (
                    <button
                      key={item.id}
                      type="button"
                      title={sidebarCollapsed && !isMobile ? item.label : undefined}
                      onClick={() => {
                        if (item.id === 'disciplines') setSelectedDisciplineId(null);
                        navigateTo(item.id);
                      }}
                      className={`w-full flex items-center gap-2.5 rounded-md px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                        isActive
                          ? 'bg-[#087EA4] text-white font-semibold'
                          : 'text-white/80 hover:bg-white/10 hover:text-white'
                      } ${sidebarCollapsed && !isMobile ? 'justify-center' : ''}`}
                    >
                      {item.icon}
                      {(!sidebarCollapsed || isMobile) && (
                        <span className="truncate">{item.label}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Institutional footer inside sidebar */}
      {(!sidebarCollapsed || isMobile) && (
        <div className="border-t border-white/10 px-3.5 py-3 text-[10px] text-white/55 space-y-0.5 shrink-0">
          <div className="font-semibold text-white/80 truncate">{settings.institutionName}</div>
          <div className="truncate">Coord.: {settings.coordinatorName}</div>
          <div className="font-mono">Versão offline v{settings.contentVersion}</div>
        </div>
      )}
    </div>
  );

  const roleLabel =
    currentUser.role === 'admin'
      ? 'Administrador'
      : currentUser.role === 'tutor'
      ? 'Tutor'
      : 'Discente';

  return (
    <div className="min-h-screen flex bg-[#F6F8FB] text-[#0A2540]">
      {/* Desktop persistent sidebar */}
      <aside
        className={`hidden lg:block sticky top-0 h-screen shrink-0 transition-[width] duration-200 border-r border-[#0A2540] no-print ${
          sidebarCollapsed ? 'w-16' : 'w-64'
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-68 max-w-[85vw] h-full shadow-xl">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main content shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean single-row top utility bar */}
        <header className="sticky top-0 z-30 h-14 bg-white border-b border-[#DCE3EC] px-4 sm:px-6 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 rounded-md border border-[#DCE3EC] text-[#0A2540] hover:bg-[#F6F8FB]"
              aria-label="Abrir menu de navegação"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="font-display text-sm font-semibold text-[#0A2540] truncate">
                {view === 'lesson' && activeLessonDisc
                  ? `${activeLessonDisc.code} · ${activeLesson?.title ?? ''}`
                  : VIEW_TITLES[view]}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton variant="light" />
            <div className="hidden sm:block text-right leading-tight pr-1">
              <div className="text-xs font-semibold text-[#0A2540] max-w-[180px] truncate">
                {currentUser.name}
              </div>
              <div className="text-[11px] text-slate-500">
                {roleLabel} · {currentUser.registrationCode}
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#DCE3EC] bg-white px-2.5 py-1.5 text-xs font-medium text-[#0A2540] hover:bg-[#F6F8FB] transition-colors whitespace-nowrap shrink-0"
              title="Encerrar sessão local"
            >
              <LogOut className="w-3.5 h-3.5 text-slate-500" />
              <span className="hidden sm:inline">Sair</span>
            </button>
          </div>
        </header>

        {/* Active View Viewport */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {view === 'dashboard' && (
            <DashboardView
              user={currentUser}
              settings={settings}
              disciplines={disciplines}
              lessons={lessons}
              progress={progress}
              attempts={attempts}
              simulations={simulations}
              onNavigate={navigateTo}
              onOpenDiscipline={openDiscipline}
              onResumeLesson={openLesson}
            />
          )}

          {view === 'institutional' && (
            <InstitutionalView
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              isAdmin={currentUser.role === 'admin'}
            />
          )}

          {view === 'disciplines' && (
            <DisciplinesView
              user={currentUser}
              settings={settings}
              disciplines={disciplines}
              modules={modules}
              lessons={lessons}
              progress={progress}
              attempts={attempts}
              bibliography={bibliography}
              glossary={glossary}
              libraryFiles={libraryFiles}
              questionCounts={questionCounts}
              selectedDisciplineId={selectedDisciplineId}
              onSelectDiscipline={setSelectedDisciplineId}
              onOpenLesson={openLesson}
              onOpenExam={openExamForDiscipline}
              onOpenSimulator={openSimulator}
            />
          )}

          {view === 'lesson' && activeLesson && activeLessonDisc && activeLessonMod && (
            <LessonRoom
              user={currentUser}
              discipline={activeLessonDisc}
              module={activeLessonMod}
              lesson={activeLesson}
              allDisciplineLessons={lessons
                .filter((l) => l.disciplineId === activeLessonDisc.id)
                .sort((a, b) => a.order - b.order)}
              initialProgress={activeLessonProgress}
              mediaFiles={libraryFiles.filter(
                (f) => f.disciplineId === activeLessonDisc.id || f.disciplineId === 'geral'
              )}
              onBack={() => openDiscipline(activeLessonDisc.id)}
              onSelectLesson={openLesson}
              onProgressChanged={refreshData}
            />
          )}

          {view === 'textbook' && (
            <TextbookView
              settings={settings}
              disciplines={disciplines}
              modules={modules}
              lessons={lessons}
              bibliography={bibliography}
              glossary={glossary}
            />
          )}

          {view === 'library' && (
            <LibraryView
              user={currentUser}
              disciplines={disciplines}
              files={libraryFiles}
              bibliography={bibliography}
              glossary={glossary}
              onRefresh={refreshData}
            />
          )}

          {view === 'lab' && (
            <EngineeringLab
              currentUser={currentUser}
              disciplines={disciplines}
              simulations={simulations}
              settings={settings}
              initialToolId={activeLabToolId}
              onDataChanged={refreshData}
            />
          )}

          {view === 'assessments' && (
            <AssessmentsView
              currentUser={currentUser}
              disciplines={disciplines}
              questions={questions}
              attempts={attempts}
              settings={settings}
              initialDisciplineId={examDisciplineId}
              onDataChanged={refreshData}
            />
          )}

          {view === 'history' && (
            <AcademicHistoryView
              currentUser={currentUser}
              disciplines={disciplines}
              lessons={lessons}
              progress={progress}
              attempts={attempts}
              simulations={simulations}
              settings={settings}
              onOpenDiscipline={openDiscipline}
            />
          )}

          {view === 'tutoring' && (
            <TutoringView
              currentUser={currentUser}
              disciplines={disciplines}
              lessons={lessons}
              messages={tutorMessages}
              onDataChanged={refreshData}
            />
          )}

          {view === 'certificates' && (
            <CertificatesView
              currentUser={currentUser}
              users={users}
              disciplines={disciplines}
              lessons={lessons}
              progress={progress}
              attempts={attempts}
              certificates={certificates}
              settings={settings}
              onDataChanged={refreshData}
            />
          )}

          {view === 'backup' && (
            <BackupView
              currentUser={currentUser}
              settings={settings}
              onDataChanged={refreshData}
            />
          )}

          {view === 'admin' && (currentUser.role === 'admin' || currentUser.role === 'tutor') && (
            <AdminView
              currentUser={currentUser}
              users={users}
              disciplines={disciplines}
              modules={modules}
              lessons={lessons}
              questions={questions}
              attempts={attempts}
              auditLog={auditLog}
              settings={settings}
              onDataChanged={refreshData}
            />
          )}
        </main>

        {/* Subtle institutional footer */}
        <footer className="border-t border-[#DCE3EC] bg-white px-6 py-3 text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2 no-print">
          <span>
            {settings.institutionName} · {settings.partnerName} · Coordenação: {settings.coordinatorName}
          </span>
          <span className="font-mono">
            EAD Offline-First (IndexedDB) · Conteúdo v{settings.contentVersion}
          </span>
        </footer>
      </div>

      <OfflineIndicator />
    </div>
  );
}
