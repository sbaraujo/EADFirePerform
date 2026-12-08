import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calculator,
  Database,
  Download,
  Eye,
  EyeOff,
  FileCheck2,
  KeyRound,
  Lock,
  ShieldAlert,
  UserPlus,
  WifiOff,
  X,
} from 'lucide-react';
import { EPCID_IMAGES, VISUAL_GALLERY_META } from '../data/assets';
import { SEED_DISCIPLINES } from '../data/disciplinesMeta';
import type { CourseSettings, UserAccount } from '../types/epcid';
import { db } from '../db/epcidDb';
import { generateId, generateSalt, hashPassword, verifyPassword } from '../utils/crypto';
import { exportUserManualPdf } from '../utils/pdfGenerator';
import { BrandLogoSvg, PWAInstallButton, ResilientImage } from './BrandMark';

interface AuthLandingProps {
  settings: CourseSettings;
  onLoginSuccess: (user: UserAccount) => void;
}

export const AuthLanding: React.FC<AuthLandingProps> = ({ settings, onLoginSuccess }) => {
  const [identifier, setIdentifier] = useState('sygmasms@gmail.com');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [offlineLoading, setOfflineLoading] = useState(false);
  const [exportingManual, setExportingManual] = useState(false);

  // Offline local student quick-registration
  const [showOfflineRegister, setShowOfflineRegister] = useState(false);
  const [offlineName, setOfflineName] = useState('');
  const [offlineCode, setOfflineCode] = useState('');
  const [offlineRegError, setOfflineRegError] = useState('');

  // Administrative access recovery modal
  const [showRecovery, setShowRecovery] = useState(false);
  const [recoveryTarget, setRecoveryTarget] = useState('');
  const [recoveryAdminKey, setRecoveryAdminKey] = useState('');
  const [recoveryNewPass, setRecoveryNewPass] = useState('');
  const [recoveryMsg, setRecoveryMsg] = useState('');
  const [recoveryErr, setRecoveryErr] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const trimmed = identifier.trim().toLowerCase();
    if (!trimmed || !password) {
      setError('Informe sua identificação (e-mail ou matrícula) e senha.');
      return;
    }

    setLoading(true);
    try {
      const users = await db.users.toArray();
      const user = users.find(
        (u) =>
          u.email.toLowerCase() === trimmed ||
          u.registrationCode.toLowerCase() === trimmed
      );
      if (!user) {
        setError('Usuário não encontrado no banco de dados local.');
        return;
      }
      if (!user.active) {
        setError('Acesso bloqueado pela administração acadêmica.');
        return;
      }
      const valid = await verifyPassword(password, user.passwordSalt, user.passwordHash);
      if (!valid) {
        setError('Senha incorreta. Em caso de perda, utilize a recuperação administrativa.');
        return;
      }

      const now = new Date().toISOString();
      await db.users.update(user.id, { lastLoginAt: now });
      onLoginSuccess({ ...user, lastLoginAt: now });
    } catch {
      setError('Falha ao consultar o banco IndexedDB local.');
    } finally {
      setLoading(false);
    }
  };

  const handleOfflineStudentAccess = async () => {
    setError('');
    setOfflineLoading(true);
    try {
      const users = await db.users.toArray();
      const now = new Date().toISOString();
      let student = users.find(
        (u) => u.email.toLowerCase() === 'aluno@universygma.edu.br' && u.active
      );
      if (!student) {
        student = users.find((u) => u.role === 'student' && u.active);
      }
      if (!student) {
        const salt = generateSalt();
        const randomSecret = generateSalt(24);
        const hash = await hashPassword(randomSecret, salt);
        const created: UserAccount = {
          id: generateId('usr'),
          registrationCode: 'EPCID-2026-001',
          name: 'Aluno Offline EPCID',
          email: 'aluno@universygma.edu.br',
          role: 'student',
          passwordHash: hash,
          passwordSalt: salt,
          active: true,
          enrolledAt: now,
          organization: 'Acesso Offline Local · UNIVERSYGMA',
          lastLoginAt: now,
          updatedAt: now,
        };
        await db.users.add(created);
        student = created;
      } else {
        await db.users.update(student.id, { lastLoginAt: now });
        student = { ...student, lastLoginAt: now };
      }
      onLoginSuccess(student);
    } catch {
      setError('Não foi possível iniciar o acesso offline no banco IndexedDB local.');
    } finally {
      setOfflineLoading(false);
    }
  };

  const handleOfflineStudentRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setOfflineRegError('');
    const cleanName = offlineName.trim();
    if (cleanName.length < 3) {
      setOfflineRegError('Informe seu nome completo (mínimo 3 caracteres) para emissão de relatórios e certificados.');
      return;
    }
    setOfflineLoading(true);
    try {
      const users = await db.users.toArray();
      const now = new Date().toISOString();
      let regCode = offlineCode.trim().toUpperCase();
      if (!regCode) {
        const nextNum = users.filter((u) => u.role === 'student').length + 1;
        let candidate = `EPCID-2026-${String(nextNum).padStart(3, '0')}`;
        let suffix = nextNum;
        while (users.some((u) => u.registrationCode.toUpperCase() === candidate)) {
          suffix += 1;
          candidate = `EPCID-2026-${String(suffix).padStart(3, '0')}`;
        }
        regCode = candidate;
      } else if (users.some((u) => u.registrationCode.toUpperCase() === regCode)) {
        setOfflineRegError(`A matrícula ${regCode} já está cadastrada neste dispositivo.`);
        return;
      }

      const slug = cleanName
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '.')
        .replace(/^\.+|\.+$/g, '')
        .slice(0, 28);
      const uniqueTag = Date.now().toString(36).slice(-4);
      const localEmail = `${slug || 'aluno'}.${uniqueTag}@offline.universygma.local`;
      const salt = generateSalt();
      const randomSecret = generateSalt(24);
      const hash = await hashPassword(randomSecret, salt);

      const newStudent: UserAccount = {
        id: generateId('usr'),
        registrationCode: regCode,
        name: cleanName,
        email: localEmail,
        role: 'student',
        passwordHash: hash,
        passwordSalt: salt,
        active: true,
        enrolledAt: now,
        organization: 'Discente · Modo Offline Local',
        lastLoginAt: now,
        updatedAt: now,
      };
      await db.users.add(newStudent);
      onLoginSuccess(newStudent);
    } catch {
      setOfflineRegError('Falha ao criar perfil local de aluno no IndexedDB.');
    } finally {
      setOfflineLoading(false);
    }
  };

  const handleDownloadManual = async () => {
    setExportingManual(true);
    try {
      await exportUserManualPdf(settings);
    } finally {
      setExportingManual(false);
    }
  };

  const handleAdminRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecoveryMsg('');
    setRecoveryErr('');
    if (!recoveryTarget.trim() || !recoveryAdminKey || recoveryNewPass.length < 6) {
      setRecoveryErr('Preencha o e-mail/matrícula, a senha de um administrador ativo e a nova senha (mínimo 6 caracteres).');
      return;
    }
    const users = await db.users.toArray();
    const admins = users.filter((u) => u.role === 'admin' && u.active);
    let adminValid = false;
    for (const adm of admins) {
      if (await verifyPassword(recoveryAdminKey, adm.passwordSalt, adm.passwordHash)) {
        adminValid = true;
        break;
      }
    }
    if (!adminValid) {
      setRecoveryErr('Senha de autorização administrativa inválida.');
      return;
    }
    const target = users.find(
      (u) =>
        u.email.toLowerCase() === recoveryTarget.trim().toLowerCase() ||
        u.registrationCode.toLowerCase() === recoveryTarget.trim().toLowerCase()
    );
    if (!target) {
      setRecoveryErr('Conta de destino não localizada no banco local.');
      return;
    }
    const newSalt = generateSalt();
    const newHash = await hashPassword(recoveryNewPass, newSalt);
    await db.users.update(target.id, {
      passwordSalt: newSalt,
      passwordHash: newHash,
      active: true,
      updatedAt: new Date().toISOString(),
    });
    setRecoveryMsg(`Senha redefinida com sucesso para ${target.name} (${target.registrationCode}).`);
    setRecoveryNewPass('');
    setRecoveryAdminKey('');
  };

  return (
    <div className="min-h-screen bg-[#F6F8FB] text-[#0A2540]">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-[#0A2540] border-b border-white/10">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#inicio"
            className="flex items-center gap-2.5 font-display text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            <BrandLogoSvg className="w-9 h-9 rounded-sm" />
            <span>UNIVERSYGMA EPCID</span>
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300">
            <a href="#sobre" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              O Curso
            </a>
            <a href="#matriz" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Matriz Curricular
            </a>
            <a href="#laboratorio" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Engineering Lab
            </a>
            <a href="#offline" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Arquitetura Offline
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <a
              href="#acesso"
              className="px-4 py-2 rounded-md bg-[#087EA4] text-xs font-semibold text-white hover:bg-[#066382] transition-colors whitespace-nowrap shrink-0"
            >
              Acessar Portal
            </a>
          </div>
        </div>
      </header>

      {/* Hero Split: Engineered Presentation + Access Gate */}
      <section id="inicio" className="bg-[#0A2540] text-white border-b border-white/10">
        <div className="max-w-7xl mx-auto px-6 py-12 lg:py-16 grid lg:grid-cols-12 gap-10 items-stretch">
          {/* Left Visual & Course Presentation */}
          <div className="lg:col-span-7 flex flex-col justify-between gap-8">
            <div className="space-y-4">
              <p className="text-xs font-medium text-[#00B4D8] tracking-wide">
                UNIVERSYGMA – SCIE Engineering Academy · SYGMA SMS
              </p>
              <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.65rem] font-bold leading-[1.12] tracking-tight text-white">
                Performance-Based Fire Safety Engineering
              </h1>
              <p className="text-base text-slate-300 max-w-2xl leading-relaxed">
                Pós-Graduação em Engenharia de Proteção Contra Incêndio por Desempenho. Plataforma EAD offline-first com 9 disciplinas técnicas, 18 simuladores de engenharia, banco de 180 questões, biblioteca binária local e emissão de relatórios PDF.
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300 tabular-nums pt-1">
                <span>360 horas</span>
                <span aria-hidden="true">·</span>
                <span>12 meses</span>
                <span aria-hidden="true">·</span>
                <span>9 disciplinas (40 h cada)</span>
                <span aria-hidden="true">·</span>
                <span>Coordenação: {settings.coordinatorName}</span>
              </div>
            </div>

            <div className="relative rounded-lg overflow-hidden border border-white/15 bg-[#06182A] aspect-[16/9]">
              <ResilientImage
                src={EPCID_IMAGES.heroCfd}
                alt="Visualização científica CFD de pluma térmica em átrio multipavimento"
                fallbackTitle="Modelagem CFD · Engenharia por Desempenho"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#06182A]/90 via-[#06182A]/50 to-transparent p-4">
                <p className="text-xs text-slate-200">
                  FIG-EPCID-01 · Simulação CFD de escoamento térmico e controle de fumaça em átrio multipavimento · Acervo UNIVERSYGMA
                </p>
              </div>
            </div>
          </div>

          {/* Right Login Gate */}
          <div id="acesso" className="lg:col-span-5 flex flex-col justify-center">
            <div className="bg-white text-[#0A2540] rounded-lg border border-[#DCE3EC] p-7 sm:p-8 shadow-sm">
              <div className="flex items-start justify-between gap-4 pb-5 border-b border-[#DCE3EC]">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#0A2540]">
                    Acesso ao Ambiente EAD
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Autenticação local persistida em IndexedDB (PBKDF2-SHA256)
                  </p>
                </div>
                <Lock className="w-5 h-5 text-[#087EA4] shrink-0 mt-0.5" />
              </div>

              <form onSubmit={handleLogin} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="epcid-id" className="block text-xs font-semibold text-[#0A2540] mb-1.5">
                    Identificação do usuário (e-mail ou matrícula)
                  </label>
                  <input
                    id="epcid-id"
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="sygmasms@gmail.com ou matrícula"
                    className="w-full h-10 rounded-md border border-[#CBD5E1] bg-white px-3 text-sm text-[#0A2540] placeholder:text-slate-400 focus:border-[#087EA4] focus:outline-none"
                    autoComplete="username"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="epcid-pass" className="text-xs font-semibold text-[#0A2540]">
                      Senha de acesso
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setShowRecovery(true);
                        setRecoveryMsg('');
                        setRecoveryErr('');
                      }}
                      className="text-xs text-[#087EA4] hover:underline whitespace-nowrap"
                    >
                      Recuperação administrativa
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      id="epcid-pass"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Digite sua senha"
                      className="w-full h-10 rounded-md border border-[#CBD5E1] bg-white pl-3 pr-10 text-sm text-[#0A2540] placeholder:text-slate-400 focus:border-[#087EA4] focus:outline-none"
                      autoComplete="current-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-[#0A2540] p-1"
                      aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {error && (
                  <div role="alert" className="rounded-md bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-800">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-11 rounded-md bg-[#0A2540] text-sm font-semibold text-white hover:bg-[#103558] transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  <span>{loading ? 'Verificando credenciais...' : 'Entrar na plataforma'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              {/* Acesso Offline Imediato para Alunos */}
              <div className="mt-6 pt-5 border-t border-[#DCE3EC] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#0A2540] flex items-center gap-1.5">
                    <WifiOff className="w-3.5 h-3.5 text-[#087EA4]" />
                    Acesso Offline para Alunos
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setShowOfflineRegister((v) => !v);
                      setOfflineRegError('');
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#087EA4] hover:underline whitespace-nowrap"
                  >
                    <UserPlus className="w-3 h-3" />
                    {showOfflineRegister ? 'Ocultar cadastro' : 'Novo aluno neste dispositivo'}
                  </button>
                </div>

                <button
                  type="button"
                  disabled={offlineLoading}
                  onClick={handleOfflineStudentAccess}
                  className="w-full h-10 rounded-md border border-[#087EA4] bg-[#F0F7FA] text-xs font-semibold text-[#0A2540] hover:bg-[#E1F0F6] transition-colors flex items-center justify-center gap-2 disabled:opacity-60 whitespace-nowrap"
                >
                  <span>
                    {offlineLoading
                      ? 'Preparando ambiente offline...'
                      : 'Entrar como Aluno Offline (Acesso Imediato)'}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#087EA4]" />
                </button>

                {showOfflineRegister && (
                  <form
                    onSubmit={handleOfflineStudentRegister}
                    className="rounded-md border border-[#DCE3EC] bg-[#F6F8FB] p-3.5 space-y-2.5"
                  >
                    <div className="text-[11px] text-slate-600 leading-snug">
                      Cadastre seu nome localmente para que apostilas, histórico e certificados exibam sua identificação.
                    </div>
                    <div>
                      <label htmlFor="offline-name" className="block text-[11px] font-semibold text-[#0A2540] mb-1">
                        Nome completo *
                      </label>
                      <input
                        id="offline-name"
                        type="text"
                        value={offlineName}
                        onChange={(e) => setOfflineName(e.target.value)}
                        placeholder="Ex.: Eng. Maria Silva"
                        className="w-full h-9 rounded-md border border-[#CBD5E1] bg-white px-2.5 text-xs text-[#0A2540] focus:border-[#087EA4] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="offline-code" className="block text-[11px] font-semibold text-[#0A2540] mb-1">
                        Matrícula (opcional — gerada automaticamente)
                      </label>
                      <input
                        id="offline-code"
                        type="text"
                        value={offlineCode}
                        onChange={(e) => setOfflineCode(e.target.value)}
                        placeholder="Ex.: EPCID-2026-002"
                        className="w-full h-9 rounded-md border border-[#CBD5E1] bg-white px-2.5 text-xs font-mono text-[#0A2540] uppercase focus:border-[#087EA4] focus:outline-none"
                      />
                    </div>
                    {offlineRegError && (
                      <p className="text-[11px] text-red-700 bg-red-50 border border-red-200 rounded px-2.5 py-1.5">
                        {offlineRegError}
                      </p>
                    )}
                    <button
                      type="submit"
                      disabled={offlineLoading}
                      className="w-full h-9 rounded-md bg-[#087EA4] text-xs font-semibold text-white hover:bg-[#066382] transition-colors disabled:opacity-60"
                    >
                      Criar perfil local e entrar
                    </button>
                  </form>
                )}
              </div>

              <div className="mt-4 flex items-start gap-2.5 rounded-md bg-[#F6F8FB] border border-[#DCE3EC] p-3 text-[11px] text-slate-600 leading-relaxed">
                <ShieldAlert className="w-4 h-4 text-[#C2410C] shrink-0 mt-0.5" />
                <span>
                  <strong>Nota de segurança offline:</strong> as senhas são armazenadas com hash PBKDF2-SHA256 e salt exclusivo no dispositivo. Contudo, autenticação exclusivamente local não substitui controle de acesso remoto inviolável contra inspeção de arquivos ou compartilhamento de credenciais.
                </span>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={exportingManual}
                  onClick={handleDownloadManual}
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#087EA4] hover:underline whitespace-nowrap disabled:opacity-60"
                >
                  <Download className="w-3.5 h-3.5" />
                  {exportingManual ? 'Gerando Manual PDF...' : 'Baixar Manual do Usuário (PDF)'}
                </button>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-500 font-mono">v{settings.contentVersion}</span>
                  <PWAInstallButton variant="light" />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Full-width 4-column institutional proof strip */}
        <div className="border-t border-white/10 bg-[#06182A]">
          <div className="max-w-7xl mx-auto px-6 py-5 grid grid-cols-2 lg:grid-cols-4 gap-6 text-sm tabular-nums">
            <div>
              <div className="font-display text-2xl font-bold text-white">360 h</div>
              <div className="text-xs text-slate-400 mt-0.5">Carga horária · 9 disciplinas de 40 h</div>
            </div>
            <div>
              <div className="font-display text-2xl font-bold text-white">18</div>
              <div className="text-xs text-slate-400 mt-0.5">Simuladores no Engineering Lab</div>
            </div>
            <div>
              <div className="font-display text-2xl font-bold text-white">180</div>
              <div className="text-xs text-slate-400 mt-0.5">Questões comentadas (20/disciplina)</div>
            </div>
            <div>
              <div className="font-display text-2xl font-bold text-white">100%</div>
              <div className="text-xs text-slate-400 mt-0.5">Armazenamento local IndexedDB + ZIP</div>
            </div>
          </div>
        </div>
      </section>

      {/* About / Core Capabilities */}
      <section id="sobre" className="max-w-7xl mx-auto px-6 py-16 border-b border-[#DCE3EC]">
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl font-bold text-[#0A2540]">
            Ambiente universitário dedicado à Engenharia de Incêndio por Desempenho
          </h2>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            Estruturado para engenheiros, arquitetos e especialistas que necessitam estudar, calcular, simular e gerenciar documentação técnica sem depender de conexão permanente à internet.
          </p>
        </div>

        <div className="mt-10 grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            { icon: BookOpen, title: 'Livro-Texto e 9 Apostilas', desc: 'Conteúdo aprofundado com fórmulas rastreadas, exemplos resolvidos, slides, roteiros em áudio e exportação offline em PDF.' },
            { icon: Calculator, title: 'EPCID Engineering Lab', desc: 'Dezoito calculadoras e simuladores interativos (HRR, t², ISO 834, Heskestad, ASET/RSET, fluxo SFPE, evacuação 2D e árvore de falhas).' },
            { icon: FileCheck2, title: 'Avaliações e Certificação', desc: 'Provas aleatórias sem repetição, feedback pedagógico imediato, boletim, histórico escolar e emissão de PDF com código de verificação.' },
            { icon: Database, title: 'Offline-First e Backup ZIP', desc: 'Persistência integral em IndexedDB com biblioteca binária local (PDF, MP4, MP3, .fds, CSV) e backup/restauração integral em ZIP.' },
          ].map((item) => (
            <div key={item.title} className="bg-white rounded-lg border border-[#DCE3EC] p-6">
              <item.icon className="w-5 h-5 text-[#087EA4] mb-3" />
              <h3 className="font-display text-base font-semibold text-[#0A2540]">{item.title}</h3>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 9-Discipline Curriculum Preview */}
      <section id="matriz" className="max-w-7xl mx-auto px-6 py-16 border-b border-[#DCE3EC]">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-bold text-[#0A2540]">
              Matriz Curricular Obrigatória (360 horas)
            </h2>
            <p className="text-sm text-slate-600 mt-2">
              Nove disciplinas de 40 horas cada, organizadas em módulos e unidades didáticas progressivas com referência ao PPC EPCID.
            </p>
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            Nota mínima: 7,0 · Frequência mínima: 75%
          </div>
        </div>

        <div className="mt-8 grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {SEED_DISCIPLINES.map((d) => (
            <article key={d.id} className="bg-white rounded-lg border border-[#DCE3EC] p-5 flex flex-col justify-between">
              <div>
                <div className="text-xs text-slate-500 tabular-nums">
                  {String(d.order).padStart(2, '0')}. {d.code} · {d.hours} horas
                </div>
                <h3 className="font-display text-base font-semibold text-[#0A2540] mt-1.5 leading-snug">
                  {d.title}
                </h3>
                <p className="text-xs text-slate-600 mt-2 leading-relaxed">{d.summary}</p>
              </div>
              <div className="mt-4 pt-3 border-t border-[#EDF1F6] text-xs text-[#087EA4] font-medium">
                20 questões no banco · Apostila PDF
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Lab & Offline Footer Showcase */}
      <section id="laboratorio" className="max-w-7xl mx-auto px-6 py-16 border-b border-[#DCE3EC]">
        <div className="grid lg:grid-cols-2 gap-8 items-stretch">
          <div className="rounded-lg overflow-hidden border border-[#DCE3EC] bg-[#0A2540]">
            <ResilientImage
              src={EPCID_IMAGES.cfdTunnelMesh}
              alt="Malha computacional CFD e ventilação longitudinal em túnel"
              fallbackTitle="Modelagem CFD e Simuladores"
              className="w-full h-full object-cover min-h-[260px]"
            />
          </div>
          <div id="offline" className="bg-white rounded-lg border border-[#DCE3EC] p-8 flex flex-col justify-between">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#0A2540]">
                Rigor físico, rastreabilidade e operação desconectada
              </h2>
              <p className="text-sm text-slate-600 mt-3 leading-relaxed">
                Cada equação e simulador do EPCID Engineering Lab explicita unidades no SI, hipóteses, limitações e fonte bibliográfica verificável (SFPE, ISO, EN, ABNT, NIST). Ferramentas didáticas simplificadas jamais são apresentadas como substitutas de softwares validados como FDS, FireFOAM, SAFIR ou Pathfinder.
              </p>
              <ul className="mt-5 space-y-2 text-sm text-slate-700">
                <li>• Service Worker + Web App Manifest (instalável em Windows, macOS, Linux, Android e iOS).</li>
                <li>• Arquitetura preparada para empacotamento Windows desktop (.EXE) via Electron.</li>
                <li>• Exportação e restauração não destrutiva de atualizações de conteúdo.</li>
              </ul>
            </div>
            <div className="mt-6 pt-4 border-t border-[#DCE3EC] flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-500">Coordenação: {settings.coordinatorName}</span>
              <a
                href="#acesso"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#087EA4] hover:underline"
              >
                Ir para o acesso <ArrowRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>

        {/* Acervo Visual Técnico — 6 imagens experimentais e CFD anexadas */}
        <div className="mt-14">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
            <div>
              <h3 className="font-display text-xl font-bold text-[#0A2540]">
                Acervo Visual Técnico Incorporado ao Livro-Texto
              </h3>
              <p className="text-sm text-slate-600 mt-1">
                Registros experimentais e visualizações computacionais 3D integrados às disciplinas, biblioteca offline e exportação PDF.
              </p>
            </div>
            <span className="text-xs text-slate-500 tabular-nums whitespace-nowrap">
              FIG-EPCID-07 a FIG-EPCID-12 · 12 figuras totais
            </span>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {VISUAL_GALLERY_META.slice(6).map((fig) => (
              <figure
                key={fig.id}
                className="bg-white rounded-lg border border-[#DCE3EC] overflow-hidden flex flex-col"
              >
                <div className="aspect-[16/10] bg-[#06182A] overflow-hidden">
                  <ResilientImage
                    src={fig.url}
                    alt={fig.title}
                    fallbackTitle={fig.figureCode}
                    className="w-full h-full object-cover"
                  />
                </div>
                <figcaption className="p-4 flex-1 flex flex-col justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-mono text-[#087EA4] font-semibold">
                      {fig.figureCode}
                    </div>
                    <div className="font-display text-sm font-semibold text-[#0A2540] mt-0.5 leading-snug">
                      {fig.title}
                    </div>
                    <p className="text-xs text-slate-600 mt-1.5 leading-relaxed line-clamp-2">
                      {fig.caption}
                    </p>
                  </div>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      <footer className="max-w-7xl mx-auto px-6 py-8 text-xs text-slate-500 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <strong className="text-[#0A2540]">UNIVERSYGMA – SCIE ENGINEERING ACADEMY</strong> · SYGMA SMS – Artificial Intelligence Systems
        </div>
        <div className="max-w-md text-left sm:text-right">
          Emissão de certificação Lato Sensu condicionada à instituição credenciada e requisitos legais vigentes.
        </div>
      </footer>

      {/* Administrative Recovery Modal */}
      {showRecovery && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-lg bg-white border border-[#DCE3EC] p-6 text-[#0A2540]">
            <div className="flex items-center justify-between pb-3 border-b border-[#DCE3EC]">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#087EA4]" />
                <h3 className="font-display text-base font-bold">Recuperação Administrativa Local</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowRecovery(false)}
                className="p-1 text-slate-500 hover:text-[#0A2540]"
                aria-label="Fechar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 mt-3 leading-relaxed">
              Como a plataforma opera 100% offline (sem servidor de e-mail), a redefinição de senha exige a confirmação de uma senha de Administrador cadastrado neste dispositivo.
            </p>
            <form onSubmit={handleAdminRecovery} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">E-mail ou matrícula do usuário</label>
                <input
                  type="text"
                  value={recoveryTarget}
                  onChange={(e) => setRecoveryTarget(e.target.value)}
                  placeholder="sygmasms@gmail.com ou matrícula"
                  className="w-full h-9 rounded-md border border-[#CBD5E1] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Senha do Administrador autorizador</label>
                <input
                  type="password"
                  value={recoveryAdminKey}
                  onChange={(e) => setRecoveryAdminKey(e.target.value)}
                  placeholder="Senha atual do perfil Admin"
                  className="w-full h-9 rounded-md border border-[#CBD5E1] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Nova senha (mín. 6 caracteres)</label>
                <input
                  type="password"
                  value={recoveryNewPass}
                  onChange={(e) => setRecoveryNewPass(e.target.value)}
                  placeholder="Digite a nova senha"
                  className="w-full h-9 rounded-md border border-[#CBD5E1] px-3 text-sm"
                />
              </div>
              {recoveryErr && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded px-3 py-2">{recoveryErr}</p>
              )}
              {recoveryMsg && (
                <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded px-3 py-2">{recoveryMsg}</p>
              )}
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowRecovery(false)}
                  className="px-3.5 py-2 rounded-md border border-[#DCE3EC] text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Fechar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-md bg-[#0A2540] text-xs font-semibold text-white hover:bg-[#103558]"
                >
                  Redefinir senha
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
