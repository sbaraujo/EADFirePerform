import Dexie, { type Table } from 'dexie';
import { SEED_DISCIPLINES, SEED_MODULES } from '../data/disciplinesMeta';
import { LESSONS_PART_1 } from '../data/lessonsPart1';
import { LESSONS_PART_2 } from '../data/lessonsPart2';
import { QUESTIONS_PART_1 } from '../data/questionsPart1';
import { QUESTIONS_PART_2 } from '../data/questionsPart2';
import { SEED_BIBLIOGRAPHY, SEED_GLOSSARY, SEED_LIBRARY_FILES } from '../data/referencesData';
import type {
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
  SessionRecord,
  TutorMessage,
  UserAccount,
} from '../types/epcid';
import { generateId, generateSalt, hashPassword } from '../utils/crypto';

export const CURRENT_SCHEMA_VERSION = 1;
export const CURRENT_CONTENT_VERSION = '2026.2.0';

export class UniversygmaEpcidDB extends Dexie {
  users!: Table<UserAccount, string>;
  sessions!: Table<SessionRecord, string>;
  disciplines!: Table<Discipline, string>;
  modules!: Table<CourseModule, string>;
  lessons!: Table<Lesson, string>;
  lessonProgress!: Table<LessonProgress, string>;
  libraryFiles!: Table<LibraryFile, string>;
  bibliography!: Table<BibliographyItem, string>;
  glossary!: Table<GlossaryTerm, string>;
  questions!: Table<Question, string>;
  examAttempts!: Table<ExamAttempt, string>;
  simulations!: Table<SavedSimulation, string>;
  tutorMessages!: Table<TutorMessage, string>;
  certificates!: Table<CertificateRecord, string>;
  courseSettings!: Table<CourseSettings, string>;
  auditLog!: Table<AuditLogEntry, string>;

  constructor() {
    super('UniversygmaEpcidDB');
    this.version(CURRENT_SCHEMA_VERSION).stores({
      users: 'id, &email, &registrationCode, role, active',
      sessions: 'id, userId, expiresAt',
      disciplines: 'id, &code, order',
      modules: 'id, disciplineId, order',
      lessons: 'id, disciplineId, moduleId, order',
      lessonProgress: 'id, userId, disciplineId, moduleId, lessonId, completed, updatedAt',
      libraryFiles: 'id, category, disciplineId, createdAt',
      bibliography: 'id, disciplineId, type, status',
      glossary: 'id, disciplineId, termPt',
      questions: 'id, &code, disciplineId, moduleId, type, difficulty',
      examAttempts: 'id, userId, disciplineId, mode, finishedAt',
      simulations: 'id, userId, toolId, disciplineId, createdAt',
      tutorMessages: 'id, disciplineId, studentId, status, createdAt',
      certificates: 'id, &verificationCode, userId, documentType, issuedAt',
      courseSettings: 'id',
      auditLog: 'id, actorId, entityType, createdAt',
    });
  }
}

export const db = new UniversygmaEpcidDB();

export const DEFAULT_COURSE_SETTINGS: CourseSettings = {
  id: 'primary',
  schemaVersion: CURRENT_SCHEMA_VERSION,
  contentVersion: CURRENT_CONTENT_VERSION,
  courseTitle: 'UNIVERSYGMA EPCID – PERFORMANCE-BASED FIRE SAFETY ENGINEERING',
  courseSubtitle: 'Pós-Graduação em Engenharia de Proteção Contra Incêndio por Desempenho',
  institutionName: 'UNIVERSYGMA – SCIE ENGINEERING ACADEMY',
  partnerName: 'SYGMA SMS – Artificial Intelligence Systems',
  coordinatorName: 'Prof. Sérgio Baptista de Araújo',
  totalHours: 360,
  durationMonths: 12,
  modality: 'EAD (Offline-First)',
  passingGrade: 7.0,
  minAttendancePercent: 75,
  maxStandardAttempts: 2,
  allowRecoveryExam: true,
  accreditationDisclaimer:
    'AVISO LEGAL: A emissão de certificado de Pós-Graduação Lato Sensu permanece condicionada à instituição de ensino superior devidamente credenciada e ao cumprimento integral dos requisitos acadêmicos e legais aplicáveis. Esta plataforma offline não declara credenciamento ou reconhecimento inexistente.',
  ppcReferenceFilename: 'PPC_EPCID_SérgioAraújo202612080845.docx',
  ppcAttachedStatus: 'referenciado_prompt_master',
  optionalLocalAiEndpoint: '',
  optionalLocalAiModel: '',
  updatedAt: '2026-12-08T12:00:00.000Z',
};

let initPromise: Promise<void> | null = null;

/**
 * Safely seeds the local IndexedDB database without EVER overwriting or deleting
 * existing academic progress, student grades, or custom admin edits.
 */
export async function initializeDatabase(): Promise<void> {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    await db.open();

    // 1. Settings
    const existingSettings = await db.courseSettings.get('primary');
    if (!existingSettings) {
      await db.courseSettings.put(DEFAULT_COURSE_SETTINGS);
    }

    // 2. Default local role accounts (only when users table is empty)
    const userCount = await db.users.count();
    if (userCount === 0) {
      const now = new Date().toISOString();
      const adminSalt = generateSalt();
      const tutorSalt = generateSalt();
      const studentSalt = generateSalt();

      const [adminHash, tutorHash, studentHash] = await Promise.all([
        hashPassword('Hajime123#', adminSalt),
        hashPassword('Tutor@2026', tutorSalt),
        hashPassword('Aluno@2026', studentSalt),
      ]);

      const defaultUsers: UserAccount[] = [
        {
          id: 'usr-admin-01',
          registrationCode: 'ADM-2026-001',
          name: 'Prof. Sérgio Baptista de Araújo',
          email: 'sygmasms@gmail.com',
          role: 'admin',
          passwordHash: adminHash,
          passwordSalt: adminSalt,
          active: true,
          enrolledAt: now,
          organization: 'UNIVERSYGMA – SCIE Engineering Academy',
          updatedAt: now,
        },
        {
          id: 'usr-tutor-01',
          registrationCode: 'TUT-2026-001',
          name: 'Coordenação de Tutoria SCIE',
          email: 'tutor@universygma.edu.br',
          role: 'tutor',
          passwordHash: tutorHash,
          passwordSalt: tutorSalt,
          active: true,
          enrolledAt: now,
          authorizedDisciplineIds: SEED_DISCIPLINES.map((d) => d.id),
          organization: 'UNIVERSYGMA – Corpo Docente',
          updatedAt: now,
        },
        {
          id: 'usr-student-01',
          registrationCode: 'EPCID-2026-001',
          name: 'Eng. Discente EPCID (Offline)',
          email: 'aluno@universygma.edu.br',
          role: 'student',
          passwordHash: studentHash,
          passwordSalt: studentSalt,
          active: true,
          enrolledAt: now,
          organization: 'Turma 2026 · EAD Offline',
          updatedAt: now,
        },
      ];
      await db.users.bulkAdd(defaultUsers);
    } else {
      // Non-destructive credential migration: ensure sygmasms@gmail.com exists as primary admin
      const hasPrimary = await db.users.where('email').equals('sygmasms@gmail.com').first();
      if (!hasPrimary) {
        const now = new Date().toISOString();
        const salt = generateSalt();
        const hash = await hashPassword('Hajime123#', salt);
        const legacyAdmin = await db.users.get('usr-admin-01');
        if (legacyAdmin && legacyAdmin.email === 'admin@universygma.edu.br') {
          await db.users.update('usr-admin-01', {
            email: 'sygmasms@gmail.com',
            passwordSalt: salt,
            passwordHash: hash,
            active: true,
            updatedAt: now,
          });
        } else {
          await db.users.put({
            id: generateId('usr'),
            registrationCode: 'SYGMA-ADM-001',
            name: 'Prof. Sérgio Baptista de Araújo',
            email: 'sygmasms@gmail.com',
            role: 'admin',
            passwordHash: hash,
            passwordSalt: salt,
            active: true,
            enrolledAt: now,
            organization: 'UNIVERSYGMA – SCIE Engineering Academy',
            updatedAt: now,
          });
        }
      }
    }

    // 3. Non-destructive seeding of academic catalog
    if ((await db.disciplines.count()) === 0) {
      await db.disciplines.bulkPut(SEED_DISCIPLINES);
    } else {
      // Sync newly attached official discipline images without touching custom ementas/edits
      const existingDiscs = await db.disciplines.toArray();
      const seedMap = new Map(SEED_DISCIPLINES.map((d) => [d.id, d]));
      for (const d of existingDiscs) {
        const target = seedMap.get(d.id);
        if (target && d.imageUrl !== target.imageUrl && d.imageUrl.startsWith('/src/assets/images/')) {
          await db.disciplines.update(d.id, {
            imageUrl: target.imageUrl,
            imageCaption: target.imageCaption,
          });
        }
      }
    }

    if ((await db.modules.count()) === 0) {
      await db.modules.bulkPut(SEED_MODULES);
    }
    if ((await db.lessons.count()) === 0) {
      await db.lessons.bulkPut([...LESSONS_PART_1, ...LESSONS_PART_2]);
    }
    if ((await db.bibliography.count()) === 0) {
      await db.bibliography.bulkPut(SEED_BIBLIOGRAPHY);
    }
    if ((await db.glossary.count()) === 0) {
      await db.glossary.bulkPut(SEED_GLOSSARY);
    }
    if ((await db.libraryFiles.count()) === 0) {
      await db.libraryFiles.bulkPut(SEED_LIBRARY_FILES);
    } else {
      // Append newly attached official visual figures without altering existing uploaded blobs
      const existingFileIds = new Set((await db.libraryFiles.toCollection().primaryKeys()) as string[]);
      const missingSeedFiles = SEED_LIBRARY_FILES.filter((f) => !existingFileIds.has(f.id));
      if (missingSeedFiles.length > 0) {
        await db.libraryFiles.bulkPut(missingSeedFiles);
      }
    }
    if ((await db.questions.count()) === 0) {
      await db.questions.bulkPut([...QUESTIONS_PART_1, ...QUESTIONS_PART_2]);
    }

    // Sync content version flag non-destructively
    if (existingSettings && existingSettings.contentVersion === '2026.1.0') {
      await db.courseSettings.update('primary', {
        contentVersion: CURRENT_CONTENT_VERSION,
        updatedAt: new Date().toISOString(),
      });
    }
  })();

  return initPromise;
}

export async function logAudit(
  actor: Pick<UserAccount, 'id' | 'name'>,
  action: string,
  entityType: string,
  entityId: string,
  details: string
): Promise<void> {
  await db.auditLog.add({
    id: generateId('aud'),
    actorId: actor.id,
    actorName: actor.name,
    action,
    entityType,
    entityId,
    details,
    createdAt: new Date().toISOString(),
  });
}

export interface IntegrityReport {
  ok: boolean;
  checkedAt: string;
  counts: {
    users: number;
    disciplines: number;
    modules: number;
    lessons: number;
    questions: number;
    libraryFiles: number;
    bibliography: number;
    examAttempts: number;
    lessonProgress: number;
    simulations: number;
    tutorMessages: number;
    certificates: number;
  };
  totalWorkloadHours: number;
  minQuestionsPerDiscipline: number;
  issues: string[];
}

export async function runDatabaseIntegrityCheck(): Promise<IntegrityReport> {
  const [
    users,
    disciplines,
    modules,
    lessons,
    questions,
    libraryFiles,
    bibliography,
    examAttempts,
    lessonProgress,
    simulations,
    tutorMessages,
    certificates,
  ] = await Promise.all([
    db.users.toArray(),
    db.disciplines.toArray(),
    db.modules.toArray(),
    db.lessons.toArray(),
    db.questions.toArray(),
    db.libraryFiles.count(),
    db.bibliography.count(),
    db.examAttempts.count(),
    db.lessonProgress.count(),
    db.simulations.count(),
    db.tutorMessages.count(),
    db.certificates.count(),
  ]);

  const issues: string[] = [];
  const discIds = new Set(disciplines.map((d) => d.id));
  const modIds = new Set(modules.map((m) => m.id));

  const totalWorkloadHours = disciplines.reduce((acc, d) => acc + d.hours, 0);
  if (totalWorkloadHours !== 360) {
    issues.push(`Carga horária somada das disciplinas é ${totalWorkloadHours}h (esperado: 360h).`);
  }

  for (const m of modules) {
    if (!discIds.has(m.disciplineId)) {
      issues.push(`Módulo órfão detectado: ${m.id} → ${m.disciplineId}`);
    }
  }
  for (const l of lessons) {
    if (!modIds.has(l.moduleId)) {
      issues.push(`Aula órfã detectada: ${l.id} → ${l.moduleId}`);
    }
  }

  let minQ = Infinity;
  for (const d of disciplines) {
    const qCount = questions.filter((q) => q.disciplineId === d.id).length;
    if (qCount < minQ) minQ = qCount;
    if (qCount < 20) {
      issues.push(`Disciplina ${d.code} possui ${qCount} questões (mínimo obrigatório: 20).`);
    }
  }

  return {
    ok: issues.length === 0,
    checkedAt: new Date().toISOString(),
    counts: {
      users: users.length,
      disciplines: disciplines.length,
      modules: modules.length,
      lessons: lessons.length,
      questions: questions.length,
      libraryFiles,
      bibliography,
      examAttempts,
      lessonProgress,
      simulations,
      tutorMessages,
      certificates,
    },
    totalWorkloadHours,
    minQuestionsPerDiscipline: Number.isFinite(minQ) ? minQ : 0,
    issues,
  };
}
