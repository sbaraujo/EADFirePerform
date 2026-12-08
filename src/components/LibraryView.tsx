import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Download,
  Eye,
  FileText,
  Image as ImageIcon,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { VISUAL_GALLERY_META } from '../data/assets';
import { db, logAudit } from '../db/epcidDb';
import type {
  BibliographyItem,
  Discipline,
  GlossaryTerm,
  LibraryCategory,
  LibraryFile,
  UserAccount,
} from '../types/epcid';
import { generateId } from '../utils/crypto';
import { ResilientImage } from './BrandMark';

const CATEGORIES: LibraryCategory[] = [
  'Livros',
  'Artigos científicos',
  'Normas',
  'Guias técnicos',
  'Manuais de software',
  'Apresentações',
  'Vídeos',
  'Imagens',
  'Estudos de caso',
  'Planilhas',
  'Arquivos de simulação',
  'Trabalhos práticos',
];

interface LibraryViewProps {
  user: UserAccount;
  disciplines: Discipline[];
  files: LibraryFile[];
  bibliography: BibliographyItem[];
  glossary: GlossaryTerm[];
  onRefresh: () => Promise<void>;
}

type LibTab = 'arquivos' | 'galeria' | 'bibliografia' | 'glossario';

export const LibraryView: React.FC<LibraryViewProps> = ({
  user,
  disciplines,
  files,
  bibliography,
  glossary,
  onRefresh,
}) => {
  const [tab, setTab] = useState<LibTab>('arquivos');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<string>('todas');
  const [discFilter, setDiscFilter] = useState<string>('todas');
  const [bibFilterPending, setBibFilterPending] = useState(false);

  const [previewFile, setPreviewFile] = useState<LibraryFile | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // Upload local binary file modal
  const [showUpload, setShowUpload] = useState(false);
  const [upTitle, setUpTitle] = useState('');
  const [upDesc, setUpDesc] = useState('');
  const [upCat, setUpCat] = useState<LibraryCategory>('Guias técnicos');
  const [upDisc, setUpDisc] = useState('geral');
  const [upLicense, setUpLicense] = useState('Material licenciado / uso acadêmico interno offline.');
  const [upBlob, setUpBlob] = useState<File | null>(null);
  const [upErr, setUpErr] = useState('');

  // Add bibliography ref modal
  const [showAddBib, setShowAddBib] = useState(false);
  const [bibAuthors, setBibAuthors] = useState('');
  const [bibTitle, setBibTitle] = useState('');
  const [bibEd, setBibEd] = useState('');
  const [bibPub, setBibPub] = useState('');
  const [bibYear, setBibYear] = useState('2026');
  const [bibType, setBibType] = useState<'basica' | 'complementar' | 'norma'>('basica');
  const [bibDisc, setBibDisc] = useState('geral');
  const [bibStatus, setBibStatus] = useState<'verificada' | 'pendente_conferencia_ppc'>('verificada');

  const canManage = user.role === 'admin' || user.role === 'tutor';

  useEffect(() => {
    setUpCat('Guias técnicos');
  }, []);

  useEffect(() => {
    if (previewFile?.blob) {
      const url = URL.createObjectURL(previewFile.blob);
      setPreviewUrl(url);
      return () => URL.revokeObjectURL(url);
    }
    setPreviewUrl(null);
  }, [previewFile]);

  const filteredFiles = useMemo(() => {
    return files.filter((f) => {
      if (catFilter !== 'todas' && f.category !== catFilter) return false;
      if (discFilter !== 'todas' && f.disciplineId !== discFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          f.title.toLowerCase().includes(q) ||
          f.description.toLowerCase().includes(q) ||
          f.fileName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [files, catFilter, discFilter, search]);

  const filteredBib = useMemo(() => {
    return bibliography.filter((b) => {
      if (discFilter !== 'todas' && b.disciplineId !== discFilter) return false;
      if (bibFilterPending && b.status !== 'pendente_conferencia_ppc') return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          b.title.toLowerCase().includes(q) ||
          b.authors.toLowerCase().includes(q) ||
          b.editionOrCode.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [bibliography, discFilter, bibFilterPending, search]);

  const filteredGlossary = useMemo(() => {
    return glossary.filter((g) => {
      if (discFilter !== 'todas' && g.disciplineId !== discFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          g.termPt.toLowerCase().includes(q) ||
          g.termEn.toLowerCase().includes(q) ||
          g.definition.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [glossary, discFilter, search]);

  const totalStorageMb = useMemo(() => {
    const bytes = files.reduce((s, f) => s + (f.blob ? f.blob.size : f.sizeBytes || 0), 0);
    return (bytes / (1024 * 1024)).toFixed(2);
  }, [files]);

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUpErr('');
    if (!upBlob) {
      setUpErr('Selecione um arquivo do seu dispositivo.');
      return;
    }
    const title = upTitle.trim() || upBlob.name;
    const now = new Date().toISOString();
    let textContent: string | undefined;
    if (
      upBlob.type.startsWith('text/') ||
      /\.(fds|csv|md|txt|json|py)$/i.test(upBlob.name)
    ) {
      textContent = await upBlob.text();
    }

    const rec: LibraryFile = {
      id: generateId('lib'),
      title,
      description: upDesc.trim() || `Arquivo local (${upBlob.name}) armazenado offline no IndexedDB.`,
      category: upCat,
      disciplineId: upDisc,
      fileName: upBlob.name,
      mimeType: upBlob.type || 'application/octet-stream',
      sizeBytes: upBlob.size,
      blob: upBlob,
      textContent,
      licenseNote: upLicense.trim(),
      uploadedBy: user.name,
      createdAt: now,
      updatedAt: now,
    };

    await db.libraryFiles.add(rec);
    await logAudit(user, 'UPLOAD_ARQUIVO', 'libraryFiles', rec.id, `${rec.fileName} (${rec.category})`);
    await onRefresh();
    setShowUpload(false);
    setUpTitle('');
    setUpDesc('');
    setUpBlob(null);
  };

  const handleDeleteFile = async (f: LibraryFile) => {
    await db.libraryFiles.delete(f.id);
    await logAudit(user, 'REMOVER_ARQUIVO', 'libraryFiles', f.id, f.fileName);
    await onRefresh();
  };

  const handleDownloadFile = (f: LibraryFile) => {
    if (f.blob) {
      const url = URL.createObjectURL(f.blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = f.fileName;
      a.click();
      URL.revokeObjectURL(url);
      return;
    }
    if (f.textContent) {
      const b = new Blob([f.textContent], { type: f.mimeType || 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(b);
      const a = document.createElement('a');
      a.href = url;
      a.download = f.fileName;
      a.click();
      URL.revokeObjectURL(url);
      return;
    }
    if (f.assetUrl) {
      const a = document.createElement('a');
      a.href = f.assetUrl;
      a.download = f.fileName;
      a.click();
    }
  };

  const handleAddBib = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bibAuthors.trim() || !bibTitle.trim()) return;
    const item: BibliographyItem = {
      id: generateId('bib'),
      disciplineId: bibDisc,
      type: bibType,
      authors: bibAuthors.trim(),
      title: bibTitle.trim(),
      editionOrCode: bibEd.trim() || 'Não informada',
      publisherOrBody: bibPub.trim() || '—',
      year: bibYear.trim() || '—',
      status: bibStatus,
      updatedAt: new Date().toISOString(),
    };
    await db.bibliography.add(item);
    await logAudit(user, 'CADASTRAR_BIBLIOGRAFIA', 'bibliography', item.id, item.title);
    await onRefresh();
    setShowAddBib(false);
    setBibAuthors('');
    setBibTitle('');
    setBibEd('');
    setBibPub('');
  };

  const handleToggleBibStatus = async (b: BibliographyItem) => {
    const next = b.status === 'verificada' ? 'pendente_conferencia_ppc' : 'verificada';
    await db.bibliography.update(b.id, { status: next, updatedAt: new Date().toISOString() });
    await onRefresh();
  };

  const discName = (id: string) =>
    id === 'geral'
      ? 'Geral / Transversal'
      : disciplines.find((d) => d.id === id)?.code || id;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-xs text-slate-500 tabular-nums">
            Armazenamento binário offline (IndexedDB) · {files.length} arquivos · ~{totalStorageMb} MB
          </div>
          <h1 className="font-display text-2xl font-bold text-[#0A2540] mt-0.5">
            Biblioteca Técnica Digital
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowUpload(true)}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#0A2540] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#103558] whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            Importar arquivo local
          </button>
          {canManage && tab === 'bibliografia' && (
            <button
              type="button"
              onClick={() => setShowAddBib(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#087EA4] px-3.5 py-2 text-xs font-semibold text-[#087EA4] hover:bg-[#087EA4]/5 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Nova referência
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 p-1 bg-[#E9EFF6] rounded-lg w-fit">
        {[
          { id: 'arquivos' as LibTab, label: `Acervo de Arquivos (${files.length})` },
          { id: 'galeria' as LibTab, label: `Galeria Visual Científica (${VISUAL_GALLERY_META.length})` },
          { id: 'bibliografia' as LibTab, label: `Bibliografia (${bibliography.length})` },
          { id: 'glossario' as LibTab, label: `Glossário PT/EN (${glossary.length})` },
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

      {/* Shared Search & Filter Bar */}
      {tab !== 'galeria' && (
        <div className="bg-white rounded-lg border border-[#DCE3EC] p-4 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar título, autor, norma ou arquivo..."
              className="w-full h-9 rounded-md border border-[#CBD5E1] pl-9 pr-3 text-xs"
            />
          </div>
          <select
            value={discFilter}
            onChange={(e) => setDiscFilter(e.target.value)}
            className="h-9 rounded-md border border-[#CBD5E1] px-2.5 text-xs bg-white"
            aria-label="Filtrar por disciplina"
          >
            <option value="todas">Todas as disciplinas</option>
            <option value="geral">Geral / Transversal</option>
            {disciplines
              .slice()
              .sort((a, b) => a.order - b.order)
              .map((d) => (
                <option key={d.id} value={d.id}>
                  {d.code} — {d.shortTitle}
                </option>
              ))}
          </select>
          {tab === 'arquivos' && (
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="h-9 rounded-md border border-[#CBD5E1] px-2.5 text-xs bg-white"
              aria-label="Filtrar por categoria"
            >
              <option value="todas">Todas as categorias (12)</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          )}
          {tab === 'bibliografia' && (
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={bibFilterPending}
                onChange={(e) => setBibFilterPending(e.target.checked)}
                className="rounded border-slate-300"
              />
              Somente pendentes de conferência com PPC
            </label>
          )}
        </div>
      )}

      {/* Tab: Arquivos */}
      {tab === 'arquivos' && (
        <div className="bg-white rounded-lg border border-[#DCE3EC] overflow-hidden">
          {filteredFiles.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Nenhum arquivo encontrado com os filtros atuais. Você pode importar PDFs, MP4, MP3, imagens, planilhas ou arquivos .fds localmente.
            </div>
          ) : (
            <div className="divide-y divide-[#EDF1F6]">
              {filteredFiles.map((f) => (
                <div key={f.id} className="px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[#F9FBFD]">
                  <div className="flex items-start gap-3 min-w-0">
                    {f.mimeType.startsWith('image/') ? (
                      <ImageIcon className="w-5 h-5 text-[#087EA4] shrink-0 mt-0.5" />
                    ) : (
                      <FileText className="w-5 h-5 text-[#087EA4] shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#0A2540]">{f.title}</div>
                      <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        {f.category} · {discName(f.disciplineId)} · {f.fileName} · {(f.sizeBytes / 1024).toFixed(1)} KB
                      </div>
                      <p className="text-xs text-slate-600 mt-1 line-clamp-2">{f.description}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPreviewFile(f)}
                      className="inline-flex items-center gap-1 rounded-md border border-[#DCE3EC] px-2.5 py-1.5 text-xs font-medium text-[#0A2540] hover:border-[#087EA4]"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Visualizar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadFile(f)}
                      className="inline-flex items-center gap-1 rounded-md border border-[#DCE3EC] px-2.5 py-1.5 text-xs font-medium text-[#087EA4] hover:border-[#087EA4]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Baixar
                    </button>
                    {canManage && !f.assetUrl && (
                      <button
                        type="button"
                        onClick={() => handleDeleteFile(f)}
                        className="p-1.5 rounded-md border border-[#DCE3EC] text-slate-400 hover:text-red-600 hover:border-red-300"
                        aria-label="Excluir arquivo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab: Galeria Visual Científica */}
      {tab === 'galeria' && (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {VISUAL_GALLERY_META.map((vis) => (
            <figure key={vis.id} className="bg-white rounded-lg border border-[#DCE3EC] overflow-hidden flex flex-col">
              <div className="aspect-[4/3] bg-[#0A2540]">
                <ResilientImage src={vis.url} alt={vis.title} fallbackTitle={vis.figureCode} />
              </div>
              <figcaption className="p-5 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <div className="text-[11px] font-mono text-[#087EA4]">{vis.figureCode} · {discName(vis.disciplineId)}</div>
                  <h3 className="font-display text-sm font-bold text-[#0A2540] mt-1">{vis.title}</h3>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{vis.caption}</p>
                </div>
                <div className="pt-2.5 border-t border-[#EDF1F6] text-[11px] text-slate-400">
                  {vis.credit}
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      )}

      {/* Tab: Bibliografia */}
      {tab === 'bibliografia' && (
        <div className="space-y-3">
          <div className="rounded-md bg-[#F0F5FA] border border-[#CBD8E6] px-4 py-3 text-xs text-slate-700">
            <strong>Direitos autorais:</strong> obras e normas protegidas não são disponibilizadas integralmente sem autorização. Utilize o cadastro para registrar referências oficiais e importe cópias licenciadas apenas no acervo local autorizado.
          </div>
          <div className="bg-white rounded-lg border border-[#DCE3EC] divide-y divide-[#EDF1F6]">
            {filteredBib.map((b) => (
              <div key={b.id} className="px-6 py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-1 text-xs">
                  <div className="text-slate-500">
                    {discName(b.disciplineId)} · {b.type === 'basica' ? 'Bibliografia básica' : b.type === 'norma' ? 'Norma técnica' : 'Complementar'} ·{' '}
                    <span className={b.status === 'verificada' ? 'text-emerald-700 font-medium' : 'text-amber-700 font-medium'}>
                      {b.status === 'verificada' ? 'Verificada' : 'Pendente de conferência com PPC'}
                    </span>
                  </div>
                  <div className="text-sm text-[#0A2540]">
                    <strong>{b.authors}</strong>. <em>{b.title}</em>. {b.editionOrCode}. {b.publisherOrBody}, {b.year}.
                  </div>
                  {b.notes && <div className="text-slate-500">{b.notes}</div>}
                </div>
                {canManage && (
                  <button
                    type="button"
                    onClick={() => handleToggleBibStatus(b)}
                    className="text-xs font-medium text-[#087EA4] hover:underline whitespace-nowrap shrink-0"
                  >
                    {b.status === 'verificada' ? 'Marcar pendente' : 'Confirmar PPC'}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab: Glossário */}
      {tab === 'glossario' && (
        <div className="bg-white rounded-lg border border-[#DCE3EC] divide-y divide-[#EDF1F6]">
          {filteredGlossary.map((g) => (
            <div key={g.id} className="px-6 py-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="text-sm font-bold text-[#0A2540]">
                  {g.termPt}{' '}
                  {g.symbol && <span className="font-mono text-[#087EA4] font-semibold">({g.symbol})</span>}
                </div>
                <div className="text-xs text-slate-500">
                  {discName(g.disciplineId)}{g.units ? ` · ${g.units}` : ''}
                </div>
              </div>
              <div className="text-xs italic text-slate-500 mt-0.5">{g.termEn}</div>
              <p className="text-xs text-slate-700 mt-1.5 leading-relaxed">{g.definition}</p>
              <div className="text-[11px] text-slate-400 mt-1">Fonte: {g.source}</div>
            </div>
          ))}
        </div>
      )}

      {/* Preview Modal */}
      {previewFile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-4xl max-h-[90vh] bg-white rounded-lg border border-[#DCE3EC] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-[#DCE3EC] flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="text-xs text-slate-500">
                  {previewFile.category} · {previewFile.fileName}
                </div>
                <h3 className="font-display text-base font-bold text-[#0A2540] truncate">
                  {previewFile.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewFile(null)}
                className="p-1.5 text-slate-500 hover:text-[#0A2540]"
                aria-label="Fechar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-auto flex-1 bg-[#F6F8FB]">
              {previewFile.assetUrl && (
                <img
                  src={previewFile.assetUrl}
                  alt={previewFile.title}
                  className="max-h-[60vh] mx-auto rounded border border-[#DCE3EC]"
                />
              )}
              {!previewFile.assetUrl && previewUrl && previewFile.mimeType.startsWith('image/') && (
                <img src={previewUrl} alt={previewFile.title} className="max-h-[60vh] mx-auto rounded" />
              )}
              {previewUrl && previewFile.mimeType === 'application/pdf' && (
                <iframe src={previewUrl} title={previewFile.title} className="w-full h-[60vh] rounded border" />
              )}
              {previewUrl && previewFile.mimeType.startsWith('video/') && (
                <video controls src={previewUrl} className="w-full max-h-[60vh] bg-black rounded" />
              )}
              {previewUrl && previewFile.mimeType.startsWith('audio/') && (
                <audio controls src={previewUrl} className="w-full my-6" />
              )}
              {previewFile.textContent && (
                <pre className="p-4 rounded bg-[#06182A] text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed">
                  {previewFile.textContent}
                </pre>
              )}
              {!previewFile.assetUrl &&
                !previewFile.textContent &&
                !(
                  previewUrl &&
                  (previewFile.mimeType.startsWith('image/') ||
                    previewFile.mimeType === 'application/pdf' ||
                    previewFile.mimeType.startsWith('video/') ||
                    previewFile.mimeType.startsWith('audio/'))
                ) && (
                  <div className="p-8 text-center text-sm text-slate-600">
                    <BookOpen className="w-8 h-8 text-[#087EA4] mx-auto mb-2" />
                    Arquivo binário armazenado localmente ({previewFile.fileName}). Clique em Baixar para abrir no aplicativo correspondente.
                  </div>
                )}
              <p className="text-xs text-slate-600 mt-4">{previewFile.description}</p>
              <p className="text-[11px] text-slate-400 mt-1">{previewFile.licenseNote}</p>
            </div>
            <div className="px-6 py-3 border-t border-[#DCE3EC] flex justify-end gap-2 bg-white">
              <button
                type="button"
                onClick={() => handleDownloadFile(previewFile)}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#0A2540] px-4 py-2 text-xs font-semibold text-white"
              >
                <Download className="w-3.5 h-3.5" />
                Baixar arquivo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Upload Local File Modal */}
      {showUpload && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-lg bg-white rounded-lg border border-[#DCE3EC] p-6">
            <div className="flex items-center justify-between pb-3 border-b border-[#DCE3EC]">
              <h3 className="font-display text-base font-bold text-[#0A2540]">
                Importar Arquivo para Biblioteca Offline
              </h3>
              <button type="button" onClick={() => setShowUpload(false)} className="p-1 text-slate-500">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleUploadSubmit} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Arquivo (PDF, MP4, MP3, JPG/PNG/WebP, CSV, XLSX, .fds, DOCX)</label>
                <input
                  type="file"
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null;
                    setUpBlob(f);
                    if (f && !upTitle) setUpTitle(f.name.replace(/\.[^.]+$/, ''));
                  }}
                  className="w-full text-xs border border-[#CBD5E1] rounded-md p-2"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Título descritivo</label>
                <input
                  type="text"
                  value={upTitle}
                  onChange={(e) => setUpTitle(e.target.value)}
                  placeholder="ex.: PPC_EPCID_SérgioAraújo ou Videoaula Módulo 1"
                  className="w-full h-9 rounded-md border border-[#CBD5E1] px-3"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Categoria</label>
                  <select
                    value={upCat}
                    onChange={(e) => setUpCat(e.target.value as LibraryCategory)}
                    className="w-full h-9 rounded-md border border-[#CBD5E1] px-2 bg-white"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Disciplina</label>
                  <select
                    value={upDisc}
                    onChange={(e) => setUpDisc(e.target.value)}
                    className="w-full h-9 rounded-md border border-[#CBD5E1] px-2 bg-white"
                  >
                    <option value="geral">Geral / Transversal</option>
                    {disciplines.slice().sort((a, b) => a.order - b.order).map((d) => (
                      <option key={d.id} value={d.id}>{d.code} — {d.shortTitle}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Descrição / resumo técnico</label>
                <textarea
                  rows={2}
                  value={upDesc}
                  onChange={(e) => setUpDesc(e.target.value)}
                  className="w-full rounded-md border border-[#CBD5E1] p-2.5"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Nota de licença / direitos autorais</label>
                <input
                  type="text"
                  value={upLicense}
                  onChange={(e) => setUpLicense(e.target.value)}
                  className="w-full h-9 rounded-md border border-[#CBD5E1] px-3"
                />
              </div>
              {upErr && <p className="text-red-700">{upErr}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowUpload(false)} className="px-3.5 py-2 rounded-md border border-[#DCE3EC]">
                  Cancelar
                </button>
                <button type="submit" className="px-4 py-2 rounded-md bg-[#0A2540] text-white font-semibold">
                  Salvar offline
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Bibliography Modal */}
      {showAddBib && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-lg bg-white rounded-lg border border-[#DCE3EC] p-6">
            <div className="flex items-center justify-between pb-3 border-b border-[#DCE3EC]">
              <h3 className="font-display text-base font-bold text-[#0A2540]">Nova Referência Bibliográfica</h3>
              <button type="button" onClick={() => setShowAddBib(false)} className="p-1 text-slate-500">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddBib} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Autor(es) / Entidade *</label>
                <input required type="text" value={bibAuthors} onChange={(e) => setBibAuthors(e.target.value)} className="w-full h-9 rounded-md border border-[#CBD5E1] px-3" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Título completo *</label>
                <input required type="text" value={bibTitle} onChange={(e) => setBibTitle(e.target.value)} className="w-full h-9 rounded-md border border-[#CBD5E1] px-3" />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-semibold mb-1">Edição / Código</label>
                  <input type="text" value={bibEd} onChange={(e) => setBibEd(e.target.value)} className="w-full h-9 rounded-md border border-[#CBD5E1] px-2.5" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Editora / Órgão</label>
                  <input type="text" value={bibPub} onChange={(e) => setBibPub(e.target.value)} className="w-full h-9 rounded-md border border-[#CBD5E1] px-2.5" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Ano</label>
                  <input type="text" value={bibYear} onChange={(e) => setBibYear(e.target.value)} className="w-full h-9 rounded-md border border-[#CBD5E1] px-2.5" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-semibold mb-1">Tipo</label>
                  <select value={bibType} onChange={(e) => setBibType(e.target.value as 'basica' | 'complementar' | 'norma')} className="w-full h-9 rounded-md border border-[#CBD5E1] px-2 bg-white">
                    <option value="basica">Básica</option>
                    <option value="complementar">Complementar</option>
                    <option value="norma">Norma</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Disciplina</label>
                  <select value={bibDisc} onChange={(e) => setBibDisc(e.target.value)} className="w-full h-9 rounded-md border border-[#CBD5E1] px-2 bg-white">
                    <option value="geral">Geral</option>
                    {disciplines.map((d) => <option key={d.id} value={d.id}>{d.code}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Conferência</label>
                  <select value={bibStatus} onChange={(e) => setBibStatus(e.target.value as 'verificada' | 'pendente_conferencia_ppc')} className="w-full h-9 rounded-md border border-[#CBD5E1] px-2 bg-white">
                    <option value="verificada">Verificada</option>
                    <option value="pendente_conferencia_ppc">Pendente PPC</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowAddBib(false)} className="px-3.5 py-2 rounded-md border border-[#DCE3EC]">Cancelar</button>
                <button type="submit" className="px-4 py-2 rounded-md bg-[#0A2540] text-white font-semibold">Cadastrar</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
