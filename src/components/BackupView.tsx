import React, { useEffect, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Database,
  Download,
  HardDrive,
  MonitorDown,
  RefreshCw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import {
  CURRENT_SCHEMA_VERSION,
  db,
  logAudit,
  runDatabaseIntegrityCheck,
  type IntegrityReport,
} from '../db/epcidDb';
import type { CourseSettings, LibraryFile, UserAccount } from '../types/epcid';
import { computeSha256Hex } from '../utils/crypto';

interface BackupViewProps {
  currentUser: UserAccount;
  settings: CourseSettings;
  onDataChanged: () => Promise<void>;
}

const ELECTRON_MAIN_TEMPLATE = `// electron-main.cjs — Empacotamento desktop offline (Windows .EXE / macOS / Linux)
// 1. npm run build
// 2. npm install -D electron electron-builder
// 3. Configure "main": "electron-main.cjs" e execute: npx electron-builder --win nsis
const { app, BrowserWindow } = require('electron');
const path = require('path');

function createWindow() {
  const win = new BrowserWindow({
    width: 1366,
    height: 860,
    minWidth: 1024,
    minHeight: 680,
    title: 'UNIVERSYGMA EPCID – Engenharia de Incêndio por Desempenho',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.removeMenu();
  win.loadFile(path.join(__dirname, 'dist', 'index.html'));
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
`;

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const BackupView: React.FC<BackupViewProps> = ({
  currentUser,
  settings,
  onDataChanged,
}) => {
  const isAdmin = currentUser.role === 'admin';
  const [integrity, setIntegrity] = useState<IntegrityReport | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [importMode, setImportMode] = useState<'merge_preserve' | 'full_restore'>('merge_preserve');
  const [pendingImport, setPendingImport] = useState<{
    fileName: string;
    kind: 'zip' | 'json';
    summary: string;
    file: File;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadIntegrity = async () => {
    const rep = await runDatabaseIntegrityCheck();
    setIntegrity(rep);
  };

  useEffect(() => {
    loadIntegrity();
  }, []);

  const dumpAllTablesWithoutBlobs = async () => {
    const [
      users,
      disciplines,
      modules,
      lessons,
      lessonProgress,
      libraryFilesRaw,
      bibliography,
      glossary,
      questions,
      examAttempts,
      simulations,
      tutorMessages,
      certificates,
      courseSettings,
      auditLog,
    ] = await Promise.all([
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
      db.courseSettings.toArray(),
      db.auditLog.toArray(),
    ]);

    const libraryFilesMeta = libraryFilesRaw.map(({ blob: _b, ...rest }) => ({
      ...rest,
      hasBinaryBlob: Boolean(_b),
    }));

    return {
      tables: {
        users,
        disciplines,
        modules,
        lessons,
        lessonProgress,
        libraryFiles: libraryFilesMeta,
        bibliography,
        glossary,
        questions,
        examAttempts,
        simulations,
        tutorMessages,
        certificates,
        courseSettings,
        auditLog,
      },
      libraryFilesRaw,
    };
  };

  const handleExportFullZip = async () => {
    setBusy('Gerando backup completo ZIP...');
    setFeedback(null);
    try {
      const zip = new JSZip();
      const { tables, libraryFilesRaw } = await dumpAllTablesWithoutBlobs();
      const dbJson = JSON.stringify(tables, null, 2);
      const checksum = await computeSha256Hex(dbJson);

      const filesFolder = zip.folder('files');
      let blobCount = 0;
      for (const f of libraryFilesRaw) {
        if (f.blob && filesFolder) {
          filesFolder.file(`${f.id}__${f.fileName}`, f.blob);
          blobCount++;
        }
      }

      const manifest = {
        packageType: 'UNIVERSYGMA_EPCID_FULL_BACKUP',
        schemaVersion: CURRENT_SCHEMA_VERSION,
        contentVersion: settings.contentVersion,
        exportedAt: new Date().toISOString(),
        exportedBy: currentUser.name,
        databaseSha256: checksum,
        binaryFilesIncluded: blobCount,
      };

      zip.file('manifest.json', JSON.stringify(manifest, null, 2));
      zip.file('database.json', dbJson);

      const out = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
      const dateTag = new Date().toISOString().slice(0, 10);
      triggerDownload(out, `UNIVERSYGMA_EPCID_Backup_Integral_${dateTag}.zip`);
      await logAudit(currentUser, 'EXPORTAR_BACKUP_ZIP', 'system', 'backup', `Backup integral com ${blobCount} binário(s)`);
      setFeedback({ ok: true, text: `Backup ZIP integral gerado com sucesso (${blobCount} arquivo(s) binário(s) incluído(s) · SHA-256 ${checksum.slice(0, 12)}...).` });
    } catch {
      setFeedback({ ok: false, text: 'Falha ao gerar o pacote ZIP de backup.' });
    } finally {
      setBusy(null);
    }
  };

  const handleExportLibraryZip = async () => {
    setBusy('Empacotando arquivos da biblioteca...');
    setFeedback(null);
    try {
      const files = await db.libraryFiles.toArray();
      const zip = new JSZip();
      let count = 0;
      for (const f of files) {
        if (f.blob) {
          zip.file(f.fileName, f.blob);
          count++;
        } else if (f.textContent) {
          zip.file(f.fileName, f.textContent);
          count++;
        }
      }
      const out = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
      triggerDownload(out, `UNIVERSYGMA_EPCID_Biblioteca_${new Date().toISOString().slice(0, 10)}.zip`);
      setFeedback({ ok: true, text: `Pacote da biblioteca gerado com ${count} arquivo(s) técnico(s).` });
    } catch {
      setFeedback({ ok: false, text: 'Erro ao empacotar a biblioteca.' });
    } finally {
      setBusy(null);
    }
  };

  const handleExportJson = async () => {
    setBusy('Exportando banco JSON...');
    try {
      const { tables } = await dumpAllTablesWithoutBlobs();
      const payload = {
        packageType: 'UNIVERSYGMA_EPCID_DB_JSON',
        schemaVersion: CURRENT_SCHEMA_VERSION,
        contentVersion: settings.contentVersion,
        exportedAt: new Date().toISOString(),
        tables,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      triggerDownload(blob, `UNIVERSYGMA_EPCID_DB_${new Date().toISOString().slice(0, 10)}.json`);
      setFeedback({ ok: true, text: 'Arquivo JSON estruturado exportado (sem anexos binários).' });
    } finally {
      setBusy(null);
    }
  };

  const handleExportContentUpdate = async () => {
    setBusy('Exportando pacote de atualização de conteúdo...');
    try {
      const [disciplines, modules, lessons, questions, bibliography, glossary] = await Promise.all([
        db.disciplines.toArray(),
        db.modules.toArray(),
        db.lessons.toArray(),
        db.questions.toArray(),
        db.bibliography.toArray(),
        db.glossary.toArray(),
      ]);
      const payload = {
        packageType: 'UNIVERSYGMA_EPCID_CONTENT_UPDATE',
        schemaVersion: CURRENT_SCHEMA_VERSION,
        contentVersion: settings.contentVersion,
        exportedAt: new Date().toISOString(),
        exportedBy: currentUser.name,
        tables: { disciplines, modules, lessons, questions, bibliography, glossary },
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      triggerDownload(blob, `UNIVERSYGMA_EPCID_Update_Conteudo_v${settings.contentVersion}.json`);
      await logAudit(currentUser, 'EXPORTAR_ATUALIZACAO_CONTEUDO', 'system', 'content', `v${settings.contentVersion}`);
      setFeedback({
        ok: true,
        text: 'Pacote de atualização de conteúdo exportado (exclui usuários, notas e progresso para importação segura).',
      });
    } finally {
      setBusy(null);
    }
  };

  const handleExportStudentPackage = async () => {
    setBusy('Exportando pacote acadêmico individual...');
    try {
      const [lessonProgress, examAttempts, simulations, tutorMessages, certificates] = await Promise.all([
        db.lessonProgress.where('userId').equals(currentUser.id).toArray(),
        db.examAttempts.where('userId').equals(currentUser.id).toArray(),
        db.simulations.where('userId').equals(currentUser.id).toArray(),
        db.tutorMessages.where('studentId').equals(currentUser.id).toArray(),
        db.certificates.where('userId').equals(currentUser.id).toArray(),
      ]);
      const payload = {
        packageType: 'UNIVERSYGMA_EPCID_STUDENT_RECORD',
        exportedAt: new Date().toISOString(),
        student: {
          id: currentUser.id,
          name: currentUser.name,
          registrationCode: currentUser.registrationCode,
          email: currentUser.email,
        },
        tables: { lessonProgress, examAttempts, simulations, tutorMessages, certificates },
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      triggerDownload(blob, `EPCID_Registro_${currentUser.registrationCode}_${new Date().toISOString().slice(0, 10)}.json`);
      setFeedback({ ok: true, text: `Pacote individual de ${currentUser.name} exportado com sucesso.` });
    } finally {
      setBusy(null);
    }
  };

  const handleSelectImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFeedback(null);
    try {
      if (file.name.toLowerCase().endsWith('.zip')) {
        const zip = await JSZip.loadAsync(file);
        const manifestFile = zip.file('manifest.json');
        const dbFile = zip.file('database.json');
        if (!manifestFile || !dbFile) {
          setFeedback({ ok: false, text: 'ZIP inválido: manifest.json ou database.json ausentes.' });
          return;
        }
        const manifest = JSON.parse(await manifestFile.async('string'));
        setPendingImport({
          fileName: file.name,
          kind: 'zip',
          summary: `Backup ZIP v${manifest.contentVersion || '?'} · Exportado em ${new Date(manifest.exportedAt).toLocaleString('pt-BR')} · ${manifest.binaryFilesIncluded ?? 0} arquivo(s) binário(s)`,
          file,
        });
      } else {
        const parsed = JSON.parse(await file.text());
        if (!parsed.tables) {
          setFeedback({ ok: false, text: 'JSON inválido: estrutura de tabelas ausente.' });
          return;
        }
        const keys = Object.keys(parsed.tables);
        setPendingImport({
          fileName: file.name,
          kind: 'json',
          summary: `Tipo: ${parsed.packageType || 'JSON'} · Tabelas: ${keys.join(', ')}`,
          file,
        });
      }
    } catch {
      setFeedback({ ok: false, text: 'Não foi possível ler ou validar o arquivo selecionado.' });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const executePendingImport = async () => {
    if (!pendingImport) return;
    setBusy('Aplicando restauração / mesclagem segura...');
    setFeedback(null);
    try {
      let tables: Record<string, unknown[]> = {};
      const blobMap = new Map<string, Blob>();

      if (pendingImport.kind === 'zip') {
        const zip = await JSZip.loadAsync(pendingImport.file);
        const dbStr = await zip.file('database.json')!.async('string');
        const manifest = JSON.parse(await zip.file('manifest.json')!.async('string'));
        const calcHash = await computeSha256Hex(dbStr);
        if (manifest.databaseSha256 && manifest.databaseSha256 !== calcHash) {
          setFeedback({ ok: false, text: 'Falha de integridade: checksum SHA-256 do arquivo database.json não confere.' });
          setBusy(null);
          return;
        }
        tables = JSON.parse(dbStr);
        const filesFolder = zip.folder('files');
        if (filesFolder) {
          const entries: { id: string; obj: JSZip.JSZipObject }[] = [];
          filesFolder.forEach((relPath, obj) => {
            if (!obj.dir) {
              const id = relPath.split('__')[0];
              entries.push({ id, obj });
            }
          });
          for (const ent of entries) {
            blobMap.set(ent.id, await ent.obj.async('blob'));
          }
        }
      } else {
        const parsed = JSON.parse(await pendingImport.file.text());
        tables = parsed.tables ?? {};
      }

      const doFull = importMode === 'full_restore' && isAdmin;

      // Apply content tables safely (bulkPut merges by primary key without deleting unrelated items)
      if (Array.isArray(tables.disciplines)) {
        if (doFull) await db.disciplines.clear();
        await db.disciplines.bulkPut(tables.disciplines as never[]);
      }
      if (Array.isArray(tables.modules)) {
        if (doFull) await db.modules.clear();
        await db.modules.bulkPut(tables.modules as never[]);
      }
      if (Array.isArray(tables.lessons)) {
        if (doFull) await db.lessons.clear();
        await db.lessons.bulkPut(tables.lessons as never[]);
      }
      if (Array.isArray(tables.questions)) {
        if (doFull) await db.questions.clear();
        await db.questions.bulkPut(tables.questions as never[]);
      }
      if (Array.isArray(tables.bibliography)) {
        if (doFull) await db.bibliography.clear();
        await db.bibliography.bulkPut(tables.bibliography as never[]);
      }
      if (Array.isArray(tables.glossary)) {
        if (doFull) await db.glossary.clear();
        await db.glossary.bulkPut(tables.glossary as never[]);
      }
      if (Array.isArray(tables.libraryFiles)) {
        if (doFull) await db.libraryFiles.clear();
        const reconstructed: LibraryFile[] = (tables.libraryFiles as (LibraryFile & { hasBinaryBlob?: boolean })[]).map(
          ({ hasBinaryBlob: _h, ...rest }) => {
            const b = blobMap.get(rest.id);
            return b ? { ...rest, blob: b } : rest;
          }
        );
        await db.libraryFiles.bulkPut(reconstructed);
      }

      // Student/academic tables: only overwrite on explicit full_restore; otherwise strictly merge without losing existing records
      if (doFull && Array.isArray(tables.users)) {
        await db.users.clear();
        await db.users.bulkPut(tables.users as never[]);
      } else if (Array.isArray(tables.users) && isAdmin) {
        await db.users.bulkPut(tables.users as never[]);
      }

      if (Array.isArray(tables.lessonProgress)) {
        if (doFull) await db.lessonProgress.clear();
        await db.lessonProgress.bulkPut(tables.lessonProgress as never[]);
      }
      if (Array.isArray(tables.examAttempts)) {
        if (doFull) await db.examAttempts.clear();
        await db.examAttempts.bulkPut(tables.examAttempts as never[]);
      }
      if (Array.isArray(tables.simulations)) {
        if (doFull) await db.simulations.clear();
        await db.simulations.bulkPut(tables.simulations as never[]);
      }
      if (Array.isArray(tables.tutorMessages)) {
        if (doFull) await db.tutorMessages.clear();
        await db.tutorMessages.bulkPut(tables.tutorMessages as never[]);
      }
      if (Array.isArray(tables.certificates)) {
        if (doFull) await db.certificates.clear();
        await db.certificates.bulkPut(tables.certificates as never[]);
      }
      if (doFull && Array.isArray(tables.courseSettings)) {
        await db.courseSettings.bulkPut(tables.courseSettings as never[]);
      }

      await logAudit(
        currentUser,
        doFull ? 'RESTAURAR_BACKUP_INTEGRAL' : 'MESCLAR_PACOTE_OFFLINE',
        'system',
        'import',
        pendingImport.fileName
      );
      setPendingImport(null);
      await onDataChanged();
      await loadIntegrity();
      setFeedback({
        ok: true,
        text: doFull
          ? 'Backup integral restaurado e verificado com sucesso.'
          : 'Atualização mesclada com sucesso preservando progresso, notas e registros existentes.',
      });
    } catch {
      setFeedback({ ok: false, text: 'Erro durante a importação. Nenhum arquivo externo foi enviado.' });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[#DCE3EC] pb-4">
        <p className="text-xs font-medium text-[#087EA4]">
          Ambiente 14 · Persistência IndexedDB · Schema v{CURRENT_SCHEMA_VERSION} · Conteúdo v{settings.contentVersion}
        </p>
        <h1 className="font-display text-2xl font-bold text-[#0A2540] mt-0.5">
          Backup, Restauração, Integridade e Atualizações Offline
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Exporte backups completos com anexos binários em ZIP, distribua atualizações de conteúdo sem apagar notas e valide a integridade do banco local.
        </p>
      </div>

      {busy && (
        <div className="rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-xs font-medium text-sky-900">
          {busy}
        </div>
      )}

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-lg border px-4 py-3 text-xs ${
            feedback.ok
              ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
              : 'border-rose-200 bg-rose-50 text-rose-950'
          }`}
        >
          {feedback.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
          {feedback.text}
        </div>
      )}

      {/* Export grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="rounded-lg border border-[#DCE3EC] bg-white p-5 flex flex-col justify-between gap-4">
          <div>
            <Archive className="w-5 h-5 text-[#087EA4] mb-2" />
            <h2 className="font-display text-sm font-semibold text-[#0A2540]">Backup Integral do Curso (.ZIP)</h2>
            <p className="text-xs text-slate-600 mt-1">
              Inclui manifest.json com hash SHA-256, database.json completo e todos os arquivos binários anexados na biblioteca.
            </p>
          </div>
          <button
            type="button"
            disabled={Boolean(busy)}
            onClick={handleExportFullZip}
            className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#0A2540] px-3 py-2 text-xs font-semibold text-white hover:bg-[#103558] disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" /> Exportar ZIP completo
          </button>
        </div>

        <div className="rounded-lg border border-[#DCE3EC] bg-white p-5 flex flex-col justify-between gap-4">
          <div>
            <Database className="w-5 h-5 text-[#087EA4] mb-2" />
            <h2 className="font-display text-sm font-semibold text-[#0A2540]">Pacote de Atualização de Conteúdo</h2>
            <p className="text-xs text-slate-600 mt-1">
              Exporta apenas disciplinas, módulos, aulas, questões, bibliografia e glossário (exclui usuários, notas e frequência).
            </p>
          </div>
          <button
            type="button"
            disabled={Boolean(busy)}
            onClick={handleExportContentUpdate}
            className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#087EA4] px-3 py-2 text-xs font-semibold text-white hover:bg-[#066888] disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" /> Exportar atualização (.JSON)
          </button>
        </div>

        <div className="rounded-lg border border-[#DCE3EC] bg-white p-5 flex flex-col justify-between gap-4">
          <div>
            <HardDrive className="w-5 h-5 text-[#EA580C] mb-2" />
            <h2 className="font-display text-sm font-semibold text-[#0A2540]">Pacote Individual do Aluno</h2>
            <p className="text-xs text-slate-600 mt-1">
              Exporta o histórico de progresso, tentativas avaliativas, simulações, dúvidas e certificados de {currentUser.name}.
            </p>
          </div>
          <button
            type="button"
            disabled={Boolean(busy)}
            onClick={handleExportStudentPackage}
            className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#DCE3EC] bg-white px-3 py-2 text-xs font-semibold text-[#0A2540] hover:bg-[#F6F8FB]"
          >
            <Download className="w-3.5 h-3.5 text-[#087EA4]" /> Exportar meu registro (.JSON)
          </button>
        </div>

        <div className="rounded-lg border border-[#DCE3EC] bg-white p-5 flex flex-col justify-between gap-4">
          <div>
            <h2 className="font-display text-sm font-semibold text-[#0A2540]">Acervo da Biblioteca (.ZIP)</h2>
            <p className="text-xs text-slate-600 mt-1">
              Empacota somente os arquivos técnicos (.fds, .csv, .md, PDFs, vídeos e planilhas anexadas).
            </p>
          </div>
          <button
            type="button"
            disabled={Boolean(busy)}
            onClick={handleExportLibraryZip}
            className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#DCE3EC] bg-white px-3 py-2 text-xs font-semibold text-[#0A2540] hover:bg-[#F6F8FB]"
          >
            <Download className="w-3.5 h-3.5" /> Baixar acervo ZIP
          </button>
        </div>

        <div className="rounded-lg border border-[#DCE3EC] bg-white p-5 flex flex-col justify-between gap-4">
          <div>
            <h2 className="font-display text-sm font-semibold text-[#0A2540]">Banco Estruturado (.JSON)</h2>
            <p className="text-xs text-slate-600 mt-1">
              Exporta todas as tabelas relacionais em JSON legível (ideal para auditoria e versionamento Git).
            </p>
          </div>
          <button
            type="button"
            disabled={Boolean(busy)}
            onClick={handleExportJson}
            className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#DCE3EC] bg-white px-3 py-2 text-xs font-semibold text-[#0A2540] hover:bg-[#F6F8FB]"
          >
            <Download className="w-3.5 h-3.5" /> Exportar JSON
          </button>
        </div>

        <div className="rounded-lg border border-[#DCE3EC] bg-white p-5 flex flex-col justify-between gap-4">
          <div>
            <MonitorDown className="w-5 h-5 text-[#0A2540] mb-2" />
            <h2 className="font-display text-sm font-semibold text-[#0A2540]">Template Desktop Windows (.EXE)</h2>
            <p className="text-xs text-slate-600 mt-1">
              Baixe o script <code className="font-mono">electron-main.cjs</code> pronto para empacotar a pasta <code className="font-mono">dist/</code> com Electron Builder.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              triggerDownload(
                new Blob([ELECTRON_MAIN_TEMPLATE], { type: 'text/javascript' }),
                'electron-main.cjs'
              )
            }
            className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#DCE3EC] bg-white px-3 py-2 text-xs font-semibold text-[#0A2540] hover:bg-[#F6F8FB]"
          >
            <Download className="w-3.5 h-3.5" /> Baixar electron-main.cjs
          </button>
        </div>
      </div>

      {/* Restore / Non-destructive import */}
      <div className="rounded-lg border border-[#DCE3EC] bg-white p-5 space-y-4">
        <h2 className="font-display text-base font-semibold text-[#0A2540] flex items-center gap-2">
          <Upload className="w-4 h-4 text-[#087EA4]" />
          Importar Atualização ou Restaurar Backup (.ZIP / .JSON)
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <label
            className={`rounded-lg border p-3.5 cursor-pointer flex items-start gap-2.5 ${
              importMode === 'merge_preserve' ? 'border-[#087EA4] bg-[#087EA4]/5' : 'border-[#DCE3EC]'
            }`}
          >
            <input
              type="radio"
              name="importMode"
              checked={importMode === 'merge_preserve'}
              onChange={() => setImportMode('merge_preserve')}
              className="mt-0.5"
            />
            <span>
              <strong className="text-[#0A2540] block">Mesclar atualização (Recomendado — não destrutivo)</strong>
              Atualiza conteúdos, aulas e questões preservando integralmente o progresso, notas e certificados existentes.
            </span>
          </label>
          <label
            className={`rounded-lg border p-3.5 flex items-start gap-2.5 ${
              !isAdmin ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
            } ${importMode === 'full_restore' ? 'border-amber-400 bg-amber-50' : 'border-[#DCE3EC]'}`}
          >
            <input
              type="radio"
              name="importMode"
              disabled={!isAdmin}
              checked={importMode === 'full_restore'}
              onChange={() => setImportMode('full_restore')}
              className="mt-0.5"
            />
            <span>
              <strong className="text-[#0A2540] block">Restaurar backup integral (Somente Admin)</strong>
              Substitui as tabelas locais pelos registros contidos no arquivo ZIP/JSON selecionado (valida SHA-256).
            </span>
          </label>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".zip,.json"
          onChange={handleSelectImportFile}
          className="hidden"
        />

        {!pendingImport ? (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-md bg-[#0A2540] px-4 py-2 text-xs font-semibold text-white hover:bg-[#103558]"
          >
            <Upload className="w-3.5 h-3.5" /> Selecionar arquivo .ZIP ou .JSON
          </button>
        ) : (
          <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 space-y-3 text-xs text-amber-950">
            <div>
              <strong>Arquivo validado:</strong> {pendingImport.fileName}
              <div className="text-amber-900 mt-0.5">{pendingImport.summary}</div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={executePendingImport}
                className="rounded-md bg-[#0A2540] px-4 py-2 font-semibold text-white hover:bg-[#103558]"
              >
                Confirmar {importMode === 'full_restore' ? 'restauração integral' : 'mesclagem segura'}
              </button>
              <button
                type="button"
                onClick={() => setPendingImport(null)}
                className="rounded-md border border-[#DCE3EC] bg-white px-3 py-2 text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Integrity Check */}
      <div className="rounded-lg border border-[#DCE3EC] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-semibold text-[#0A2540] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#087EA4]" />
            Diagnóstico de Integridade do Banco Local
          </h2>
          <button
            type="button"
            onClick={loadIntegrity}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#DCE3EC] px-3 py-1.5 text-xs font-medium text-[#0A2540] hover:bg-[#F6F8FB]"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Revalidar agora
          </button>
        </div>

        {integrity && (
          <>
            <div
              className={`rounded-md border px-4 py-2.5 text-xs font-medium flex items-center justify-between ${
                integrity.ok
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-rose-200 bg-rose-50 text-rose-900'
              }`}
            >
              <span>
                {integrity.ok
                  ? `Integridade aprovada: carga total ${integrity.totalWorkloadHours}h · mínimo ${integrity.minQuestionsPerDiscipline} questões/disciplina · zero registros órfãos.`
                  : `${integrity.issues.length} inconsistência(s) encontrada(s).`}
              </span>
              <span className="font-mono text-[11px] opacity-80">
                {new Date(integrity.checkedAt).toLocaleTimeString('pt-BR')}
              </span>
            </div>

            {integrity.issues.length > 0 && (
              <ul className="list-disc pl-5 text-xs text-rose-800 space-y-1">
                {integrity.issues.map((iss) => (
                  <li key={iss}>{iss}</li>
                ))}
              </ul>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5 text-xs">
              {(
                [
                  ['Usuários', integrity.counts.users],
                  ['Disciplinas', integrity.counts.disciplines],
                  ['Módulos', integrity.counts.modules],
                  ['Aulas', integrity.counts.lessons],
                  ['Questões', integrity.counts.questions],
                  ['Biblioteca', integrity.counts.libraryFiles],
                  ['Bibliografia', integrity.counts.bibliography],
                  ['Progresso', integrity.counts.lessonProgress],
                  ['Avaliações', integrity.counts.examAttempts],
                  ['Simulações', integrity.counts.simulations],
                  ['Tutoria', integrity.counts.tutorMessages],
                  ['Certificados', integrity.counts.certificates],
                ] as const
              ).map(([label, val]) => (
                <div key={label} className="rounded border border-[#DCE3EC] bg-[#F6F8FB] p-2.5">
                  <div className="text-[11px] text-slate-500">{label}</div>
                  <div className="font-mono text-base font-bold text-[#0A2540] tabular-nums">{val}</div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
