export type UserRole = 'admin' | 'tutor' | 'student';

export type TechnicalClaimType =
  | 'Exigência normativa'
  | 'Recomendação técnica'
  | 'Hipótese de cálculo'
  | 'Exemplo didático'
  | 'Resultado de simulação'
  | 'Resultado experimental';

export interface UserAccount {
  id: string;
  registrationCode: string;
  name: string;
  email: string;
  role: UserRole;
  passwordHash: string;
  passwordSalt: string;
  active: boolean;
  enrolledAt: string;
  photoDataUrl?: string;
  authorizedDisciplineIds?: string[]; // Relevant for tutors
  organization?: string;
  lastLoginAt?: string;
  updatedAt: string;
}

export interface SessionRecord {
  id: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
}

export interface FormulaItem {
  id: string;
  label: string;
  expression: string;
  variables: string;
  units: string;
  source: string;
  claimType: TechnicalClaimType;
}

export interface SolvedExample {
  id: string;
  title: string;
  statement: string;
  steps: string[];
  result: string;
  note: string;
  claimType: TechnicalClaimType;
}

export interface SlideItem {
  number: number;
  title: string;
  bullets: string[];
  keyTakeaway: string;
}

export interface Discipline {
  id: string;
  code: string;
  order: number;
  title: string;
  shortTitle: string;
  hours: number;
  professor: string;
  imageUrl: string;
  imageCaption: string;
  summary: string;
  ementa: string;
  generalObjective: string;
  specificObjectives: string[];
  competencies: string[];
  syllabus: string[];
  caseStudyTitle: string;
  caseStudySummary: string;
  caseStudyAnalysis: string[];
  recommendedSimulators: string[];
  fdsExampleTitle?: string;
  fdsExampleCode?: string;
  updatedAt: string;
}

export interface CourseModule {
  id: string;
  disciplineId: string;
  order: number;
  code: string;
  title: string;
  hours: number;
  description: string;
  updatedAt: string;
}

export interface Lesson {
  id: string;
  disciplineId: string;
  moduleId: string;
  order: number;
  title: string;
  durationMinutes: number;
  claimType: TechnicalClaimType;
  introduction: string;
  sections: {
    heading: string;
    body: string;
    claimType?: TechnicalClaimType;
    highlight?: string;
  }[];
  formulas: FormulaItem[];
  solvedExamples: SolvedExample[];
  proposedExercises: {
    prompt: string;
    hint: string;
    expectedAnswer: string;
  }[];
  slides: SlideItem[];
  audioScript: string;
  videoDurationLabel: string;
  videoSummary: string;
  diagramKey?: string;
  mediaFileIds?: string[];
  references: string[];
  updatedAt: string;
}

export interface LessonProgress {
  id: string; // `${userId}::${lessonId}`
  userId: string;
  disciplineId: string;
  moduleId: string;
  lessonId: string;
  completed: boolean;
  percentComplete: number;
  lastSectionIndex: number;
  lastScrollY: number;
  studySeconds: number;
  completedAt?: string;
  updatedAt: string;
}

export type LibraryCategory =
  | 'Livros'
  | 'Artigos científicos'
  | 'Normas'
  | 'Guias técnicos'
  | 'Manuais de software'
  | 'Apresentações'
  | 'Vídeos'
  | 'Imagens'
  | 'Estudos de caso'
  | 'Planilhas'
  | 'Arquivos de simulação'
  | 'Trabalhos práticos';

export interface LibraryFile {
  id: string;
  title: string;
  description: string;
  category: LibraryCategory;
  disciplineId: string; // 'geral' or discipline id
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  blob?: Blob;
  textContent?: string;
  assetUrl?: string; // For bundled local high-res images
  figureCode?: string;
  credit?: string;
  licenseNote: string;
  uploadedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface BibliographyItem {
  id: string;
  disciplineId: string; // 'geral' or discipline id
  type: 'basica' | 'complementar' | 'norma';
  authors: string;
  title: string;
  editionOrCode: string;
  publisherOrBody: string;
  year: string;
  status: 'verificada' | 'pendente_conferencia_ppc';
  notes?: string;
  updatedAt: string;
}

export interface GlossaryTerm {
  id: string;
  disciplineId: string;
  termPt: string;
  termEn: string;
  symbol?: string;
  units?: string;
  definition: string;
  source: string;
}

export type QuestionType = 'multiple_choice' | 'true_false' | 'numeric' | 'matching';
export type DifficultyLevel = 'Basico' | 'Intermediario' | 'Avancado';

export interface Question {
  id: string;
  code: string;
  disciplineId: string;
  moduleId: string;
  topic: string;
  type: QuestionType;
  difficulty: DifficultyLevel;
  competency: string;
  statement: string;
  imageUrl?: string;
  imageCaption?: string;
  options?: string[]; // multiple_choice or true_false
  correctOptionIndex?: number;
  correctNumericValue?: number;
  numericTolerance?: number; // e.g., 0.05 for 5% or absolute tolerance
  numericUnit?: string;
  matchingPairs?: { left: string; right: string }[];
  resolution: string;
  technicalBasis: string;
  reference: string;
  claimType: TechnicalClaimType;
  updatedAt: string;
}

export type ExamMode = 'practice' | 'discipline_exam' | 'mock_exam' | 'final_exam';

export interface ExamAnswerRecord {
  questionId: string;
  selectedOptionIndex?: number;
  numericAnswer?: number;
  matchingAnswer?: Record<string, string>;
  isCorrect: boolean;
}

export interface ExamAttempt {
  id: string;
  userId: string;
  disciplineId: string; // 'geral' for mock/final exam
  mode: ExamMode;
  attemptNumber: number;
  isRecovery: boolean;
  questionIds: string[];
  answers: ExamAnswerRecord[];
  score: number; // 0 to 10
  manualScoreOverride?: number;
  overrideReason?: string;
  overrideBy?: string;
  passed: boolean;
  durationSeconds: number;
  startedAt: string;
  finishedAt: string;
  weakTopics: string[];
}

export interface SavedSimulation {
  id: string;
  userId: string;
  toolId: string;
  toolName: string;
  disciplineId: string;
  scenarioTitle: string;
  inputs: Record<string, string | number | boolean>;
  outputs: Record<string, string | number>;
  notes: string;
  createdAt: string;
}

export interface TutorMessage {
  id: string;
  disciplineId: string;
  lessonId?: string;
  studentId: string;
  studentName: string;
  subject: string;
  questionText: string;
  status: 'pendente_local' | 'exportada' | 'respondida';
  replyText?: string;
  repliedByName?: string;
  repliedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CertificateRecord {
  id: string;
  verificationCode: string;
  userId: string;
  studentName: string;
  registrationCode: string;
  documentType: 'certificado' | 'declaracao' | 'historico' | 'boletim';
  courseName: string;
  totalHours: number;
  averageGrade: number;
  attendancePercent: number;
  authorizedBy: string;
  authorizedOverride: boolean;
  issuedAt: string;
  status: 'emitido' | 'revogado';
}

export interface CourseSettings {
  id: string; // 'primary'
  schemaVersion: number;
  contentVersion: string;
  courseTitle: string;
  courseSubtitle: string;
  institutionName: string;
  partnerName: string;
  coordinatorName: string;
  totalHours: number;
  durationMonths: number;
  modality: string;
  passingGrade: number;
  minAttendancePercent: number;
  maxStandardAttempts: number;
  allowRecoveryExam: boolean;
  accreditationDisclaimer: string;
  ppcReferenceFilename: string;
  ppcAttachedStatus: 'referenciado_prompt_master' | 'importado_localmente';
  optionalLocalAiEndpoint: string;
  optionalLocalAiModel: string;
  updatedAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorId: string;
  actorName: string;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  createdAt: string;
}

export type AppView =
  | 'dashboard'
  | 'institutional'
  | 'disciplines'
  | 'lesson'
  | 'textbook'
  | 'library'
  | 'lab'
  | 'assessments'
  | 'history'
  | 'tutoring'
  | 'certificates'
  | 'backup'
  | 'admin';
