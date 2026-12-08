import React, { useState } from 'react';
import { Bot, CheckCircle2, Cpu, Download, Info, ShieldAlert, WifiOff } from 'lucide-react';
import { EPCID_IMAGES } from '../data/assets';
import { useOnlineStatus } from '../hooks/usePWA';
import type { CourseSettings } from '../types/epcid';
import { exportUserManualPdf } from '../utils/pdfGenerator';
import { ResilientImage } from './BrandMark';

interface InstitutionalViewProps {
  settings: CourseSettings;
  onUpdateSettings?: (partial: Partial<CourseSettings>) => Promise<void>;
  isAdmin: boolean;
}

type InstTab = 'instituicao' | 'curso' | 'objetivos' | 'orientacoes' | 'manual' | 'tecnica' | 'ia_opcional';

export const InstitutionalView: React.FC<InstitutionalViewProps> = ({
  settings,
  onUpdateSettings,
  isAdmin,
}) => {
  const [tab, setTab] = useState<InstTab>('instituicao');
  const isOnline = useOnlineStatus();
  const [aiEndpoint, setAiEndpoint] = useState(settings.optionalLocalAiEndpoint || '');
  const [aiModel, setAiModel] = useState(settings.optionalLocalAiModel || '');
  const [aiStatusMsg, setAiStatusMsg] = useState('');
  const [exportingManual, setExportingManual] = useState(false);

  const handleDownloadManual = async () => {
    if (exportingManual) return;
    setExportingManual(true);
    try {
      await exportUserManualPdf(settings);
    } finally {
      setExportingManual(false);
    }
  };

  const tabs: { id: InstTab; label: string }[] = [
    { id: 'instituicao', label: 'Institucional' },
    { id: 'curso', label: 'Apresentação do Curso' },
    { id: 'objetivos', label: 'Objetivos e Competências' },
    { id: 'orientacoes', label: 'Orientações de Estudo' },
    { id: 'manual', label: 'Manual do Aluno' },
    { id: 'tecnica', label: 'Documentação & Electron' },
    { id: 'ia_opcional', label: 'Módulo IA (Opcional)' },
  ];

  const handleSaveAiConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdateSettings) return;
    await onUpdateSettings({
      optionalLocalAiEndpoint: aiEndpoint.trim(),
      optionalLocalAiModel: aiModel.trim(),
    });
    setAiStatusMsg('Configuração salva no banco local. Nenhum texto é enviado automaticamente.');
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="text-xs text-slate-500">Ambientes 01 a 05 · Referência Acadêmica e Normativa</div>
        <h1 className="font-display text-2xl font-bold text-[#0A2540] mt-0.5">
          Apresentação, Manual do Aluno e Documentação
        </h1>
      </div>

      <div className="flex flex-wrap gap-1 p-1 bg-[#E9EFF6] rounded-lg w-fit max-w-full">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              tab === t.id
                ? 'bg-white text-[#0A2540] shadow-sm'
                : 'text-slate-600 hover:text-[#0A2540]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'instituicao' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white rounded-lg border border-[#DCE3EC] p-7 space-y-4">
            <h2 className="font-display text-xl font-bold text-[#0A2540]">
              {settings.institutionName}
            </h2>
            <p className="text-sm text-slate-700 leading-relaxed">
              A <strong>UNIVERSYGMA – SCIE Engineering Academy</strong>, em parceria tecnológica com a{' '}
              <strong>{settings.partnerName}</strong>, desenvolve formação especializada em Engenharia de Segurança Contra Incêndio, gestão de riscos, modelagem computacional e inteligência artificial aplicada.
            </p>
            <div className="grid sm:grid-cols-2 gap-4 pt-2 text-sm">
              <div className="rounded-md bg-[#F6F8FB] border border-[#DCE3EC] p-4">
                <div className="text-xs text-slate-500">Coordenação Acadêmica</div>
                <div className="font-semibold text-[#0A2540] mt-1">{settings.coordinatorName}</div>
              </div>
              <div className="rounded-md bg-[#F6F8FB] border border-[#DCE3EC] p-4">
                <div className="text-xs text-slate-500">Documento de Referência</div>
                <div className="font-mono text-xs font-semibold text-[#0A2540] mt-1 break-all">
                  {settings.ppcReferenceFilename}
                </div>
              </div>
            </div>
            <div className="rounded-md bg-amber-50 border border-amber-200 p-4 text-xs text-amber-900 leading-relaxed flex gap-2.5">
              <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
              <div>
                <strong>Nota sobre o PPC e site de referência:</strong> o arquivo <code>{settings.ppcReferenceFilename}</code> não estava anexado separadamente no pacote inicial, e o endereço externo <code>comphumano.netlify.app</code> não expôs código-fonte para inspeção automática. A matriz integral de 9 disciplinas (360 h), unidades, bibliografia e estrutura EAD foi construída diretamente a partir das especificações completas do Prompt Master. O administrador pode importar o <code>.docx</code> ou PDF do PPC diretamente na <strong>Biblioteca Técnica</strong> e atualizar ementas/aulas pelo <strong>Editor Administrativo</strong> sem perda de dados.
              </div>
            </div>
          </div>
          <div className="lg:col-span-5 rounded-lg overflow-hidden border border-[#DCE3EC] bg-[#0A2540]">
            <ResilientImage
              src={EPCID_IMAGES.aiDigitalTwin}
              alt="Digital Twin de edificação com sistemas de proteção contra incêndio"
              fallbackTitle="UNIVERSYGMA – SCIE"
              className="w-full h-full object-cover min-h-[280px]"
            />
          </div>
        </div>
      )}

      {tab === 'curso' && (
        <div className="bg-white rounded-lg border border-[#DCE3EC] p-7 space-y-5 max-w-4xl">
          <h2 className="font-display text-xl font-bold text-[#0A2540]">
            {settings.courseTitle}
          </h2>
          <p className="text-sm text-[#087EA4] font-medium">{settings.courseSubtitle}</p>
          <p className="text-sm text-slate-700 leading-relaxed">
            O programa EPCID forma especialistas aptos a conceber, modelar, validar, documentar e auditar soluções de Engenharia de Proteção Contra Incêndio Baseada em Desempenho (Performance-Based Design — PBD). Superando a aplicação meramente mecânica de tabelas prescritivas, o curso percorre desde os fundamentos de fenômenos de transporte, combustão e ciência do fogo até modelagem CFD open-source (FDS, Smokeview, FireFOAM), desempenho estrutural termoestrutural, evacuação de pessoas e governança de Inteligência Artificial.
          </p>
          <div className="grid sm:grid-cols-4 gap-4 pt-2 tabular-nums">
            {[
              { k: 'Carga horária', v: `${settings.totalHours} horas` },
              { k: 'Duração prevista', v: `${settings.durationMonths} meses` },
              { k: 'Modalidade', v: settings.modality },
              { k: 'Disciplinas', v: '9 × 40 horas' },
            ].map((item) => (
              <div key={item.k} className="rounded-md bg-[#F6F8FB] border border-[#DCE3EC] p-3.5">
                <div className="text-xs text-slate-500">{item.k}</div>
                <div className="font-display text-base font-bold text-[#0A2540] mt-0.5">{item.v}</div>
              </div>
            ))}
          </div>
          <div className="rounded-md border border-[#DCE3EC] bg-[#F6F8FB] p-4 text-xs text-slate-600 leading-relaxed">
            {settings.accreditationDisclaimer}
          </div>
        </div>
      )}

      {tab === 'objetivos' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-lg border border-[#DCE3EC] p-7 space-y-3">
            <h2 className="font-display text-lg font-bold text-[#0A2540]">Objetivos Formativos</h2>
            <ul className="space-y-2.5 text-sm text-slate-700">
              {[
                'Dominar os fundamentos físicos e químicos do fogo, combustão, transferência de calor e movimentação de fumaça.',
                'Aplicar metodologias internacionais de PBD (SFPE, ISO 23932-1, NFPA 101, BS 7974) com rigor e rastreabilidade.',
                'Conduzir avaliações de risco (matrizes, ALARP, árvores de falhas/eventos) e interpretar ensaios de reação e resistência ao fogo.',
                'Especificar, auditar e interpretar simulações CFD com ferramentas open-source (FDS, Smokeview, OpenFOAM/FireFOAM, ParaView).',
                'Avaliar o comportamento estrutural de aço, concreto, madeira e sistemas mistos sob ações térmicas nominais e naturais.',
                'Quantificar evacuação e dinâmica de pedestres (ASET/RSET, modelo hidráulico SFPE e agentes).',
                'Projetar fluxos auditáveis de Inteligência Artificial (RAG, ML, visão computacional, IoT e Digital Twins) respeitando ética e responsabilidade profissional.',
              ].map((obj) => (
                <li key={obj} className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#087EA4] shrink-0 mt-0.5" />
                  <span>{obj}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="bg-white rounded-lg border border-[#DCE3EC] p-7 space-y-3">
            <h2 className="font-display text-lg font-bold text-[#0A2540]">Distinção de Classificação Técnica</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Para controle de qualidade e confiabilidade técnica, todos os conteúdos, fórmulas e questões desta plataforma distinguem explicitamente seis categorias:
            </p>
            <div className="divide-y divide-[#EDF1F6] text-xs">
              {[
                ['Exigência normativa', 'Parâmetro ou critério vinculado a norma formal (ex.: ISO 834-1, EN 13501, ABNT NBR). Conferir edição vigente.'],
                ['Recomendação técnica', 'Boa prática consagrada em guias internacionais (SFPE, IFEG, NIST).'],
                ['Hipótese de cálculo', 'Premissa ou correlação analítica com domínio de validade restrito.'],
                ['Exemplo didático', 'Exercício numérico ilustrativo elaborado para aprendizagem.'],
                ['Resultado de simulação', 'Saída de modelo computacional dependente de malha e condições de contorno.'],
                ['Resultado experimental', 'Dado ou relação obtida em ensaios laboratoriais (ex.: Huggett 13,1 MJ/kg O₂).'],
              ].map(([k, v]) => (
                <div key={k} className="py-2.5">
                  <div className="font-semibold text-[#0A2540]">{k}</div>
                  <div className="text-slate-600 mt-0.5">{v}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'orientacoes' && (
        <div className="bg-white rounded-lg border border-[#DCE3EC] p-7 space-y-4 max-w-4xl">
          <h2 className="font-display text-lg font-bold text-[#0A2540]">Orientações de Estudo (Trilha de 12 Meses)</h2>
          <p className="text-sm text-slate-700 leading-relaxed">
            Para concluir as 360 horas em 12 meses, recomenda-se uma dedicação média de <strong>7 a 8 horas por semana</strong> (cerca de 30 horas/mês), dedicando aproximadamente 5 semanas a cada disciplina de 40 horas.
          </p>
          <div className="grid sm:grid-cols-3 gap-4 text-xs">
            {[
              ['1. Ciclo Fundamental (Meses 1–4)', 'Conclua EPCID-01 (Fenômenos), EPCID-02 (Combustão) e EPCID-03 (Ciência do Fogo) antes de avançar para CFD e Estruturas.'],
              ['2. Ciclo Metodológico (Meses 5–8)', 'Curse EPCID-04 (PBD), EPCID-05 (Risco/Reação/Resistência) e EPCID-06 (CFD Open-Source) praticando nos simuladores e com arquivos .fds.'],
              ['3. Ciclo Aplicado (Meses 9–12)', 'Finalize EPCID-07 (Estrutural), EPCID-08 (Evacuação) e EPCID-09 (IA Aplicada), realizando o Simulado Geral e a Avaliação Final Integrada.'],
            ].map(([title, desc]) => (
              <div key={title} className="rounded-md bg-[#F6F8FB] border border-[#DCE3EC] p-4">
                <div className="font-semibold text-[#0A2540]">{title}</div>
                <p className="text-slate-600 mt-1.5 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
          <p className="text-xs text-slate-600">
            <strong>Dica offline:</strong> seu tempo de leitura e a seção exata em que você interromper uma aula são salvos automaticamente no IndexedDB. Use o botão <em>Retomar última aula</em> no Dashboard sempre que reabrir o aplicativo.
          </p>
        </div>
      )}

      {tab === 'manual' && (
        <div className="bg-white rounded-lg border border-[#DCE3EC] p-7 space-y-5 max-w-4xl text-sm text-slate-700 leading-relaxed">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#DCE3EC]">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0A2540]">
                Manual do Usuário & Regras Acadêmicas
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Guia operacional completo com 11 capítulos para exportação em PDF e impressão A4.
              </p>
            </div>
            <button
              type="button"
              disabled={exportingManual}
              onClick={handleDownloadManual}
              className="inline-flex items-center justify-center gap-2 rounded-md bg-[#0A2540] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#103558] transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <Download className="w-4 h-4 text-[#00B4D8]" />
              {exportingManual
                ? 'Gerando Manual PDF...'
                : 'Baixar Manual do Usuário Completo (PDF para Impressão)'}
            </button>
          </div>
          <div className="grid sm:grid-cols-3 gap-4 text-xs tabular-nums">
            <div className="rounded-md border border-[#DCE3EC] p-4">
              <div className="text-slate-500">Nota mínima de aprovação</div>
              <div className="font-display text-xl font-bold text-[#0A2540] mt-1">{settings.passingGrade.toFixed(1)} / 10,0</div>
            </div>
            <div className="rounded-md border border-[#DCE3EC] p-4">
              <div className="text-slate-500">Frequência / conclusão mínima</div>
              <div className="font-display text-xl font-bold text-[#0A2540] mt-1">{settings.minAttendancePercent}%</div>
            </div>
            <div className="rounded-md border border-[#DCE3EC] p-4">
              <div className="text-slate-500">Tentativas padrão por prova</div>
              <div className="font-display text-xl font-bold text-[#0A2540] mt-1">
                {settings.maxStandardAttempts} {settings.allowRecoveryExam ? '+ recuperação' : ''}
              </div>
            </div>
          </div>
          <ul className="space-y-2 text-sm list-disc pl-5">
            <li><strong>Acesso principal e modo offline de alunos:</strong> a coordenação utiliza a conta administrativa <code>sygmasms@gmail.com</code> (com hash PBKDF2-SHA256 local). Os discentes dispõem do botão <em>Entrar como Aluno Offline (Acesso Imediato)</em> ou cadastro local rápido por nome e matrícula na tela inicial, sem depender de internet.</li>
            <li><strong>Publicação Livro-Texto em PDF:</strong> disponível no menu <em>Livro-Texto & Apostilas</em>, reunindo todos os 9 capítulos, 12 figuras técnicas, 4 diagramas científicos, fórmulas em imagem PNG de alta definição, glossário bilíngue e bibliografia para impressão.</li>
            <li><strong>Exercícios de aprendizagem:</strong> permitem feedback imediato questão a questão com resolução comentada e não consomem tentativas de prova.</li>
            <li><strong>Provas por disciplina:</strong> sorteiam questões aleatórias do banco sem repetição; o gabarito comentado é exibido somente após o envio final.</li>
            <li><strong>Recuperação:</strong> caso o aluno não alcance {settings.passingGrade.toFixed(1)} nas {settings.maxStandardAttempts} tentativas regulares, habilita-se avaliação de recuperação com sorteio priorizando tópicos errados.</li>
            <li><strong>Tutoria offline:</strong> dúvidas enviadas ficam registradas localmente e podem ser exportadas em arquivo <code>.json</code> para envio ao tutor e posterior importação das respostas.</li>
            <li><strong>Backup pessoal:</strong> recomenda-se exportar seu pacote de backup em ZIP periodicamente antes de limpar dados do navegador ou trocar de computador.</li>
          </ul>
        </div>
      )}

      {tab === 'tecnica' && (
        <div className="bg-white rounded-lg border border-[#DCE3EC] p-7 space-y-5 max-w-4xl text-sm text-slate-700 leading-relaxed">
          <div className="flex items-center gap-2">
            <Cpu className="w-5 h-5 text-[#087EA4]" />
            <h2 className="font-display text-lg font-bold text-[#0A2540]">
              Documentação Técnica — Instalação, Offline, Segurança e Electron (.EXE)
            </h2>
          </div>
          <div className="space-y-3 text-xs leading-relaxed">
            <p>
              <strong>1. Arquitetura Offline-First:</strong> React 19 + TypeScript + Vite + Tailwind CSS v4 + <strong>Dexie.js (IndexedDB)</strong> + <strong>Workbox Service Worker (PWA)</strong> + <strong>jsPDF</strong> + <strong>JSZip</strong> + <strong>Recharts</strong>. Nenhuma funcionalidade acadêmica essencial depende de Firebase, Supabase ou APIs remotas.
            </p>
            <p>
              <strong>2. Banco de Dados Local (UniversygmaEpcidDB v{settings.schemaVersion}):</strong> 16 tabelas relacionais com chaves únicas, auditoria de alterações, verificação de integridade referencial e armazenamento binário (<code>Blob</code>) para PDFs, vídeos MP4, áudios MP3, imagens, planilhas e arquivos <code>.fds</code>.
            </p>
            <p>
              <strong>3. Instalação como PWA:</strong> após o primeiro carregamento, clique em <em>Instalar app</em> na barra superior (ou no ícone de instalação do Chrome/Edge) ou use <em>Compartilhar → Adicionar à Tela de Início</em> no Safari iOS.
            </p>
            <p>
              <strong>4. Empacotamento Windows (.EXE) via Electron:</strong> na aba <strong>Backup & Offline</strong> você pode baixar o template <code>electron-main.cjs</code> pronto para carregar a pasta <code>dist/</code> gerada por <code>npm run build</code>, preservando o diretório <code>userData</code> (onde o Chromium armazena o IndexedDB) entre atualizações do instalador NSIS.
            </p>
            <p>
              <strong>5. Limitações de Segurança Offline:</strong> as credenciais locais utilizam <code>PBKDF2-SHA256</code> (100.000 iterações) com salt aleatório de 128 bits. Porém, em qualquer distribuição exclusivamente offline no dispositivo do usuário, não é tecnicamente possível impedir cópia de arquivos, inspeção local do DevTools ou compartilhamento voluntário de senhas.
            </p>
            <p>
              <strong>6. Otimização para Deploy no Netlify:</strong> o projeto inclui <code>netlify.toml</code> (build <code>npm run build</code> → <code>dist</code>, Node 22) e <code>public/_redirects</code> para roteamento SPA (<code>/* /index.html 200</code>), cabeçalho explícito <code>Content-Type: image/jpeg</code> para arquivos <code>.jfif</code>, revalidação obrigatória de <code>sw.js</code> e <code>manifest.webmanifest</code>, além de precaching offline Workbox de todas as imagens técnicas e fontes.
            </p>
          </div>
        </div>
      )}

      {tab === 'ia_opcional' && (
        <div className="bg-white rounded-lg border border-[#DCE3EC] p-7 space-y-5 max-w-3xl">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <Bot className="w-5 h-5 text-[#087EA4]" />
              <div>
                <h2 className="font-display text-lg font-bold text-[#0A2540]">
                  Módulo Opcional de IA Generativa (Offline-Aware)
                </h2>
                <p className="text-xs text-slate-500">
                  Preparado para futura integração com modelos locais (ex.: Ollama / LM Studio / vLLM).
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-md bg-[#F6F8FB] border border-[#DCE3EC] p-4 flex items-start gap-3 text-xs text-slate-700 leading-relaxed">
            {!isOnline ? (
              <WifiOff className="w-4 h-4 text-[#C2410C] shrink-0 mt-0.5" />
            ) : (
              <ShieldAlert className="w-4 h-4 text-[#087EA4] shrink-0 mt-0.5" />
            )}
            <div>
              <strong>Status atual:</strong>{' '}
              {!isOnline
                ? 'Sem conexão de rede detectada e nenhum modelo local ativo. Funções de IA generativa estão indisponíveis — a plataforma NÃO simula respostas de IA offline.'
                : settings.optionalLocalAiEndpoint
                ? `Endpoint local configurado (${settings.optionalLocalAiEndpoint}). Todas as funções acadêmicas do EAD continuam operando 100% independentes deste módulo.`
                : 'Nenhum modelo local instalado/configurado. Recursos de IA generativa exigem conexão ou servidor local (ex.: http://127.0.0.1:11434) e são estritamente opcionais.'}
            </div>
          </div>

          {isAdmin && onUpdateSettings && (
            <form onSubmit={handleSaveAiConfig} className="space-y-3 pt-2 border-t border-[#DCE3EC]">
              <div className="text-xs font-semibold text-[#0A2540]">
                Configuração administrativa de endpoint local opcional
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-600 mb-1">URL do servidor local (opcional)</label>
                  <input
                    type="text"
                    value={aiEndpoint}
                    onChange={(e) => setAiEndpoint(e.target.value)}
                    placeholder="http://127.0.0.1:11434"
                    className="w-full h-9 rounded-md border border-[#CBD5E1] px-3 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">Identificador do modelo local</label>
                  <input
                    type="text"
                    value={aiModel}
                    onChange={(e) => setAiModel(e.target.value)}
                    placeholder="ex.: llama3.1:8b"
                    className="w-full h-9 rounded-md border border-[#CBD5E1] px-3 text-xs font-mono"
                  />
                </div>
              </div>
              {aiStatusMsg && <p className="text-xs text-emerald-700">{aiStatusMsg}</p>}
              <button
                type="submit"
                className="px-4 py-2 rounded-md bg-[#0A2540] text-xs font-semibold text-white hover:bg-[#103558]"
              >
                Salvar configuração
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
};
