import { VISUAL_GALLERY_META } from './assets';
import type { BibliographyItem, GlossaryTerm, LibraryFile } from '../types/epcid';

const NOW = '2026-12-08T12:00:00.000Z';

/**
 * Bibliografia técnica verificável (obras clássicas e normas reais de Fire Safety Engineering).
 * Não foram inventados números de página nem edições fictícias.
 * Itens marcados como 'pendente_conferencia_ppc' aguardam conferência direta com o arquivo
 * PPC_EPCID_SérgioAraújo202612080845.docx quando importado pelo administrador.
 */
export const SEED_BIBLIOGRAPHY: BibliographyItem[] = [
  {
    id: 'bib-01',
    disciplineId: 'geral',
    type: 'basica',
    authors: 'HURLEY, Morgan J. (Ed.) et al.',
    title: 'SFPE Handbook of Fire Protection Engineering',
    editionOrCode: '5th Edition',
    publisherOrBody: 'Springer / Society of Fire Protection Engineers (SFPE)',
    year: '2016',
    status: 'verificada',
    notes: 'Obra de referência mundial em engenharia de proteção contra incêndio por desempenho.',
    updatedAt: NOW,
  },
  {
    id: 'bib-02',
    disciplineId: 'disc-01',
    type: 'basica',
    authors: 'BERGMAN, Theodore L.; LAVINE, Adrienne S.; INCROPERA, Frank P.; DEWITT, David P.',
    title: 'Fundamentals of Heat and Mass Transfer',
    editionOrCode: 'Referência clássica (conferir edição no PPC)',
    publisherOrBody: 'John Wiley & Sons',
    year: '2011',
    status: 'pendente_conferencia_ppc',
    notes: 'Fundamentos de condução, convecção e radiação térmica.',
    updatedAt: NOW,
  },
  {
    id: 'bib-03',
    disciplineId: 'disc-01',
    type: 'complementar',
    authors: 'BIRD, R. Byron; STEWART, Warren E.; LIGHTFOOT, Edwin N.',
    title: 'Transport Phenomena',
    editionOrCode: '2nd Edition',
    publisherOrBody: 'John Wiley & Sons',
    year: '2007',
    status: 'pendente_conferencia_ppc',
    updatedAt: NOW,
  },
  {
    id: 'bib-04',
    disciplineId: 'disc-02',
    type: 'basica',
    authors: 'DRYSDALE, Dougal',
    title: 'An Introduction to Fire Dynamics',
    editionOrCode: '3rd Edition',
    publisherOrBody: 'John Wiley & Sons',
    year: '2011',
    status: 'verificada',
    notes: 'Referência central para combustão, ignição, chamas, pirólise e dinâmica do fogo.',
    updatedAt: NOW,
  },
  {
    id: 'bib-05',
    disciplineId: 'disc-02',
    type: 'complementar',
    authors: 'TURNS, Stephen R.',
    title: 'An Introduction to Combustion: Concepts and Applications',
    editionOrCode: '3rd Edition',
    publisherOrBody: 'McGraw-Hill',
    year: '2012',
    status: 'pendente_conferencia_ppc',
    updatedAt: NOW,
  },
  {
    id: 'bib-06',
    disciplineId: 'disc-03',
    type: 'basica',
    authors: 'KARLSSON, Björn; QUINTIERE, James G.',
    title: 'Enclosure Fire Dynamics',
    editionOrCode: '2nd Edition (conferir edição no PPC)',
    publisherOrBody: 'CRC Press',
    year: '2022',
    status: 'verificada',
    notes: 'Incêndios compartimentados, plumas, flashover, camadas quentes e ventilação.',
    updatedAt: NOW,
  },
  {
    id: 'bib-07',
    disciplineId: 'disc-03',
    type: 'complementar',
    authors: 'QUINTIERE, James G.',
    title: 'Fundamentals of Fire Phenomena',
    editionOrCode: '1st Edition',
    publisherOrBody: 'John Wiley & Sons',
    year: '2006',
    status: 'verificada',
    updatedAt: NOW,
  },
  {
    id: 'bib-08',
    disciplineId: 'disc-04',
    type: 'basica',
    authors: 'SOCIETY OF FIRE PROTECTION ENGINEERS (SFPE)',
    title: 'SFPE Engineering Guide to Performance-Based Fire Protection',
    editionOrCode: '2nd Edition',
    publisherOrBody: 'NFPA / SFPE',
    year: '2007',
    status: 'verificada',
    notes: 'Metodologia estruturada de PBD, FEB, cenários de incêndio e critérios de aceitação.',
    updatedAt: NOW,
  },
  {
    id: 'bib-09',
    disciplineId: 'disc-04',
    type: 'norma',
    authors: 'INTERNATIONAL ORGANIZATION FOR STANDARDIZATION (ISO)',
    title: 'Fire safety engineering — General principles (ISO 23932-1)',
    editionOrCode: 'ISO 23932-1:2018',
    publisherOrBody: 'ISO',
    year: '2018',
    status: 'verificada',
    notes: 'Referência normativa internacional citada (texto integral sujeito a licenciamento ISO).',
    updatedAt: NOW,
  },
  {
    id: 'bib-10',
    disciplineId: 'disc-04',
    type: 'norma',
    authors: 'NATIONAL FIRE PROTECTION ASSOCIATION (NFPA)',
    title: 'Life Safety Code (Capítulo Performance-Based Option)',
    editionOrCode: 'NFPA 101 (verificar edição vigente)',
    publisherOrBody: 'NFPA',
    year: '2024',
    status: 'pendente_conferencia_ppc',
    updatedAt: NOW,
  },
  {
    id: 'bib-11',
    disciplineId: 'disc-05',
    type: 'basica',
    authors: 'SOCIETY OF FIRE PROTECTION ENGINEERS (SFPE)',
    title: 'SFPE Engineering Guide to Fire Risk Assessment',
    editionOrCode: '2nd Edition',
    publisherOrBody: 'SFPE / Springer',
    year: '2023',
    status: 'verificada',
    updatedAt: NOW,
  },
  {
    id: 'bib-12',
    disciplineId: 'disc-05',
    type: 'norma',
    authors: 'INTERNATIONAL ORGANIZATION FOR STANDARDIZATION (ISO)',
    title: 'Reaction-to-fire tests — Heat release, smoke production and mass loss rate — Part 1: Cone calorimeter method',
    editionOrCode: 'ISO 5660-1',
    publisherOrBody: 'ISO',
    year: '2015',
    status: 'verificada',
    updatedAt: NOW,
  },
  {
    id: 'bib-13',
    disciplineId: 'disc-05',
    type: 'norma',
    authors: 'EUROPEAN COMMITTEE FOR STANDARDIZATION (CEN)',
    title: 'Fire classification of construction products and building elements — Parts 1 & 2',
    editionOrCode: 'EN 13501-1 / EN 13501-2 / EN 1363-1',
    publisherOrBody: 'CEN',
    year: '2018',
    status: 'verificada',
    updatedAt: NOW,
  },
  {
    id: 'bib-14',
    disciplineId: 'disc-05',
    type: 'norma',
    authors: 'INTERNATIONAL ORGANIZATION FOR STANDARDIZATION (ISO)',
    title: 'Fire-resistance tests — Elements of building construction — Part 1: General requirements',
    editionOrCode: 'ISO 834-1',
    publisherOrBody: 'ISO',
    year: '1999',
    status: 'verificada',
    updatedAt: NOW,
  },
  {
    id: 'bib-15',
    disciplineId: 'disc-05',
    type: 'norma',
    authors: 'ASSOCIAÇÃO BRASILEIRA DE NORMAS TÉCNICAS (ABNT)',
    title: 'Exigências de resistência ao fogo de elementos construtivos de edificações — Procedimento',
    editionOrCode: 'ABNT NBR 14432',
    publisherOrBody: 'ABNT',
    year: '2001',
    status: 'verificada',
    updatedAt: NOW,
  },
  {
    id: 'bib-16',
    disciplineId: 'disc-06',
    type: 'basica',
    authors: 'MCGRATTAN, Kevin; HOSTIKKA, Simo; FLOYD, Jason; MCDERMOTT, Randall; VANELLA, Marcos',
    title: 'Fire Dynamics Simulator (FDS) User’s Guide & Technical Reference Guide',
    editionOrCode: 'NIST Special Publication 1019 / 1018 (FDS 6)',
    publisherOrBody: 'NIST (Domínio público técnico EUA)',
    year: '2024',
    status: 'verificada',
    notes: 'Documentação oficial open-source do FDS e Smokeview.',
    updatedAt: NOW,
  },
  {
    id: 'bib-17',
    disciplineId: 'disc-06',
    type: 'complementar',
    authors: 'VERSTEEG, H. K.; MALALASEKERA, W.',
    title: 'An Introduction to Computational Fluid Dynamics: The Finite Volume Method',
    editionOrCode: '2nd Edition',
    publisherOrBody: 'Pearson Education',
    year: '2007',
    status: 'pendente_conferencia_ppc',
    updatedAt: NOW,
  },
  {
    id: 'bib-18',
    disciplineId: 'disc-07',
    type: 'basica',
    authors: 'BUCHANAN, Andrew H.; ABU, Anthony K.',
    title: 'Structural Design for Fire Safety',
    editionOrCode: '2nd Edition',
    publisherOrBody: 'John Wiley & Sons',
    year: '2017',
    status: 'verificada',
    updatedAt: NOW,
  },
  {
    id: 'bib-19',
    disciplineId: 'disc-07',
    type: 'norma',
    authors: 'ASSOCIAÇÃO BRASILEIRA DE NORMAS TÉCNICAS (ABNT)',
    title: 'Projeto de estruturas de aço e de estruturas mistas de aço e concreto de edifícios em situação de incêndio / Projeto de estruturas de concreto em situação de incêndio',
    editionOrCode: 'ABNT NBR 14323 / ABNT NBR 15200',
    publisherOrBody: 'ABNT',
    year: '2013',
    status: 'verificada',
    notes: 'Verificar eventuais revisões/emendas vigentes no catálogo oficial ABNT.',
    updatedAt: NOW,
  },
  {
    id: 'bib-20',
    disciplineId: 'disc-07',
    type: 'norma',
    authors: 'EUROPEAN COMMITTEE FOR STANDARDIZATION (CEN)',
    title: 'Eurocode 1, 2, 3, 4 e 5 — Part 1-2: Structural fire design',
    editionOrCode: 'EN 1991-1-2 / EN 1992-1-2 / EN 1993-1-2 / EN 1994-1-2 / EN 1995-1-2',
    publisherOrBody: 'CEN',
    year: '2002',
    status: 'verificada',
    updatedAt: NOW,
  },
  {
    id: 'bib-21',
    disciplineId: 'disc-08',
    type: 'basica',
    authors: 'SOCIETY OF FIRE PROTECTION ENGINEERS (SFPE)',
    title: 'SFPE Guide to Human Behavior in Fire',
    editionOrCode: '2nd Edition',
    publisherOrBody: 'Springer / SFPE',
    year: '2019',
    status: 'verificada',
    updatedAt: NOW,
  },
  {
    id: 'bib-22',
    disciplineId: 'disc-08',
    type: 'norma',
    authors: 'ASSOCIAÇÃO BRASILEIRA DE NORMAS TÉCNICAS (ABNT)',
    title: 'Saídas de emergência em edifícios',
    editionOrCode: 'ABNT NBR 9077',
    publisherOrBody: 'ABNT',
    year: '2001',
    status: 'verificada',
    updatedAt: NOW,
  },
  {
    id: 'bib-23',
    disciplineId: 'disc-09',
    type: 'basica',
    authors: 'RUSSELL, Stuart; NORVIG, Peter',
    title: 'Artificial Intelligence: A Modern Approach',
    editionOrCode: '4th Edition',
    publisherOrBody: 'Pearson',
    year: '2020',
    status: 'pendente_conferencia_ppc',
    updatedAt: NOW,
  },
  {
    id: 'bib-24',
    disciplineId: 'disc-09',
    type: 'complementar',
    authors: 'HUANG, Xinyan; TAM, Wai Cheong',
    title: 'Intelligent Building Fire Safety and Smart Firefighting',
    editionOrCode: '1st Edition (conferir referência no PPC)',
    publisherOrBody: 'Springer',
    year: '2024',
    status: 'pendente_conferencia_ppc',
    updatedAt: NOW,
  },
];

export const SEED_GLOSSARY: GlossaryTerm[] = [
  { id: 'glo-01', disciplineId: 'disc-04', termPt: 'Tempo Disponível para Escape Seguro', termEn: 'Available Safe Egress Time (ASET)', symbol: 'ASET', units: 's', definition: 'Intervalo entre a ignição e o instante em que as condições ambientais (temperatura, visibilidade, radiação ou toxicidade) atingem o limite de tenabilidade definido no projeto.', source: 'SFPE PBD Guide / ISO 23932-1' },
  { id: 'glo-02', disciplineId: 'disc-08', termPt: 'Tempo Requerido para Escape Seguro', termEn: 'Required Safe Egress Time (RSET)', symbol: 'RSET', units: 's', definition: 'Soma dos tempos de detecção, alarme, pré-movimento e deslocamento necessários para que os ocupantes alcancem um local seguro.', source: 'SFPE Guide to Human Behavior in Fire' },
  { id: 'glo-03', disciplineId: 'disc-02', termPt: 'Taxa de Liberação de Calor', termEn: 'Heat Release Rate (HRR)', symbol: 'Q̇', units: 'kW ou MW', definition: 'Energia térmica liberada pela combustão por unidade de tempo. Variável mais determinante da severidade de um incêndio.', source: 'Drysdale (2011) / Babrauskas' },
  { id: 'glo-04', disciplineId: 'disc-02', termPt: 'Carga de Incêndio Específica', termEn: 'Fire Load Density', symbol: 'q_fi', units: 'MJ/m²', definition: 'Energia calorífica total passível de ser liberada pela combustão completa de todos os materiais combustíveis em um espaço, dividida pela área de piso.', source: 'ABNT NBR 14432 / EN 1991-1-2' },
  { id: 'glo-05', disciplineId: 'disc-03', termPt: 'Inflamação Generalizada (Flashover)', termEn: 'Flashover', units: '—', definition: 'Transição rápida de um incêndio localizado para o envolvimento total das superfícies combustíveis expostas em um compartimento.', source: 'Karlsson & Quintiere / ISO 13943' },
  { id: 'glo-06', disciplineId: 'disc-03', termPt: 'Explosão por Aporte de Ar (Backdraft)', termEn: 'Backdraft', units: '—', definition: 'Deflagração rápida provocada pela admissão súbita de oxigênio em um compartimento confinado rico em gases quentes de combustão incompleta.', source: 'Drysdale (2011)' },
  { id: 'glo-07', disciplineId: 'disc-01', termPt: 'Plano Neutro', termEn: 'Neutral Plane', symbol: 'z_n', units: 'm', definition: 'Cota vertical em uma abertura de compartimento onde a diferença de pressão hidrostática entre o interior e o exterior é nula.', source: 'Karlsson & Quintiere' },
  { id: 'glo-08', disciplineId: 'disc-01', termPt: 'Difusividade Térmica', termEn: 'Thermal Diffusivity', symbol: 'α = k / (ρ·c_p)', units: 'm²/s', definition: 'Razão entre a capacidade de um material conduzir calor e sua capacidade de armazená-lo; governa o aquecimento em regime transiente.', source: 'Incropera et al.' },
  { id: 'glo-09', disciplineId: 'disc-01', termPt: 'Inércia Térmica', termEn: 'Thermal Inertia', symbol: 'k·ρ·c', units: 'W²·s/(m⁴·K²)', definition: 'Produto de condutividade térmica, densidade e calor específico; quanto menor, mais rápida a elevação da temperatura superficial sob fluxo de calor.', source: 'Drysdale (2011)' },
  { id: 'glo-10', disciplineId: 'disc-02', termPt: 'Razão de Equivalência', termEn: 'Equivalence Ratio', symbol: 'φ', units: 'adimensional', definition: 'Razão entre a relação combustível/ar real e a relação estequiométrica. φ < 1 indica mistura pobre; φ > 1 indica mistura rica (subventilada).', source: 'Turns (2012) / Drysdale' },
  { id: 'glo-11', disciplineId: 'disc-02', termPt: 'Pirólise', termEn: 'Pyrolysis', units: '—', definition: 'Decomposição termoquímica irreversível de um material sólido ou líquido sob calor, gerando gases inflamáveis que alimentam a chama.', source: 'Drysdale (2011)' },
  { id: 'glo-12', disciplineId: 'disc-03', termPt: 'Dose Efetiva Fracionária', termEn: 'Fractional Effective Dose (FED)', symbol: 'FED', units: 'adimensional', definition: 'Fração acumulada de dose tóxica ou térmica recebida por um ocupante em relação ao limiar que causa incapacitação (FED = 1,0 para 50% da população; critério típico 0,3).', source: 'ISO 13571 / SFPE Handbook' },
  { id: 'glo-13', disciplineId: 'disc-04', termPt: 'Documento Base de Engenharia de Incêndio', termEn: 'Fire Engineering Brief (FEB)', units: '—', definition: 'Documento preliminar acordado entre projetista, cliente e AHJ que define escopo, objetivos, critérios de desempenho, cenários e métodos de análise do PBD.', source: 'SFPE PBD Guide / IFEG' },
  { id: 'glo-14', disciplineId: 'disc-04', termPt: 'Autoridade Competente', termEn: 'Authority Having Jurisdiction (AHJ)', units: '—', definition: 'Órgão ou instituição legalmente responsável por aprovar projetos, soluções alternativas, equipamentos ou procedimentos de segurança contra incêndio.', source: 'NFPA / SFPE' },
  { id: 'glo-15', disciplineId: 'disc-05', termPt: 'Princípio ALARP', termEn: 'As Low As Reasonably Practicable', units: '—', definition: 'Critério de gerenciamento de risco que exige reduzir riscos na região intermediária até que o custo/esforço de redução adicional seja grosseiramente desproporcional ao benefício.', source: 'SFPE Fire Risk Guide' },
  { id: 'glo-16', disciplineId: 'disc-05', termPt: 'Critérios R, E e I', termEn: 'Load-bearing, Integrity, Insulation', symbol: 'R / E / I', units: 'min', definition: 'Estabilidade estrutural (R), estanqueidade a chamas e gases quentes (E) e isolamento térmico na face não exposta (I) em ensaios de resistência ao fogo.', source: 'EN 13501-2 / ISO 834-1' },
  { id: 'glo-17', disciplineId: 'disc-05', termPt: 'Calorímetro de Cone', termEn: 'Cone Calorimeter', units: 'kW/m²', definition: 'Equipamento padronizado (ISO 5660-1) para ensaio de reação ao fogo em escala de bancada, medindo HRR por consumo de oxigênio, tempo de ignição e fumaça.', source: 'ISO 5660-1' },
  { id: 'glo-18', disciplineId: 'disc-06', termPt: 'Diâmetro Característico do Incêndio', termEn: 'Characteristic Fire Diameter', symbol: 'D*', units: 'm', definition: 'Escala de comprimento usada para avaliar a resolução de malha em simulações FDS pela razão adimensional D*/δx.', source: 'NIST FDS User’s Guide' },
  { id: 'glo-19', disciplineId: 'disc-06', termPt: 'Simulação de Grandes Escalas', termEn: 'Large Eddy Simulation (LES)', units: '—', definition: 'Abordagem de modelagem de turbulência que resolve diretamente os vórtices maiores e modela os menores via filtro submalha — padrão no FDS.', source: 'NIST FDS Technical Reference' },
  { id: 'glo-20', disciplineId: 'disc-07', termPt: 'Fator de Massividade', termEn: 'Section Factor', symbol: 'Am/V ou Hp/A', units: 'm⁻¹', definition: 'Razão entre o perímetro/área exposta ao fogo e a área da seção transversal/volume de um perfil metálico; determina a velocidade de aquecimento.', source: 'ABNT NBR 14323 / EN 1993-1-2' },
  { id: 'glo-21', disciplineId: 'disc-07', termPt: 'Lascamento do Concreto (Spalling)', termEn: 'Explosive Spalling', units: '—', definition: 'Destacamento violento ou progressivo de camadas superficiais de concreto aquecido devido à pressão de vapor de água e tensões térmicas.', source: 'Buchanan & Abu (2017)' },
  { id: 'glo-22', disciplineId: 'disc-08', termPt: 'Tempo de Pré-Movimento', termEn: 'Pre-evacuation / Pre-movement Time', symbol: 't_pre', units: 's', definition: 'Tempo decorrido entre a percepção do alarme/sinais de incêndio e o início efetivo do deslocamento em direção à saída.', source: 'SFPE Guide to Human Behavior' },
  { id: 'glo-23', disciplineId: 'disc-08', termPt: 'Fluxo Específico', termEn: 'Specific Flow', symbol: 'F_s', units: 'p/(m·s)', definition: 'Número de pessoas que atravessam uma seção de saída por unidade de largura efetiva e por unidade de tempo.', source: 'SFPE Handbook (Nelson & Mowrer)' },
  { id: 'glo-24', disciplineId: 'disc-09', termPt: 'Geração Aumentada por Recuperação', termEn: 'Retrieval-Augmented Generation (RAG)', units: '—', definition: 'Arquitetura que recupera trechos verificados de uma base documental antes de acionar um modelo de linguagem, reduzindo alucinações e permitindo rastreabilidade.', source: 'Literatura técnica em LLMs' },
  { id: 'glo-25', disciplineId: 'disc-09', termPt: 'Gêmeo Digital', termEn: 'Digital Twin', units: '—', definition: 'Representação digital viva de uma edificação ou planta integrada a dados contínuos de sensores IoT e modelos físicos para monitoramento e previsão.', source: 'Huang & Tam (2024)' },
];

const FDS_TUNNEL_SAMPLE = `&HEAD CHID='epcid_tunel_didatico', TITLE='EPCID - Exemplo Didatico Tunel Longitudinal 40m' /
&MESH IJK=100,20,15, XB=0.0,40.0,0.0,8.0,0.0,6.0 /
&TIME T_END=180.0 /
&REAC FUEL='HEPTANE', SOOT_YIELD=0.037, CO_YIELD=0.010 /
&SURF ID='VENT_IN', VEL=-2.5, COLOR='CYAN' /
&SURF ID='FOCO_5MW', HRRPUA=1250.0, TAU_Q=-120.0, COLOR='RED' /
&OBST XB=14.0,16.0,3.0,5.0,0.0,0.6, SURF_IDS='FOCO_5MW','INERT','INERT' /
&VENT MB='XMIN', SURF_ID='VENT_IN' /
&VENT MB='XMAX', SURF_ID='OPEN' /
&SLCF PBY=4.0, QUANTITY='TEMPERATURE', VECTOR=.TRUE. /
&SLCF PBY=4.0, QUANTITY='VISIBILITY' /
&DEVC XYZ=25.0,4.0,5.2, QUANTITY='TEMPERATURE', ID='TC_JUSANTE' /
&DEVC XYZ=10.0,4.0,5.2, QUANTITY='TEMPERATURE', ID='TC_MONTANTE_BACKLAYERING' /
&TAIL /`;

const FDS_COMP_CSV_SAMPLE = `Time_s,HRR_kW,LayerHeight_m,Temp_2m_C,Temp_Upper_C,Visibility_2m_m,CO_ppm
0,0,4.00,20,20,30.0,0
30,42,3.82,21,36,30.0,4
60,169,3.45,23,78,28.5,14
90,380,2.98,27,138,24.2,32
120,675,2.52,34,212,18.4,68
150,1055,2.14,44,295,12.8,118
180,1500,1.86,58,382,8.6,195
210,1500,1.72,71,448,6.2,284
240,1500,1.65,82,492,5.1,360
270,1500,1.62,89,518,4.6,418
300,1500,1.60,94,534,4.3,465`;

const FIRE_LOAD_CSV_TEMPLATE = `Material,Massa_kg,Poder_Calorifico_MJ_kg,Energia_Total_MJ,Observacao
Madeira (mobiliario),1850,17.5,32375,Valor didatico tipico (celulose seca ~17-19 MJ/kg)
Papel e arquivo,920,17.0,15640,Referencia didatica SFPE/NBR 14432
Polietileno / plasticos,340,46.0,15640,Polimero de alto poder calorifico
Espuma de poliuretano,120,26.0,3120,Estofados e cadeiras
Tecidos / carpetes,180,20.0,3600,Mistura sintetico-natural`;

const FEB_CHECKLIST_MD = `# MODELO DE CHECKLIST — FIRE ENGINEERING BRIEF (FEB)
UNIVERSYGMA EPCID · Disciplina 04 (PBD)

1. Identificação do Empreendimento
   - Nome, localização, altura, área construída, ocupação principal e secundária.
   - Autoridade Competente (AHJ) e equipe envolvida.

2. Escopo e Desvios Prescritivos
   - Listar itens que atendem integralmente ao código prescritivo.
   - Descrever objetivamente cada solução alternativa proposta.

3. Objetivos de Segurança e Critérios de Desempenho
   - Segurança à vida (ex.: tenabilidade ASET vs RSET).
   - Proteção patrimonial / continuidade operacional / atuação dos bombeiros.
   - Critérios quantitativos (Temperatura, Radiação, Visibilidade, FED, Estabilidade Estrutural).

4. Cenários de Incêndio de Projeto (Design Fire Scenarios)
   - Localização, curva HRR (alfa t², pico, decaimento), rendimentos de fuligem e CO.
   - Cenários com falha simples de sistema ativo (robustez).

5. Métodos de Análise, Software e Validação
   - Modelos analíticos, FDS/Smokeview, Pathfinder/JuPedSim, SAFIR.
   - Parâmetros de malha (D*/dx), hipóteses, incertezas e margens de segurança.

6. Gestão de Segurança e Comissionamento
   - Restrições de carga de incêndio, manutenção, testes integrados e registro de aprovação.`;

export const SEED_LIBRARY_FILES: LibraryFile[] = [
  ...VISUAL_GALLERY_META.map((vis) => ({
    id: `lib-${vis.id}`,
    title: vis.title,
    description: vis.caption,
    category: 'Imagens' as const,
    disciplineId: vis.disciplineId,
    fileName: `${vis.figureCode}.jpg`,
    mimeType: 'image/jpeg',
    sizeBytes: 340000,
    assetUrl: vis.url,
    figureCode: vis.figureCode,
    credit: vis.credit,
    licenseNote: 'Acervo didático original UNIVERSYGMA EPCID — uso acadêmico offline.',
    uploadedBy: 'UNIVERSYGMA EPCID',
    createdAt: NOW,
    updatedAt: NOW,
  })),
  {
    id: 'lib-fds-01',
    title: 'Arquivo FDS Didático — Túnel Rodoviário com Ventilação Longitudinal',
    description:
      'Script de entrada .fds para estudo de malha cartesiana, ventilação longitudinal (2,5 m/s) e monitoramento de backlayering no FDS 6 + Smokeview.',
    category: 'Arquivos de simulação',
    disciplineId: 'disc-06',
    fileName: 'epcid_tunel_didatico.fds',
    mimeType: 'text/plain',
    sizeBytes: FDS_TUNNEL_SAMPLE.length,
    textContent: FDS_TUNNEL_SAMPLE,
    licenseNote: 'Exemplo didático aberto UNIVERSYGMA EPCID (não usar diretamente em projetos executivos).',
    uploadedBy: 'Coordenação EPCID',
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 'lib-csv-fds',
    title: 'Dataset Pré-Calculado (CSV) — Compartimento 6×5×4 m (1,5 MW)',
    description:
      'Série temporal didática de HRR, altura de camada, temperatura a 2,0 m, temperatura da camada quente, visibilidade e CO para importação no Engineering Lab ou Python.',
    category: 'Arquivos de simulação',
    disciplineId: 'disc-06',
    fileName: 'epcid_compartimento_resultados.csv',
    mimeType: 'text/csv',
    sizeBytes: FDS_COMP_CSV_SAMPLE.length,
    textContent: FDS_COMP_CSV_SAMPLE,
    licenseNote: 'Série didática ilustrativa — compatível com importação no Visualizador de Cenários.',
    uploadedBy: 'Coordenação EPCID',
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 'lib-csv-carga',
    title: 'Planilha Modelo (CSV) — Levantamento de Carga de Incêndio Específica',
    description:
      'Template editável em Excel/LibreOffice Calc para inventário de massas combustíveis e cálculo de energia total (MJ).',
    category: 'Planilhas',
    disciplineId: 'disc-02',
    fileName: 'modelo_carga_incendio_epcid.csv',
    mimeType: 'text/csv',
    sizeBytes: FIRE_LOAD_CSV_TEMPLATE.length,
    textContent: FIRE_LOAD_CSV_TEMPLATE,
    licenseNote: 'Uso livre acadêmico — conferir poderes caloríficos com norma vigente.',
    uploadedBy: 'Coordenação EPCID',
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 'lib-guia-feb',
    title: 'Checklist Estruturado — Fire Engineering Brief (FEB)',
    description:
      'Roteiro prático para elaboração e revisão de FEB destinado a reuniões preliminares com equipe de projeto e AHJ.',
    category: 'Guias técnicos',
    disciplineId: 'disc-04',
    fileName: 'checklist_feb_epcid.md',
    mimeType: 'text/markdown',
    sizeBytes: FEB_CHECKLIST_MD.length,
    textContent: FEB_CHECKLIST_MD,
    licenseNote: 'Material didático institucional UNIVERSYGMA EPCID.',
    uploadedBy: 'Prof. Sérgio Baptista de Araújo',
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: 'lib-guia-elec',
    title: 'Roteiro de Empacotamento Desktop Windows (.EXE) via Electron',
    description:
      'Guia técnico para empacotar a build estática (dist/) da plataforma EPCID em instalador Windows offline com Electron.',
    category: 'Manuais de software',
    disciplineId: 'geral',
    fileName: 'guia_electron_offline.md',
    mimeType: 'text/markdown',
    sizeBytes: 980,
    textContent: `# EMPACOTAMENTO ELECTRON (.EXE) — UNIVERSYGMA EPCID
1. Executar build de producao offline: npm run build
2. Instalar electron e electron-builder em repositorio desktop dedicado:
   npm install -D electron electron-builder
3. Apontar BrowserWindow.loadFile('dist/index.html') com protocol relativo ou servidor estatico local 127.0.0.1.
4. Manter userData do Chromium habilitado para persistir o banco IndexedDB entre reinicializacoes.
5. Incluir rotina de backup ZIP periodico pela aba Backup & Offline antes de atualizar versoes.
6. Assinar digitalmente o instalador NSIS (.exe) antes da distribuicao institucional.`,
    licenseNote: 'Documentação técnica interna UNIVERSYGMA EPCID.',
    uploadedBy: 'Arquitetura de Software',
    createdAt: NOW,
    updatedAt: NOW,
  },
];
