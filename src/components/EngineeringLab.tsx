import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookmarkCheck,
  Calculator,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Flame,
  FolderOpen,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { db, logAudit } from '../db/epcidDb';
import type { CourseSettings, Discipline, SavedSimulation, UserAccount } from '../types/epcid';
import { generateId } from '../utils/crypto';
import { exportSimulatorReportPdf } from '../utils/pdfGenerator';
import { EvacuationCanvas, type EvacSnapshot } from './EvacuationCanvas';

interface EngineeringLabProps {
  currentUser: UserAccount;
  disciplines: Discipline[];
  simulations: SavedSimulation[];
  settings: CourseSettings;
  initialToolId?: string;
  onDataChanged: () => Promise<void>;
}

interface ToolDef {
  id: string;
  num: number;
  name: string;
  shortName: string;
  group: string;
  disciplineCode: string;
  disciplineId: string;
  summary: string;
  equations: string[];
  assumptions: string[];
  limitations: string[];
  references: string[];
}

const TOOLS: ToolDef[] = [
  {
    id: 'hrr',
    num: 1,
    name: 'Calculadora de HRR (Taxa de Liberação de Calor)',
    shortName: 'Taxa HRR',
    group: 'Dinâmica do Incêndio',
    disciplineCode: 'EPCID-02',
    disciplineId: 'disc-02',
    summary: 'Estima a potência térmica liberada por queima em poça ou superfície sólida controlada por combustível.',
    equations: ['Q_dot = m_dot" × A_f × chi × Delta_Hc (kW)'],
    assumptions: [
      'Regime controlado pelo combustível (ventilação suficiente no compartimento).',
      'Eficiência de combustão (chi) e taxa de perda de massa por área (m") médias constantes.',
    ],
    limitations: [
      'Não representa transição para regime controlado por ventilação (pós-flashover).',
      'Não considera re-radiação das paredes e camada quente elevando m_dot".',
    ],
    references: [
      'SFPE Handbook of Fire Protection Engineering, 5th ed. (Hurley et al., 2016).',
      'Drysdale, D. An Introduction to Fire Dynamics, 3rd ed. Wiley, 2011.',
    ],
  },
  {
    id: 'fire_load',
    num: 2,
    name: 'Calculadora de Carga de Incêndio Específica',
    shortName: 'Carga de Incêndio',
    group: 'Dinâmica do Incêndio',
    disciplineCode: 'EPCID-02',
    disciplineId: 'disc-02',
    summary: 'Soma a energia térmica potencial dos materiais combustíveis por unidade de área de piso (MJ/m²).',
    equations: ['q_fi = Sum(M_i × H_i) / A_f (MJ/m²)', 'E_total = Sum(M_i × H_i) (MJ)'],
    assumptions: [
      'Distribuição uniforme dos materiais sobre a área de piso A_f.',
      'Poderes caloríficos inferiores (PCI) característicos dos materiais informados.',
    ],
    limitations: [
      'Não substitui levantamento normativo completo (ex.: ABNT NBR 14432 / EN 1991-1-2) nem considera fator de combustão m.',
      'Carga de incêndio alta não define isoladamente a velocidade de crescimento (HRR).',
    ],
    references: [
      'ABNT NBR 14432 — Exigências de resistência ao fogo de elementos construtivos.',
      'EN 1991-1-2 — Eurocode 1: Actions on structures exposed to fire (Annex E).',
    ],
  },
  {
    id: 't_squared',
    num: 3,
    name: 'Curvas de Desenvolvimento de Incêndio t²',
    shortName: 'Curvas t²',
    group: 'Dinâmica do Incêndio',
    disciplineCode: 'EPCID-02',
    disciplineId: 'disc-02',
    summary: 'Modela crescimento quadrático (Lento, Médio, Rápido, Ultrarrápido) com platô estacionário e decaimento linear.',
    equations: [
      'Q_dot(t) = alpha × t² (para Q_dot <= Q_pico)',
      't_g = sqrt(1055 / alpha) (tempo para atingir 1,055 MW)',
    ],
    assumptions: [
      'Crescimento sem atuação de supressão automática até atingir o pico adotado.',
      'Decaimento simplificado linear após a duração do platô.',
    ],
    limitations: [
      'Ignora fase incipiente (incubação) anterior à ignição sustentada.',
      'Não representa líquidos inflamáveis com ignição quase instantânea em poça extensa.',
    ],
    references: [
      'NFPA 92 — Standard for Smoke Control Systems.',
      'Karlsson, B.; Quintiere, J. Enclosure Fire Dynamics. CRC Press, 2000.',
    ],
  },
  {
    id: 'temp_time',
    num: 4,
    name: 'Curvas Temperatura-Tempo (Padrão e Paramétrica)',
    shortName: 'Curvas T × t',
    group: 'Dinâmica do Incêndio',
    disciplineCode: 'EPCID-07',
    disciplineId: 'disc-07',
    summary: 'Compara ISO 834-1, Hidrocarbonetos (EN 1991-1-2), Externa e curva paramétrica simplificada com resfriamento.',
    equations: [
      'ISO 834-1: T(t) = T_0 + 345 × log10(8t + 1) [t em min]',
      'Hidrocarbonetos: T(t) = T_0 + 1080 × (1 - 0,325 e^-0,167t - 0,675 e^-2,5t)',
      'Externa: T(t) = T_0 + 660 × (1 - 0,687 e^-0,32t - 0,313 e^-3,8t)',
    ],
    assumptions: [
      'Temperatura uniforme dos gases no compartimento (pós-flashover).',
      'Curva paramétrica didática com fator de abertura O e inércia térmica b.',
    ],
    limitations: [
      'Curvas nominais não possuem fase de resfriamento nem representam incêndios localizados.',
      'A curva paramétrica completa do EN 1991-1-2 Anexo A exige verificação dos limites de A_f, O e b.',
    ],
    references: [
      'ISO 834-1 — Fire-resistance tests — Elements of building construction.',
      'EN 1991-1-2 — Actions on structures exposed to fire.',
    ],
  },
  {
    id: 'heat_transfer',
    num: 5,
    name: 'Transferência de Calor (Condução, Convecção e Radiação)',
    shortName: 'Transf. Calor',
    group: 'Dinâmica do Incêndio',
    disciplineCode: 'EPCID-02',
    disciplineId: 'disc-02',
    summary: 'Calcula fluxos térmicos (kW/m²) e potências (kW) nos três mecanismos físicos fundamentais.',
    equations: [
      'Condução (Fourier): q"_cond = k × (T_1 - T_2) / L',
      'Convecção (Newton): q"_conv = h × (T_g - T_s)',
      'Radiação (Stefan-Boltzmann): q"_rad = epsilon × F × sigma × (T_g,K^4 - T_s,K^4)',
    ],
    assumptions: [
      'Regime estacionário unidimensional na condução.',
      'Superfícies cinzas difusas e meio não participante na radiação simplificada.',
    ],
    limitations: [
      'Propriedades k e h variam com a temperatura em incêndios reais (regime transiente exige Fourier PDE).',
      'Em temperaturas > 500 °C a radiação domina; verificar fator de forma F cuidadosamente.',
    ],
    references: [
      'Drysdale, D. An Introduction to Fire Dynamics, 3rd ed. Wiley, 2011.',
      'Incropera et al. Fundamentals of Heat and Mass Transfer.',
    ],
  },
  {
    id: 'smoke_plume',
    num: 6,
    name: 'Produção de Fumaça — Pluma de Heskestad',
    shortName: 'Pluma Fumaça',
    group: 'Dinâmica do Incêndio',
    disciplineCode: 'EPCID-05',
    disciplineId: 'disc-05',
    summary: 'Calcula altura média de chama (L), origem virtual (z₀), vazão mássica (ṁ_p) e vazão volumétrica de fumaça.',
    equations: [
      'L = 0,235 × Q^(2/5) - 1,02 × D (m)',
      'z_0 = 0,083 × Q^(2/5) - 1,02 × D (m)',
      'm_dot_p = 0,071 × Q_c^(1/3) × (z - z_0)^(5/3) + 0,0018 × Q_c  (z > L)',
      'm_dot_p = 0,0056 × Q_c × (z / L)  (z <= L)',
    ],
    assumptions: [
      'Pluma axissimétrica livre, longe de paredes e sem perturbação de correntes de ar.',
      'Fração convectiva Q_c = (1 - chi_r) × Q, tipicamente 0,70 × Q.',
    ],
    limitations: [
      'Não aplicável diretamente a plumas de derramamento de sacada (balcony spill) ou de janela.',
      'Para átrios complexos ou jatos de insuflamento, validar em CFD (FDS).',
    ],
    references: [
      'Heskestad, G. Fire Plumes, Flame Height, and Air Entrainment (SFPE Handbook).',
      'NFPA 92 — Standard for Smoke Control Systems.',
    ],
  },
  {
    id: 'risk_analysis',
    num: 7,
    name: 'Análise Simplificada de Riscos de Incêndio',
    shortName: 'Análise de Risco',
    group: 'Risco & Confiabilidade',
    disciplineCode: 'EPCID-04',
    disciplineId: 'disc-04',
    summary: 'Combina frequência anual esperada (f_i) e consequência estimada (C_i) para quantificar o risco agregado.',
    equations: ['R_i = f_i × C_i', 'R_total = Sum(f_i × C_i)'],
    assumptions: [
      'Cenários mutuamente exclusivos e frequências anuais independentes.',
      'Métrica de consequência expressa em escala consistente (ex.: fatalidades esperadas ou índice monetário).',
    ],
    limitations: [
      'Resultados altamente sensíveis à incerteza estatística das frequências f_i.',
      'Não substitui PRA completo (árvores de eventos, Monte Carlo, ISO 16732-1).',
    ],
    references: [
      'ISO 16732-1 — Fire safety engineering — Fire risk assessment.',
      'SFPE Engineering Guide to Fire Risk Assessment.',
    ],
  },
  {
    id: 'risk_matrix',
    num: 8,
    name: 'Matriz de Riscos 5×5 Interativa',
    shortName: 'Matriz 5×5',
    group: 'Risco & Confiabilidade',
    disciplineCode: 'EPCID-04',
    disciplineId: 'disc-04',
    summary: 'Classificação semiquantitativa interativa de cenários de incêndio em faixas Tolerável, ALARP e Intolerável.',
    equations: ['Índice de Risco (IR) = Probabilidade (1..5) × Severidade (1..5)'],
    assumptions: [
      'Escalas ordinais calibradas para triagem inicial (screening) de cenários de projeto.',
    ],
    limitations: [
      'Matrizes 5×5 não devem ser usadas isoladamente para comprovação de equivalência sem análise quantitativa.',
      'Risco de compressão de faixa em eventos de baixa frequência e altíssima consequência.',
    ],
    references: [
      'ISO 31000 — Gestão de Riscos.',
      'ISO 16732-1 — Fire risk assessment.',
    ],
  },
  {
    id: 'fault_tree',
    num: 9,
    name: 'Árvore de Falhas Didática (Portas AND / OR)',
    shortName: 'Árvore de Falhas',
    group: 'Risco & Confiabilidade',
    disciplineCode: 'EPCID-04',
    disciplineId: 'disc-04',
    summary: 'Avalia a probabilidade de falha sob demanda (PFD) de um sistema de supressão automática por sprinklers.',
    equations: [
      'Porta AND (redundância): P(A ∩ B) = P(A) × P(B)',
      'Porta OR (série): P(A ∪ B) = 1 - (1 - P(A)) × (1 - P(B))',
    ],
    assumptions: [
      'Eventos básicos estatisticamente independentes (sem fator beta de causa comum).',
      'Estado binário (funciona / falha sob demanda).',
    ],
    limitations: [
      'Ignora falhas de causa comum (CCF), como queda simultânea de energia ou erro sistemático de manutenção.',
      'Confiabilidade real exige registros históricos auditados (ex.: NFPA 25).',
    ],
    references: [
      'SFPE Handbook — Reliability of Fire Protection Systems.',
      'ISO 16732-1 / IEC 61025 — Fault Tree Analysis (FTA).',
    ],
  },
  {
    id: 'fire_resistance',
    num: 10,
    name: 'Avaliação de Resistência ao Fogo (R, E, I)',
    shortName: 'Critérios R/E/I',
    group: 'Estruturas em Incêndio',
    disciplineCode: 'EPCID-07',
    disciplineId: 'disc-07',
    summary: 'Verifica critérios normativos de capacidade portante (R), estanqueidade (E) e isolamento térmico (I).',
    equations: [
      'Isolamento médio (I): T_face_media <= T_0 + 140 °C',
      'Isolamento pontual (I): T_face_max <= T_0 + 180 °C',
    ],
    assumptions: [
      'Leituras de termopares da face não exposta conforme procedimento ISO 834-1 / ABNT NBR 10636.',
    ],
    limitations: [
      'Verificação didática dos limiares; a classificação oficial exige ensaio em laboratório acreditado ou método normativo.',
    ],
    references: [
      'ISO 834-1 — Fire-resistance tests.',
      'ABNT NBR 14432 / ABNT NBR 10636.',
    ],
  },
  {
    id: 'thermal_props',
    num: 11,
    name: 'Propriedades Térmicas & Degradação Mecânica',
    shortName: 'Aço/Concreto/Mad.',
    group: 'Estruturas em Incêndio',
    disciplineCode: 'EPCID-07',
    disciplineId: 'disc-07',
    summary: 'Curvas de redução de resistência do aço (EN 1993-1-2), concreto (EN 1992-1-2), temperatura crítica e carbonização da madeira.',
    equations: [
      'theta_a,cr = 39,19 × ln[1 / (0,9674 × mu_0^3,833) - 1] + 482 (°C)',
      'd_char,n = beta_n × t (mm, madeira)',
    ],
    assumptions: [
      'Fatores de redução interpolados diretamente das tabelas do Eurocode (aço carbono e concreto silicoso).',
      'Grau de utilização mu_0 = E_fi,d / R_fi,d,0 entre 0,05 e 0,90.',
    ],
    limitations: [
      'Equação da temperatura crítica não se aplica diretamente a elementos sujeitos à instabilidade por flambagem severa sem correção.',
      'Não considera lascamento explosivo (spalling) do concreto de alta resistência.',
    ],
    references: [
      'EN 1993-1-2 (Eurocode 3) / ABNT NBR 14323.',
      'EN 1992-1-2 (Eurocode 2) / ABNT NBR 15200.',
      'EN 1995-1-2 (Eurocode 5 — Estruturas de madeira).',
    ],
  },
  {
    id: 'people_flow',
    num: 12,
    name: 'Fluxo de Pessoas SFPE (Velocidade e Capacidade)',
    shortName: 'Fluxo SFPE',
    group: 'Evacuação & Pessoas',
    disciplineCode: 'EPCID-08',
    disciplineId: 'disc-08',
    summary: 'Modelo hidráulico SFPE relacionando densidade (D), velocidade (v), fluxo específico (F_s) e largura efetiva (W_e).',
    equations: [
      'v = k - 0,266 × k × D (m/s, para 0,54 <= D <= 3,8 p/m²)',
      'F_s = v × D (p/(s·m))',
      'W_e = W - 2 × b_L (m)  |  F_c = F_s × W_e (p/s)',
    ],
    assumptions: [
      'População homogênea sem mobilidade severamente reduzida; visibilidade adequada (sem fumaça densa).',
      'Camada limite padrão b_L conforme geometria (porta 0,15 m; corredor 0,20 m; escada 0,15 m).',
    ],
    limitations: [
      'Densidades > 3,8 p/m² provocam congestionamento severo / risco de esmagamento fora da correlação linear.',
      'Não substitui modelos baseados em agentes em rotas com cruzamentos complexos.',
    ],
    references: [
      'SFPE Handbook of Fire Protection Engineering — Hydraulic Calculation of Egress (Gwynne & Rosenbaum).',
    ],
  },
  {
    id: 'rset',
    num: 13,
    name: 'Estimativa de RSET (Tempo Requerido de Escape)',
    shortName: 'Cálculo RSET',
    group: 'Evacuação & Pessoas',
    disciplineCode: 'EPCID-08',
    disciplineId: 'disc-08',
    summary: 'Compõe os quatro componentes sequenciais do tempo requerido para evacuação segura (PD 7974-6 / ISO/TR 16738).',
    equations: ['RSET = t_det + t_alarm + t_pre + t_trav (s)'],
    assumptions: [
      'Tempos de detecção, alarme, pré-movimento (t_pre) e deslocamento/fila (t_trav) adotados para o percentil de projeto (ex.: 99º).',
    ],
    limitations: [
      'O tempo de pré-movimento (t_pre) possui elevada dispersão comportamental conforme ocupação (acordada vs dormindo).',
    ],
    references: [
      'ISO/TR 16738 — Evaluation of behaviour and movement of people.',
      'BS PD 7974-6 — Human factors: Life safety strategies.',
    ],
  },
  {
    id: 'aset_rset',
    num: 14,
    name: 'Comparação ASET / RSET e Margem de Segurança',
    shortName: 'ASET × RSET',
    group: 'Evacuação & Pessoas',
    disciplineCode: 'EPCID-08',
    disciplineId: 'disc-08',
    summary: 'Confronta o tempo disponível para perda de tenabilidade (ASET) com o tempo requerido de escape (RSET).',
    equations: [
      'Margem = ASET - RSET (s)',
      'Fator de Segurança (FS) = ASET / RSET',
      'Critério típico PBD: ASET > FS_req × RSET',
    ],
    assumptions: [
      'ASET definido pelo primeiro critério de tenabilidade violado (visibilidade, temperatura, radiação ou FED tóxico).',
    ],
    limitations: [
      'Fator de segurança alvo deve ser acordado no Fire Engineering Brief (FEB) com a Autoridade Competente (AHJ).',
    ],
    references: [
      'ISO 23932-1 — General principles of fire safety engineering.',
      'SFPE Engineering Guide to Performance-Based Fire Protection.',
    ],
  },
  {
    id: 'evac_sim',
    num: 15,
    name: 'Simulação Simplificada de Evacuação 2D (Agentes)',
    shortName: 'Evacuação 2D',
    group: 'Evacuação & Pessoas',
    disciplineCode: 'EPCID-08',
    disciplineId: 'disc-08',
    summary: 'Animação em tempo real (HTML5 Canvas) com agentes atravessando compartimento com obstáculo, 1 ou 2 saídas e bloqueio.',
    equations: [
      'Força motriz + repulsão entre pares (aproximação didática de forças sociais)',
      'Referência SFPE: t_est = t_pre + d/v + N / (1,3 × W_e × n_saidas)',
    ],
    assumptions: [
      'Compartimento plano 24 m × 14 m; agentes com velocidade individual entre 0,95 e 1,40 m/s.',
    ],
    limitations: [
      'Simulador didático 2D para visualização de gargalos; não substitui Pathfinder, JuPedSim ou FDS+Evac.',
    ],
    references: [
      'Helbing, D. et al. Simulating dynamical features of escape panic (Nature, 2000).',
      'ISO/TR 16738 — Pedestrian movement modelling.',
    ],
  },
  {
    id: 'scenario_viewer',
    num: 16,
    name: 'Visualizador de Resultados de Cenários FDS / CSV',
    shortName: 'Viewer FDS/CSV',
    group: 'Cenários & Decisão',
    disciplineCode: 'EPCID-06',
    disciplineId: 'disc-06',
    summary: 'Lê e plota séries temporais de HRR, temperatura da camada quente, altura da interface e visibilidade com detecção de ASET.',
    equations: ['Critério didático de tenabilidade: Visibilidade >= 10 m | Temp <= 60 °C | Interface >= 2,0 m'],
    assumptions: [
      'Dataset padrão didático: compartimento 6×5×4 m, incêndio t² médio até 1,5 MW (mesma série da Biblioteca).',
      'Aceita importação de arquivos .CSV locais com colunas numéricas (separador vírgula ou ponto e vírgula).',
    ],
    limitations: [
      'Valores do dataset padrão são ilustrativos didáticos para interpretação de pós-processamento.',
    ],
    references: [
      'McGrattan et al. Fire Dynamics Simulator User’s Guide (NIST SP 1019).',
      'SFPE Handbook — Tenability Criteria (Purser).',
    ],
  },
  {
    id: 'protection_compare',
    num: 17,
    name: 'Análise Comparativa de Alternativas de Proteção',
    shortName: 'Comp. Proteção',
    group: 'Cenários & Decisão',
    disciplineCode: 'EPCID-03',
    disciplineId: 'disc-03',
    summary: 'Avaliação multicritério ponderada comparando solução prescritiva, sprinklers, controle de fumaça, watermist e combinado.',
    equations: ['Score_j = Sum(w_i × nota_i,j) / Sum(w_i)  (escala 0 a 10)'],
    assumptions: [
      'Pesos atribuídos em consenso com stakeholders no processo do Fire Engineering Brief (FEB).',
    ],
    limitations: [
      'Ferramenta de apoio à decisão conceitual; a aprovação técnica requer comprovação física e normativa detalhada.',
    ],
    references: [
      'SFPE Engineering Guide to Performance-Based Fire Protection.',
      'BS 7974 — Application of fire safety engineering principles.',
    ],
  },
  {
    id: 'sensitivity',
    num: 18,
    name: 'Análise de Sensibilidade Paramétrica (Tornado)',
    shortName: 'Sensibilidade',
    group: 'Cenários & Decisão',
    disciplineCode: 'EPCID-09',
    disciplineId: 'disc-09',
    summary: 'Varia individualmente parâmetros críticos (±%) e mede o impacto sobre a margem ASET − RSET.',
    equations: [
      'Margem = ASET(alpha, H) - [t_det + t_pre + t_desl + N / (1,3 × W_e)]',
      'Delta_Margem = Margem(+p%) - Margem(-p%)',
    ],
    assumptions: [
      'Análise OAT (One-At-a-Time): um parâmetro varia por vez mantendo os demais no valor nominal.',
    ],
    limitations: [
      'Não captura interações simultâneas não lineares entre variáveis (para isso usar Monte Carlo / Latin Hypercube).',
    ],
    references: [
      'ISO 16732-1 / ISO 23932-1 — Treatment of uncertainty and sensitivity.',
      'SFPE Guide — Quantifying uncertainty in fire modelling.',
    ],
  },
];

const GROUPS = [
  'Dinâmica do Incêndio',
  'Risco & Confiabilidade',
  'Estruturas em Incêndio',
  'Evacuação & Pessoas',
  'Cenários & Decisão',
];

const DEFAULT_CSV_SERIES = [
  { t: 0, hrr: 0, temp: 22, layer: 4.0, vis: 30 },
  { t: 30, hrr: 11, temp: 24, layer: 3.9, vis: 29.5 },
  { t: 60, hrr: 43, temp: 30, layer: 3.6, vis: 26 },
  { t: 90, hrr: 97, temp: 41, layer: 3.2, vis: 21 },
  { t: 120, hrr: 173, temp: 58, layer: 2.8, vis: 16.5 },
  { t: 150, hrr: 270, temp: 79, layer: 2.45, vis: 12.2 },
  { t: 180, hrr: 389, temp: 106, layer: 2.1, vis: 9.1 },
  { t: 210, hrr: 529, temp: 138, layer: 1.85, vis: 6.8 },
  { t: 240, hrr: 691, temp: 175, layer: 1.65, vis: 5.0 },
  { t: 300, hrr: 1080, temp: 256, layer: 1.38, vis: 3.2 },
  { t: 360, hrr: 1500, temp: 342, layer: 1.2, vis: 2.1 },
  { t: 420, hrr: 1500, temp: 368, layer: 1.15, vis: 1.9 },
  { t: 480, hrr: 1500, temp: 379, layer: 1.12, vis: 1.8 },
  { t: 540, hrr: 1100, temp: 325, layer: 1.28, vis: 2.4 },
  { t: 600, hrr: 620, temp: 244, layer: 1.55, vis: 4.1 },
];

// EN 1993-1-2 Steel reduction factor tables
const STEEL_TEMPS = [20, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1100, 1200];
const STEEL_KY = [1.0, 1.0, 1.0, 1.0, 1.0, 0.78, 0.47, 0.23, 0.11, 0.06, 0.04, 0.02, 0.0];
const STEEL_KE = [1.0, 1.0, 0.9, 0.8, 0.7, 0.6, 0.31, 0.13, 0.09, 0.0675, 0.045, 0.0225, 0.0];
// EN 1992-1-2 Siliceous concrete reduction factor
const CONC_KC = [1.0, 1.0, 0.95, 0.85, 0.75, 0.6, 0.45, 0.3, 0.15, 0.08, 0.04, 0.01, 0.0];

function interpTable(xs: number[], ys: number[], x: number): number {
  if (x <= xs[0]) return ys[0];
  if (x >= xs[xs.length - 1]) return ys[ys.length - 1];
  for (let i = 0; i < xs.length - 1; i++) {
    if (x >= xs[i] && x <= xs[i + 1]) {
      const f = (x - xs[i]) / (xs[i + 1] - xs[i]);
      return ys[i] + f * (ys[i + 1] - ys[i]);
    }
  }
  return 0;
}

export const EngineeringLab: React.FC<EngineeringLabProps> = ({
  currentUser,
  disciplines,
  simulations,
  settings,
  initialToolId,
  onDataChanged,
}) => {
  const [activeToolId, setActiveToolId] = useState<string>(
    initialToolId && TOOLS.some((t) => t.id === initialToolId) ? initialToolId : 'hrr'
  );
  const [showSavedPanel, setShowSavedPanel] = useState(false);
  const [scenarioTitle, setScenarioTitle] = useState('Cenário de Estudo 01');
  const [scenarioNotes, setScenarioNotes] = useState('');
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Sync if caller routes with a specific tool
  React.useEffect(() => {
    if (initialToolId && TOOLS.some((t) => t.id === initialToolId)) {
      setActiveToolId(initialToolId);
    }
  }, [initialToolId]);

  const activeTool = useMemo(
    () => TOOLS.find((t) => t.id === activeToolId) ?? TOOLS[0],
    [activeToolId]
  );

  // 1. HRR state
  const [hrrMassFlux, setHrrMassFlux] = useState(0.055); // kg/(m2·s) n-heptane
  const [hrrArea, setHrrArea] = useState(2.0); // m2
  const [hrrChi, setHrrChi] = useState(0.92);
  const [hrrHc, setHrrHc] = useState(44600); // kJ/kg
  const hrrKw = hrrMassFlux * hrrArea * hrrChi * hrrHc;

  // 2. Fire load state
  const [flArea, setFlArea] = useState(120); // m2
  const [flRows, setFlRows] = useState([
    { id: '1', name: 'Madeira / mobiliário', mass: 1800, pci: 17.5 },
    { id: '2', name: 'Papel / arquivos', mass: 650, pci: 17.0 },
    { id: '3', name: 'Plásticos (PE/PP)', mass: 220, pci: 43.0 },
    { id: '4', name: 'Espuma poliuretano', mass: 140, pci: 26.0 },
  ]);
  const flTotalMj = flRows.reduce((s, r) => s + r.mass * r.pci, 0);
  const flSpecific = flTotalMj / Math.max(1, flArea);

  // 3. t-squared state
  const [t2Class, setT2Class] = useState<'slow' | 'medium' | 'fast' | 'ultrafast'>('fast');
  const [t2PeakKw, setT2PeakKw] = useState(2500);
  const [t2PlateauMin, setT2PlateauMin] = useState(5);
  const [t2DecayMin, setT2DecayMin] = useState(4);
  const t2Alphas: Record<string, { label: string; alpha: number }> = {
    slow: { label: 'Lento', alpha: 0.00293 },
    medium: { label: 'Médio', alpha: 0.01172 },
    fast: { label: 'Rápido', alpha: 0.04689 },
    ultrafast: { label: 'Ultrarrápido', alpha: 0.18756 },
  };
  const selectedAlpha = t2Alphas[t2Class].alpha;
  const t2PeakSec = Math.sqrt(Math.max(1, t2PeakKw) / selectedAlpha);
  const t2Series = useMemo(() => {
    const endSec = Math.min(2400, Math.max(600, Math.ceil(t2PeakSec + (t2PlateauMin + t2DecayMin) * 60 + 60)));
    const pts: { t: number; selecionado: number; lento: number; medio: number; rapido: number; ultra: number }[] = [];
    const step = Math.max(10, Math.round(endSec / 40));
    for (let t = 0; t <= endSec; t += step) {
      let qSel = 0;
      const platEnd = t2PeakSec + t2PlateauMin * 60;
      const decEnd = platEnd + t2DecayMin * 60;
      if (t <= t2PeakSec) qSel = selectedAlpha * t * t;
      else if (t <= platEnd) qSel = t2PeakKw;
      else if (t <= decEnd && t2DecayMin > 0) qSel = t2PeakKw * (1 - (t - platEnd) / (t2DecayMin * 60));
      else qSel = 0;
      pts.push({
        t,
        selecionado: Math.round(qSel),
        lento: Math.round(Math.min(t2PeakKw, 0.00293 * t * t)),
        medio: Math.round(Math.min(t2PeakKw, 0.01172 * t * t)),
        rapido: Math.round(Math.min(t2PeakKw, 0.04689 * t * t)),
        ultra: Math.round(Math.min(t2PeakKw, 0.18756 * t * t)),
      });
    }
    return pts;
  }, [selectedAlpha, t2PeakKw, t2PeakSec, t2PlateauMin, t2DecayMin]);

  // 4. Temp-time curves state
  const [ttDurationMin, setTtDurationMin] = useState(120);
  const [ttT0, setTtT0] = useState(20);
  const [ttQtd, setTtQtd] = useState(180); // MJ/m2 total enclosure surface
  const [ttOpeningO, setTtOpeningO] = useState(0.04); // m^(1/2)
  const [ttInertiaB, setTtInertiaB] = useState(1400); // J/(m2·s^0.5·K)
  const ttGamma = Math.pow((ttOpeningO / Math.max(100, ttInertiaB)) / (0.04 / 1160), 2);
  const ttTmaxHr = Math.max(0.2 * 0.001 * ttQtd / Math.max(0.01, ttOpeningO), 0.33); // h simplified
  const ttSeries = useMemo(() => {
    const pts: { min: number; iso834: number; hidrocarb: number; externa: number; parametrica: number }[] = [];
    const step = Math.max(2, Math.round(ttDurationMin / 40));
    const tMaxStar = ttTmaxHr * ttGamma;
    const peakParam =
      ttT0 +
      1325 *
        (1 -
          0.324 * Math.exp(-0.2 * tMaxStar) -
          0.204 * Math.exp(-1.7 * tMaxStar) -
          0.472 * Math.exp(-19 * tMaxStar));
    for (let m = 0; m <= ttDurationMin; m += step) {
      const iso834 = ttT0 + 345 * Math.log10(8 * m + 1);
      const hidrocarb = ttT0 + 1080 * (1 - 0.325 * Math.exp(-0.167 * m) - 0.675 * Math.exp(-2.5 * m));
      const externa = ttT0 + 660 * (1 - 0.687 * Math.exp(-0.32 * m) - 0.313 * Math.exp(-3.8 * m));
      const hr = m / 60;
      let param = ttT0;
      if (hr <= ttTmaxHr) {
        const ts = hr * ttGamma;
        param =
          ttT0 +
          1325 * (1 - 0.324 * Math.exp(-0.2 * ts) - 0.204 * Math.exp(-1.7 * ts) - 0.472 * Math.exp(-19 * ts));
      } else {
        const rate = ttTmaxHr <= 0.5 ? 625 : ttTmaxHr < 2 ? 250 * (3 - ttTmaxHr) : 250;
        param = Math.max(ttT0, peakParam - rate * (hr - ttTmaxHr) * Math.min(1.5, Math.max(0.4, ttGamma)));
      }
      pts.push({
        min: m,
        iso834: Math.round(iso834),
        hidrocarb: Math.round(hidrocarb),
        externa: Math.round(externa),
        parametrica: Math.round(param),
      });
    }
    return pts;
  }, [ttDurationMin, ttT0, ttGamma, ttTmaxHr]);

  // 5. Heat transfer state
  const [htK, setHtK] = useState(1.2); // W/(m·K)
  const [htL, setHtL] = useState(0.15); // m
  const [htH, setHtH] = useState(25); // W/(m2·K)
  const [htEps, setHtEps] = useState(0.8);
  const [htF, setHtF] = useState(1.0);
  const [htTgC, setHtTgC] = useState(650);
  const [htTsC, setHtTsC] = useState(120);
  const [htArea, setHtArea] = useState(4.0);
  const qCondKwM2 = (htK * (htTgC - htTsC)) / Math.max(0.001, htL) / 1000;
  const qConvKwM2 = (htH * (htTgC - htTsC)) / 1000;
  const qRadKwM2 =
    (htEps * htF * 5.670374419e-8 * (Math.pow(htTgC + 273.15, 4) - Math.pow(htTsC + 273.15, 4))) / 1000;

  // 6. Heskestad smoke plume state
  const [spQkw, setSpQkw] = useState(2000);
  const [spDiam, setSpDiam] = useState(1.8);
  const [spRadFrac, setSpRadFrac] = useState(0.3);
  const [spZ, setSpZ] = useState(6.0);
  const [spTempC, setSpTempC] = useState(120);
  const spQc = spQkw * (1 - spRadFrac);
  const spL = Math.max(0.1, 0.235 * Math.pow(Math.max(1, spQkw), 0.4) - 1.02 * spDiam);
  const spZ0 = 0.083 * Math.pow(Math.max(1, spQkw), 0.4) - 1.02 * spDiam;
  const calcPlumeMass = (z: number) => {
    if (z <= spL) return 0.0056 * spQc * (z / spL);
    const dz = Math.max(0.05, z - spZ0);
    return 0.071 * Math.pow(spQc, 1 / 3) * Math.pow(dz, 5 / 3) + 0.0018 * spQc;
  };
  const spMp = calcPlumeMass(spZ);
  const spRho = 353 / (spTempC + 273.15);
  const spVolM3s = spMp / spRho;
  const spSeries = useMemo(() => {
    const maxZ = Math.max(12, Math.ceil(spZ + 4));
    const arr: { z: number; mp: number; vol: number }[] = [];
    for (let z = 1; z <= maxZ; z += 0.5) {
      const mp = calcPlumeMass(z);
      arr.push({ z: Number(z.toFixed(1)), mp: Number(mp.toFixed(2)), vol: Number((mp / spRho).toFixed(2)) });
    }
    return arr;
  }, [spQkw, spDiam, spRadFrac, spZ, spRho]);

  // 7. Simplified Risk analysis
  const [riskThreshold, setRiskThreshold] = useState(0.001);
  const [riskScenarios, setRiskScenarios] = useState([
    { id: 'r1', name: 'Incêndio incipiente com sprinkler atuando', freq: 0.015, cons: 0.005 },
    { id: 'r2', name: 'Incêndio rápido com falha de detecção', freq: 0.0008, cons: 0.45 },
    { id: 'r3', name: 'Ignição em subestação elétrica', freq: 0.002, cons: 0.12 },
    { id: 'r4', name: 'Incêndio severo com saída bloqueada', freq: 0.00012, cons: 2.2 },
  ]);
  const riskTotal = riskScenarios.reduce((s, r) => s + r.freq * r.cons, 0);

  // 8. Risk Matrix 5x5
  const [rmProb, setRmProb] = useState(3);
  const [rmSev, setRmSev] = useState(4);
  const rmScore = rmProb * rmSev;
  const classifyRm = (score: number) => {
    if (score <= 4) return { label: 'Tolerável', bg: 'bg-emerald-100 text-emerald-900 border-emerald-300' };
    if (score <= 9) return { label: 'Moderado (ALARP)', bg: 'bg-amber-100 text-amber-900 border-amber-300' };
    if (score <= 15) return { label: 'Alto (Mitigação obrigatória)', bg: 'bg-orange-100 text-orange-900 border-orange-300' };
    return { label: 'Intolerável', bg: 'bg-rose-100 text-rose-900 border-rose-300' };
  };

  // 9. Fault Tree (AND/OR)
  const [ftPumpA, setFtPumpA] = useState(0.02);
  const [ftPumpB, setFtPumpB] = useState(0.03);
  const [ftValveClosed, setFtValveClosed] = useState(0.012);
  const [ftWaterOut, setFtWaterOut] = useState(0.005);
  const [ftHeadBlocked, setFtHeadBlocked] = useState(0.008);
  const ftBothPumps = ftPumpA * ftPumpB; // AND
  const ftSupplyFail = 1 - (1 - ftBothPumps) * (1 - ftValveClosed) * (1 - ftWaterOut); // OR
  const ftTopEvent = 1 - (1 - ftSupplyFail) * (1 - ftHeadBlocked); // OR
  const ftReliability = 1 - ftTopEvent;

  // 10. Fire Resistance R, E, I
  const [reiTrrf, setReiTrrf] = useState(90);
  const [reiTestMin, setReiTestMin] = useState(96);
  const [reiT0, setReiT0] = useState(22);
  const [reiTavg, setReiTavg] = useState(148);
  const [reiTmax, setReiTmax] = useState(191);
  const [reiLoadOk, setReiLoadOk] = useState(true);
  const [reiFlamesOk, setReiFlamesOk] = useState(true);
  const reiLimitAvg = reiT0 + 140;
  const reiLimitMax = reiT0 + 180;
  const reiPassR = reiLoadOk && reiTestMin >= reiTrrf;
  const reiPassE = reiFlamesOk && reiTestMin >= reiTrrf;
  const reiPassI = reiTavg <= reiLimitAvg && reiTmax <= reiLimitMax && reiTestMin >= reiTrrf;

  // 11. Thermal properties & mechanical degradation
  const [tpTempC, setTpTempC] = useState(550);
  const [tpMu0, setTpMu0] = useState(0.55);
  const [tpWoodBeta, setTpWoodBeta] = useState(0.65); // mm/min
  const [tpWoodMin, setTpWoodMin] = useState(60);
  const tpKy = interpTable(STEEL_TEMPS, STEEL_KY, tpTempC);
  const tpKe = interpTable(STEEL_TEMPS, STEEL_KE, tpTempC);
  const tpKc = interpTable(STEEL_TEMPS, CONC_KC, tpTempC);
  const tpSafeMu = Math.min(0.92, Math.max(0.05, tpMu0));
  const tpTcrit = 39.19 * Math.log(1 / (0.9674 * Math.pow(tpSafeMu, 3.833)) - 1) + 482;
  const tpCharMm = tpWoodBeta * tpWoodMin;
  const tpSeries = useMemo(
    () =>
      STEEL_TEMPS.map((t, i) => ({
        temp: t,
        ky_aco: STEEL_KY[i],
        kE_aco: STEEL_KE[i],
        kc_concreto: CONC_KC[i],
      })),
    []
  );

  // 12. SFPE People Flow
  const [pfType, setPfType] = useState<'corridor' | 'door' | 'stair_std' | 'stair_narrow'>('door');
  const [pfDensity, setPfDensity] = useState(1.85); // p/m2
  const [pfWidth, setPfWidth] = useState(1.4); // m
  const pfParams: Record<string, { label: string; k: number; bl: number }> = {
    corridor: { label: 'Corredor / rampa horizontal', k: 1.4, bl: 0.2 },
    door: { label: 'Porta / passagem', k: 1.4, bl: 0.15 },
    stair_std: { label: 'Escada (espelho 17,8 / piso 27,9 cm)', k: 1.08, bl: 0.15 },
    stair_narrow: { label: 'Escada íngreme (espelho 19 / piso 25 cm)', k: 1.0, bl: 0.15 },
  };
  const pfCfg = pfParams[pfType];
  const calcSfpeSpeed = (d: number, k: number) => (d <= 0.54 ? 0.85 * k : Math.max(0, k - 0.266 * k * d));
  const pfVel = calcSfpeSpeed(pfDensity, pfCfg.k);
  const pfFs = pfVel * pfDensity;
  const pfWe = Math.max(0.2, pfWidth - 2 * pfCfg.bl);
  const pfFc = pfFs * pfWe;
  const pfSeries = useMemo(() => {
    const arr: { d: number; v: number; fs: number }[] = [];
    for (let d = 0.2; d <= 3.7; d += 0.15) {
      const v = calcSfpeSpeed(d, pfCfg.k);
      arr.push({ d: Number(d.toFixed(2)), v: Number(v.toFixed(2)), fs: Number((v * d).toFixed(2)) });
    }
    return arr;
  }, [pfCfg.k]);

  // 13. RSET state
  const [rsetDet, setRsetDet] = useState(35);
  const [rsetAlarm, setRsetAlarm] = useState(15);
  const [rsetPre, setRsetPre] = useState(90);
  const [rsetTrav, setRsetTrav] = useState(110);
  const rsetTotal = rsetDet + rsetAlarm + rsetPre + rsetTrav;

  // 14. ASET / RSET state
  const [arAset, setArAset] = useState(380);
  const [arRset, setArRset] = useState(250);
  const [arFsReq, setArFsReq] = useState(1.5);
  const arMargin = arAset - arRset;
  const arFs = arAset / Math.max(1, arRset);
  const arStatus =
    arFs >= arFsReq
      ? { label: 'ATENDIDO COM MARGEM REQUERIDA', cls: 'text-emerald-700 bg-emerald-50 border-emerald-200' }
      : arAset > arRset
      ? { label: 'MARGEM POSITIVA, ABAIXO DO FS ALVO', cls: 'text-amber-800 bg-amber-50 border-amber-200' }
      : { label: 'NÃO ATENDIDO (RSET >= ASET)', cls: 'text-rose-700 bg-rose-50 border-rose-200' };

  // 15. 2D Evacuation sim controls
  const [evOcc, setEvOcc] = useState(72);
  const [evExitCount, setEvExitCount] = useState<1 | 2>(2);
  const [evExitW, setEvExitW] = useState(1.2);
  const [evBlocked, setEvBlocked] = useState(false);
  const [evPreMean, setEvPreMean] = useState(8);
  const [evSnap, setEvSnap] = useState<EvacSnapshot | null>(null);

  // 16. FDS / CSV Viewer
  const [csvName, setCsvName] = useState('compartimento_6x5x4_1500kW.csv (didático)');
  const [csvData, setCsvData] = useState(DEFAULT_CSV_SERIES);
  const [csvError, setCsvError] = useState<string | null>(null);
  const csvInputRef = useRef<HTMLInputElement | null>(null);

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const txt = await file.text();
      const lines = txt.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      if (lines.length < 3) {
        setCsvError('Arquivo CSV deve conter cabeçalho e pelo menos 2 linhas numéricas.');
        return;
      }
      const sep = lines[0].includes(';') ? ';' : ',';
      const parsed: typeof DEFAULT_CSV_SERIES = [];
      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split(sep).map((c) => Number(c.replace(',', '.').trim()));
        if (cols.length >= 2 && Number.isFinite(cols[0])) {
          parsed.push({
            t: cols[0],
            hrr: Number.isFinite(cols[1]) ? cols[1] : 0,
            temp: Number.isFinite(cols[2]) ? cols[2] : 22,
            layer: Number.isFinite(cols[3]) ? cols[3] : 3.5,
            vis: Number.isFinite(cols[4]) ? cols[4] : 25,
          });
        }
      }
      if (parsed.length < 2) {
        setCsvError('Não foi possível extrair linhas numéricas válidas. Esperado: t, HRR, Temp, Camada, Visib.');
        return;
      }
      setCsvData(parsed);
      setCsvName(file.name);
      setCsvError(null);
    } catch {
      setCsvError('Erro ao ler o arquivo CSV local.');
    }
  };

  const csvAsetVis = csvData.find((d) => d.vis < 10)?.t ?? null;
  const csvAsetTemp = csvData.find((d) => d.temp > 60)?.t ?? null;
  const csvAsetLayer = csvData.find((d) => d.layer < 2.0)?.t ?? null;
  const csvAsetCritical = [csvAsetVis, csvAsetTemp, csvAsetLayer]
    .filter((v): v is number => v !== null)
    .reduce<number | null>((min, v) => (min === null || v < min ? v : min), null);

  // 17. Comparative protection alternatives
  const [pcWeights, setPcWeights] = useState({ vida: 35, conf: 25, custo: 15, arq: 15, manut: 10 });
  const [pcOptions, setPcOptions] = useState([
    { name: 'Prescritivo Base', vida: 7.0, conf: 7.5, custo: 8.0, arq: 5.5, manut: 8.0 },
    { name: 'Sprinklers ESFR/QR', vida: 9.2, conf: 9.3, custo: 6.5, arq: 8.5, manut: 7.2 },
    { name: 'Controle de Fumaça', vida: 8.6, conf: 7.8, custo: 5.8, arq: 8.8, manut: 6.4 },
    { name: 'Watermist Alta Pressão', vida: 8.8, conf: 8.4, custo: 4.9, arq: 9.0, manut: 6.0 },
    { name: 'Combinado (SPK + Fumaça)', vida: 9.8, conf: 9.6, custo: 4.5, arq: 9.2, manut: 5.8 },
  ]);
  const pcWeightSum = Math.max(1, pcWeights.vida + pcWeights.conf + pcWeights.custo + pcWeights.arq + pcWeights.manut);
  const pcRanked = useMemo(
    () =>
      pcOptions.map((o) => ({
        ...o,
        score: Number(
          (
            (o.vida * pcWeights.vida +
              o.conf * pcWeights.conf +
              o.custo * pcWeights.custo +
              o.arq * pcWeights.arq +
              o.manut * pcWeights.manut) /
            pcWeightSum
          ).toFixed(2)
        ),
      })),
    [pcOptions, pcWeights, pcWeightSum]
  );

  // 18. Sensitivity analysis (Tornado)
  const [sensAsetBase, setSensAsetBase] = useState(340);
  const [sensTpreBase, setSensTpreBase] = useState(85);
  const [sensPopBase, setSensPopBase] = useState(180);
  const [sensDoorWeBase, setSensDoorWeBase] = useState(1.8);
  const [sensVarPct, setSensVarPct] = useState(25);

  const sensMarginFn = (aset: number, tpre: number, pop: number, we: number) => {
    const rset = 30 + tpre + 25 + pop / (1.3 * Math.max(0.4, we));
    return aset - rset;
  };
  const sensBaseMargin = sensMarginFn(sensAsetBase, sensTpreBase, sensPopBase, sensDoorWeBase);
  const sensTornado = useMemo(() => {
    const f = sensVarPct / 100;
    const rows = [
      {
        param: 'ASET estimado (crescimento α)',
        low: Number((sensMarginFn(sensAsetBase * (1 - f), sensTpreBase, sensPopBase, sensDoorWeBase) - sensBaseMargin).toFixed(1)),
        high: Number((sensMarginFn(sensAsetBase * (1 + f), sensTpreBase, sensPopBase, sensDoorWeBase) - sensBaseMargin).toFixed(1)),
      },
      {
        param: 'Tempo de pré-movimento (t_pre)',
        low: Number((sensMarginFn(sensAsetBase, sensTpreBase * (1 + f), sensPopBase, sensDoorWeBase) - sensBaseMargin).toFixed(1)),
        high: Number((sensMarginFn(sensAsetBase, sensTpreBase * (1 - f), sensPopBase, sensDoorWeBase) - sensBaseMargin).toFixed(1)),
      },
      {
        param: 'Largura efetiva das saídas (W_e)',
        low: Number((sensMarginFn(sensAsetBase, sensTpreBase, sensPopBase, sensDoorWeBase * (1 - f)) - sensBaseMargin).toFixed(1)),
        high: Number((sensMarginFn(sensAsetBase, sensTpreBase, sensPopBase, sensDoorWeBase * (1 + f)) - sensBaseMargin).toFixed(1)),
      },
      {
        param: 'População ocupante (N)',
        low: Number((sensMarginFn(sensAsetBase, sensTpreBase, sensPopBase * (1 + f), sensDoorWeBase) - sensBaseMargin).toFixed(1)),
        high: Number((sensMarginFn(sensAsetBase, sensTpreBase, sensPopBase * (1 - f), sensDoorWeBase) - sensBaseMargin).toFixed(1)),
      },
    ];
    return rows.sort((a, b) => Math.abs(b.high - b.low) - Math.abs(a.high - a.low));
  }, [sensAsetBase, sensTpreBase, sensPopBase, sensDoorWeBase, sensVarPct, sensBaseMargin]);

  // Serialize current tool inputs & outputs for Save & PDF export
  const getCurrentSnapshot = (): {
    inputs: { label: string; value: string }[];
    outputs: { label: string; value: string; note?: string }[];
    rawInputs: Record<string, string | number | boolean>;
    rawOutputs: Record<string, string | number>;
  } => {
    switch (activeTool.id) {
      case 'hrr':
        return {
          inputs: [
            { label: 'Taxa de queima mássica (m")', value: `${hrrMassFlux} kg/(m²·s)` },
            { label: 'Área do combustível (A_f)', value: `${hrrArea} m²` },
            { label: 'Eficiência de combustão (chi)', value: `${hrrChi}` },
            { label: 'Calor de combustão (ΔHc)', value: `${hrrHc} kJ/kg` },
          ],
          outputs: [
            { label: 'HRR total (Q̇)', value: `${hrrKw.toFixed(1)} kW (${(hrrKw / 1000).toFixed(2)} MW)` },
            { label: 'HRR por área (HRRPUA)', value: `${(hrrKw / Math.max(0.01, hrrArea)).toFixed(0)} kW/m²` },
          ],
          rawInputs: { hrrMassFlux, hrrArea, hrrChi, hrrHc },
          rawOutputs: { hrrKw: Number(hrrKw.toFixed(1)), hrrMw: Number((hrrKw / 1000).toFixed(3)) },
        };
      case 'fire_load':
        return {
          inputs: [
            { label: 'Área de piso (A_f)', value: `${flArea} m²` },
            ...flRows.map((r) => ({ label: r.name, value: `${r.mass} kg × ${r.pci} MJ/kg` })),
          ],
          outputs: [
            { label: 'Energia total (E)', value: `${flTotalMj.toFixed(0)} MJ` },
            { label: 'Carga de incêndio específica (q_fi)', value: `${flSpecific.toFixed(1)} MJ/m²` },
          ],
          rawInputs: { flArea, itemCount: flRows.length },
          rawOutputs: { flTotalMj: Number(flTotalMj.toFixed(0)), flSpecific: Number(flSpecific.toFixed(1)) },
        };
      case 't_squared':
        return {
          inputs: [
            { label: 'Classe de crescimento', value: `${t2Alphas[t2Class].label} (α = ${selectedAlpha} kW/s²)` },
            { label: 'HRR de pico', value: `${t2PeakKw} kW` },
            { label: 'Duração do platô', value: `${t2PlateauMin} min` },
            { label: 'Duração do decaimento', value: `${t2DecayMin} min` },
          ],
          outputs: [
            { label: 'Tempo até o pico (t_pico)', value: `${t2PeakSec.toFixed(1)} s (${(t2PeakSec / 60).toFixed(2)} min)` },
            { label: 'Tempo característico t_g (1,055 MW)', value: `${Math.sqrt(1055 / selectedAlpha).toFixed(1)} s` },
          ],
          rawInputs: { t2Class, t2PeakKw, t2PlateauMin, t2DecayMin },
          rawOutputs: { t2PeakSec: Number(t2PeakSec.toFixed(1)) },
        };
      case 'temp_time':
        return {
          inputs: [
            { label: 'Duração avaliada', value: `${ttDurationMin} min` },
            { label: 'Temperatura inicial (T₀)', value: `${ttT0} °C` },
            { label: 'Carga de incêndio q_t,d', value: `${ttQtd} MJ/m²` },
            { label: 'Fator de abertura (O)', value: `${ttOpeningO} m^(1/2)` },
            { label: 'Inércia térmica (b)', value: `${ttInertiaB} J/(m²·s^0,5·K)` },
          ],
          outputs: [
            { label: 'ISO 834-1 ao final', value: `${ttSeries[ttSeries.length - 1]?.iso834 ?? 0} °C` },
            { label: 'Hidrocarbonetos ao final', value: `${ttSeries[ttSeries.length - 1]?.hidrocarb ?? 0} °C` },
            { label: 'Pico paramétrico estimado', value: `${Math.max(...ttSeries.map((p) => p.parametrica))} °C` },
            { label: 'Fator Γ / t_max', value: `Γ = ${ttGamma.toFixed(2)} · t_max = ${(ttTmaxHr * 60).toFixed(0)} min` },
          ],
          rawInputs: { ttDurationMin, ttT0, ttQtd, ttOpeningO, ttInertiaB },
          rawOutputs: { isoEnd: ttSeries[ttSeries.length - 1]?.iso834 ?? 0, gamma: Number(ttGamma.toFixed(2)) },
        };
      case 'heat_transfer':
        return {
          inputs: [
            { label: 'T_g / T_1', value: `${htTgC} °C (${(htTgC + 273.15).toFixed(1)} K)` },
            { label: 'T_s / T_2', value: `${htTsC} °C (${(htTsC + 273.15).toFixed(1)} K)` },
            { label: 'Condutividade k / espessura L', value: `${htK} W/(m·K) / ${htL} m` },
            { label: 'Coeficiente convectivo h', value: `${htH} W/(m²·K)` },
            { label: 'Emissividade ε / Fator forma F', value: `${htEps} / ${htF}` },
          ],
          outputs: [
            { label: 'Fluxo por condução', value: `${qCondKwM2.toFixed(2)} kW/m² (${(qCondKwM2 * htArea).toFixed(1)} kW)` },
            { label: 'Fluxo por convecção', value: `${qConvKwM2.toFixed(2)} kW/m² (${(qConvKwM2 * htArea).toFixed(1)} kW)` },
            { label: 'Fluxo por radiação', value: `${qRadKwM2.toFixed(2)} kW/m² (${(qRadKwM2 * htArea).toFixed(1)} kW)` },
          ],
          rawInputs: { htTgC, htTsC, htK, htL, htH, htEps, htF, htArea },
          rawOutputs: {
            qCondKwM2: Number(qCondKwM2.toFixed(2)),
            qConvKwM2: Number(qConvKwM2.toFixed(2)),
            qRadKwM2: Number(qRadKwM2.toFixed(2)),
          },
        };
      case 'smoke_plume':
        return {
          inputs: [
            { label: 'HRR total (Q̇)', value: `${spQkw} kW` },
            { label: 'Diâmetro equivalente (D)', value: `${spDiam} m` },
            { label: 'Fração radiativa (χ_r)', value: `${spRadFrac}` },
            { label: 'Altura da camada livre (z)', value: `${spZ} m` },
            { label: 'Temp. média da fumaça', value: `${spTempC} °C` },
          ],
          outputs: [
            { label: 'HRR convectivo (Q̇_c)', value: `${spQc.toFixed(0)} kW` },
            { label: 'Altura média de chama (L)', value: `${spL.toFixed(2)} m` },
            { label: 'Origem virtual (z₀)', value: `${spZ0.toFixed(2)} m` },
            { label: 'Vazão mássica (ṁ_p)', value: `${spMp.toFixed(2)} kg/s` },
            { label: 'Vazão volumétrica (V̇)', value: `${spVolM3s.toFixed(2)} m³/s (${(spVolM3s * 3600).toFixed(0)} m³/h)` },
          ],
          rawInputs: { spQkw, spDiam, spRadFrac, spZ, spTempC },
          rawOutputs: { spL: Number(spL.toFixed(2)), spMp: Number(spMp.toFixed(2)), spVolM3s: Number(spVolM3s.toFixed(2)) },
        };
      case 'risk_analysis':
        return {
          inputs: [
            { label: 'Limiar tolerável adotado', value: `${riskThreshold.toExponential(2)} /ano` },
            ...riskScenarios.map((s) => ({ label: s.name, value: `f=${s.freq}/ano · C=${s.cons}` })),
          ],
          outputs: [
            { label: 'Risco agregado total (R)', value: `${riskTotal.toExponential(3)} unidades/ano` },
            { label: 'Comparação com limiar', value: riskTotal <= riskThreshold ? 'Dentro do critério adotado' : 'Acima do limiar — mitigação requerida' },
          ],
          rawInputs: { riskThreshold, count: riskScenarios.length },
          rawOutputs: { riskTotal: Number(riskTotal.toFixed(6)) },
        };
      case 'risk_matrix':
        return {
          inputs: [
            { label: 'Probabilidade (1–5)', value: `${rmProb}` },
            { label: 'Severidade (1–5)', value: `${rmSev}` },
          ],
          outputs: [
            { label: 'Índice de risco (IR)', value: `${rmScore} / 25` },
            { label: 'Classificação', value: classifyRm(rmScore).label },
          ],
          rawInputs: { rmProb, rmSev },
          rawOutputs: { rmScore, classification: classifyRm(rmScore).label },
        };
      case 'fault_tree':
        return {
          inputs: [
            { label: 'P(Falha Bomba Elétrica)', value: `${ftPumpA}` },
            { label: 'P(Falha Bomba Diesel)', value: `${ftPumpB}` },
            { label: 'P(Válvula fechada indevidamente)', value: `${ftValveClosed}` },
            { label: 'P(Indisponibilidade de água)', value: `${ftWaterOut}` },
            { label: 'P(Obstrução de bico/ramal)', value: `${ftHeadBlocked}` },
          ],
          outputs: [
            { label: 'P(Falha simultânea bombas — AND)', value: `${(ftBothPumps * 100).toFixed(4)} %` },
            { label: 'P(Falha suprimento — OR)', value: `${(ftSupplyFail * 100).toFixed(3)} %` },
            { label: 'P(Evento topo: falha do sistema)', value: `${(ftTopEvent * 100).toFixed(3)} %` },
            { label: 'Confiabilidade operacional', value: `${(ftReliability * 100).toFixed(3)} %` },
          ],
          rawInputs: { ftPumpA, ftPumpB, ftValveClosed, ftWaterOut, ftHeadBlocked },
          rawOutputs: { ftTopEventPct: Number((ftTopEvent * 100).toFixed(3)), ftRelPct: Number((ftReliability * 100).toFixed(3)) },
        };
      case 'fire_resistance':
        return {
          inputs: [
            { label: 'TRRF requerido', value: `${reiTrrf} min` },
            { label: 'Tempo atingido no ensaio/cálculo', value: `${reiTestMin} min` },
            { label: 'Temp. inicial T₀ / Média / Máx face fria', value: `${reiT0} / ${reiTavg} / ${reiTmax} °C` },
            { label: 'Integridade portante / Estanqueidade', value: `${reiLoadOk ? 'Sim' : 'Não'} / ${reiFlamesOk ? 'Sim' : 'Não'}` },
          ],
          outputs: [
            { label: 'Critério R (Capacidade portante)', value: reiPassR ? `ATENDE (${reiTrrf} min)` : 'NÃO ATENDE' },
            { label: 'Critério E (Estanqueidade)', value: reiPassE ? `ATENDE (${reiTrrf} min)` : 'NÃO ATENDE' },
            { label: 'Critério I (Isolamento térmico)', value: reiPassI ? `ATENDE (≤ ${reiLimitAvg}/${reiLimitMax} °C)` : 'NÃO ATENDE' },
          ],
          rawInputs: { reiTrrf, reiTestMin, reiT0, reiTavg, reiTmax, reiLoadOk, reiFlamesOk },
          rawOutputs: { R: reiPassR ? 'OK' : 'FALHA', E: reiPassE ? 'OK' : 'FALHA', I: reiPassI ? 'OK' : 'FALHA' },
        };
      case 'thermal_props':
        return {
          inputs: [
            { label: 'Temperatura avaliada (θ)', value: `${tpTempC} °C` },
            { label: 'Grau de utilização do aço (μ₀)', value: `${tpMu0}` },
            { label: 'Taxa de carbonização madeira (β_n)', value: `${tpWoodBeta} mm/min × ${tpWoodMin} min` },
          ],
          outputs: [
            { label: 'Aço k_y,θ / k_E,θ (EN 1993-1-2)', value: `${tpKy.toFixed(3)} / ${tpKe.toFixed(3)}` },
            { label: 'Temp. crítica do aço (θ_a,cr)', value: `${tpTcrit.toFixed(1)} °C` },
            { label: 'Concreto k_c,θ (EN 1992-1-2)', value: `${tpKc.toFixed(3)}` },
            { label: 'Carbonização madeira (d_char,n)', value: `${tpCharMm.toFixed(1)} mm` },
          ],
          rawInputs: { tpTempC, tpMu0, tpWoodBeta, tpWoodMin },
          rawOutputs: { tpKy: Number(tpKy.toFixed(3)), tpTcrit: Number(tpTcrit.toFixed(1)), tpCharMm: Number(tpCharMm.toFixed(1)) },
        };
      case 'people_flow':
        return {
          inputs: [
            { label: 'Elemento de circulação', value: pfCfg.label },
            { label: 'Densidade de ocupação (D)', value: `${pfDensity} p/m²` },
            { label: 'Largura geométrica (W)', value: `${pfWidth} m` },
          ],
          outputs: [
            { label: 'Velocidade de deslocamento (v)', value: `${pfVel.toFixed(2)} m/s` },
            { label: 'Fluxo específico (F_s)', value: `${pfFs.toFixed(2)} p/(s·m)` },
            { label: 'Largura efetiva (W_e)', value: `${pfWe.toFixed(2)} m` },
            { label: 'Fluxo calculado (F_c)', value: `${pfFc.toFixed(2)} p/s (${(pfFc * 60).toFixed(0)} p/min)` },
          ],
          rawInputs: { pfType, pfDensity, pfWidth },
          rawOutputs: { pfVel: Number(pfVel.toFixed(2)), pfFc: Number(pfFc.toFixed(2)) },
        };
      case 'rset':
        return {
          inputs: [
            { label: 'Detecção (t_det)', value: `${rsetDet} s` },
            { label: 'Alarme (t_alarm)', value: `${rsetAlarm} s` },
            { label: 'Pré-movimento (t_pre)', value: `${rsetPre} s` },
            { label: 'Deslocamento e fila (t_trav)', value: `${rsetTrav} s` },
          ],
          outputs: [
            { label: 'RSET total', value: `${rsetTotal} s (${(rsetTotal / 60).toFixed(2)} min)` },
            { label: 'Parcela dominante', value: rsetPre >= rsetTrav ? 'Pré-movimento (fator humano)' : 'Deslocamento / fila' },
          ],
          rawInputs: { rsetDet, rsetAlarm, rsetPre, rsetTrav },
          rawOutputs: { rsetTotal },
        };
      case 'aset_rset':
        return {
          inputs: [
            { label: 'ASET disponível', value: `${arAset} s` },
            { label: 'RSET requerido', value: `${arRset} s` },
            { label: 'Fator de segurança alvo (FS_req)', value: `${arFsReq.toFixed(2)}` },
          ],
          outputs: [
            { label: 'Margem (ASET − RSET)', value: `${arMargin} s (${(arMargin / 60).toFixed(2)} min)` },
            { label: 'Fator de segurança obtido (FS)', value: `${arFs.toFixed(2)}` },
            { label: 'Enquadramento', value: arStatus.label },
          ],
          rawInputs: { arAset, arRset, arFsReq },
          rawOutputs: { arMargin, arFs: Number(arFs.toFixed(2)), status: arStatus.label },
        };
      case 'evac_sim':
        return {
          inputs: [
            { label: 'Ocupantes (N)', value: `${evOcc} pessoas` },
            { label: 'Saídas configuradas', value: `${evExitCount} (${evExitCount === 2 && evBlocked ? 'Saída 2 bloqueada' : 'Todas abertas'})` },
            { label: 'Largura de cada saída', value: `${evExitW.toFixed(2)} m` },
            { label: 'Pré-movimento médio', value: `${evPreMean} s` },
          ],
          outputs: [
            { label: 'Tempo simulado (Canvas 2D)', value: `${(evSnap?.simTimeSec ?? 0).toFixed(1)} s` },
            { label: 'Evacuados / Total', value: `${evSnap?.evacuated ?? 0} / ${evOcc}` },
            { label: 'Estimativa analítica SFPE', value: `${(evSnap?.estimatedTotalSec ?? 0).toFixed(1)} s` },
          ],
          rawInputs: { evOcc, evExitCount, evExitW, evBlocked, evPreMean },
          rawOutputs: { simTimeSec: Number((evSnap?.simTimeSec ?? 0).toFixed(1)), evacuated: evSnap?.evacuated ?? 0 },
        };
      case 'scenario_viewer':
        return {
          inputs: [
            { label: 'Arquivo de série temporal', value: csvName },
            { label: 'Pontos carregados', value: `${csvData.length} amostras` },
          ],
          outputs: [
            { label: 'Pico de HRR', value: `${Math.max(...csvData.map((d) => d.hrr)).toFixed(0)} kW` },
            { label: 'Temp. máxima camada quente', value: `${Math.max(...csvData.map((d) => d.temp)).toFixed(0)} °C` },
            { label: 'ASET por visibilidade (< 10 m)', value: csvAsetVis !== null ? `${csvAsetVis} s` : 'Não violado' },
            { label: 'ASET crítico global', value: csvAsetCritical !== null ? `${csvAsetCritical} s` : 'Não violado' },
          ],
          rawInputs: { csvName, rows: csvData.length },
          rawOutputs: { asetCritical: csvAsetCritical ?? -1 },
        };
      case 'protection_compare':
        return {
          inputs: [
            { label: 'Pesos (Vida/Conf/Custo/Arq/Manut)', value: `${pcWeights.vida}/${pcWeights.conf}/${pcWeights.custo}/${pcWeights.arq}/${pcWeights.manut}` },
          ],
          outputs: [...pcRanked]
            .sort((a, b) => b.score - a.score)
            .map((r, i) => ({ label: `#${i + 1} ${r.name}`, value: `${r.score.toFixed(2)} / 10` })),
          rawInputs: { ...pcWeights },
          rawOutputs: Object.fromEntries(pcRanked.map((r) => [r.name, r.score])),
        };
      default:
        return {
          inputs: [
            { label: 'ASET nominal', value: `${sensAsetBase} s` },
            { label: 't_pre nominal', value: `${sensTpreBase} s` },
            { label: 'População nominal (N)', value: `${sensPopBase} pessoas` },
            { label: 'Largura efetiva (W_e)', value: `${sensDoorWeBase} m` },
            { label: 'Variação paramétrica (±)', value: `±${sensVarPct}%` },
          ],
          outputs: [
            { label: 'Margem nominal (ASET − RSET)', value: `${sensBaseMargin.toFixed(1)} s` },
            ...sensTornado.map((t) => ({
              label: t.param,
              value: `${t.low > 0 ? '+' : ''}${t.low} s a ${t.high > 0 ? '+' : ''}${t.high} s`,
            })),
          ],
          rawInputs: { sensAsetBase, sensTpreBase, sensPopBase, sensDoorWeBase, sensVarPct },
          rawOutputs: { sensBaseMargin: Number(sensBaseMargin.toFixed(1)) },
        };
    }
  };

  const handleSaveScenario = async () => {
    const snap = getCurrentSnapshot();
    const record: SavedSimulation = {
      id: generateId('sim'),
      userId: currentUser.id,
      toolId: activeTool.id,
      toolName: activeTool.shortName,
      disciplineId: activeTool.disciplineId,
      scenarioTitle: scenarioTitle.trim() || `${activeTool.shortName} — ${new Date().toLocaleDateString('pt-BR')}`,
      inputs: snap.rawInputs,
      outputs: snap.rawOutputs,
      notes: scenarioNotes.trim(),
      createdAt: new Date().toISOString(),
    };
    await db.simulations.add(record);
    await logAudit(currentUser, 'SALVAR_SIMULACAO', 'simulation', record.id, `${activeTool.name}: ${record.scenarioTitle}`);
    await onDataChanged();
    setSaveFeedback('Cenário salvo no banco IndexedDB local.');
    setTimeout(() => setSaveFeedback(null), 3500);
  };

  const handleExportPdf = () => {
    const snap = getCurrentSnapshot();
    const disc = disciplines.find((d) => d.id === activeTool.disciplineId);
    exportSimulatorReportPdf({
      toolName: activeTool.name,
      disciplineLabel: disc ? `${disc.code} — ${disc.shortTitle}` : activeTool.disciplineCode,
      scenarioTitle: scenarioTitle.trim() || 'Cenário didático',
      studentName: currentUser.name,
      inputs: snap.inputs,
      outputs: snap.outputs,
      equations: activeTool.equations,
      assumptions: activeTool.assumptions,
      limitations: activeTool.limitations,
      references: activeTool.references,
      settings,
    });
  };

  const handleDeleteSimulation = async (id: string) => {
    await db.simulations.delete(id);
    await logAudit(currentUser, 'EXCLUIR_SIMULACAO', 'simulation', id, 'Simulação removida pelo usuário');
    setConfirmDeleteId(null);
    await onDataChanged();
  };

  const userSimulations = useMemo(
    () =>
      simulations
        .filter((s) => currentUser.role === 'admin' || s.userId === currentUser.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [simulations, currentUser]
  );

  const inputCls =
    'w-full rounded-md border border-[#DCE3EC] bg-white px-3 py-1.5 text-sm font-mono text-[#0A2540] tabular-nums focus:border-[#087EA4] focus:outline-none';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-[#DCE3EC] pb-4">
        <div>
          <p className="text-xs font-medium text-[#087EA4]">
            Ambiente 08 · 18 ferramentas offline · Memorial PDF automático
          </p>
          <h1 className="font-display text-2xl font-bold text-[#0A2540] mt-0.5">
            EPCID Engineering Lab
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Calculadoras e simuladores didáticos de engenharia de incêndio por desempenho com equações auditáveis e gráficos interativos.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowSavedPanel((v) => !v)}
          className="inline-flex items-center gap-2 rounded-md border border-[#DCE3EC] bg-white px-3.5 py-2 text-xs font-semibold text-[#0A2540] hover:bg-[#F6F8FB] transition-colors whitespace-nowrap shrink-0"
        >
          <FolderOpen className="w-4 h-4 text-[#087EA4]" />
          Cenários salvos ({userSimulations.length})
        </button>
      </div>

      {/* Saved scenarios panel */}
      {showSavedPanel && (
        <div className="rounded-lg border border-[#DCE3EC] bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#0A2540]">
              Histórico de Cenários Salvos (IndexedDB Local)
            </h2>
            <button
              type="button"
              onClick={() => setShowSavedPanel(false)}
              className="text-xs font-medium text-slate-500 hover:text-[#0A2540]"
            >
              Fechar
            </button>
          </div>
          {userSimulations.length === 0 ? (
            <p className="text-sm text-slate-500 py-4 text-center">
              Nenhum cenário salvo ainda. Configure qualquer simulador abaixo e clique em &ldquo;Salvar cenário&rdquo;.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#DCE3EC] text-slate-500">
                    <th className="py-2 pr-3 font-medium">Data</th>
                    <th className="py-2 pr-3 font-medium">Ferramenta</th>
                    <th className="py-2 pr-3 font-medium">Cenário</th>
                    <th className="py-2 pr-3 font-medium">Principais saídas</th>
                    <th className="py-2 text-right font-medium">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE3EC]">
                  {userSimulations.map((s) => (
                    <tr key={s.id} className="hover:bg-[#F6F8FB]">
                      <td className="py-2.5 pr-3 font-mono text-slate-500 whitespace-nowrap tabular-nums">
                        {new Date(s.createdAt).toLocaleDateString('pt-BR')}
                      </td>
                      <td className="py-2.5 pr-3 font-medium text-[#0A2540] whitespace-nowrap">{s.toolName}</td>
                      <td className="py-2.5 pr-3 text-slate-700">
                        {s.scenarioTitle}
                        {s.notes && <span className="block text-[11px] text-slate-500">{s.notes}</span>}
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-600">
                        {Object.entries(s.outputs)
                          .slice(0, 3)
                          .map(([k, v]) => `${k}: ${v}`)
                          .join(' · ')}
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveToolId(s.toolId);
                            setScenarioTitle(s.scenarioTitle);
                            setScenarioNotes(s.notes);
                            setShowSavedPanel(false);
                          }}
                          className="text-[#087EA4] hover:underline font-medium mr-3"
                        >
                          Abrir ferramenta
                        </button>
                        {confirmDeleteId === s.id ? (
                          <span className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDeleteSimulation(s.id)}
                              className="text-rose-700 font-semibold hover:underline"
                            >
                              Confirmar
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="text-slate-500 hover:underline"
                            >
                              Cancelar
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(s.id)}
                            className="text-slate-400 hover:text-rose-600"
                            aria-label="Excluir cenário"
                          >
                            <Trash2 className="w-3.5 h-3.5 inline" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Main Lab Split: Tool directory + Active Simulator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left tool index */}
        <aside className="lg:col-span-3 rounded-lg border border-[#DCE3EC] bg-white p-3 space-y-4">
          {GROUPS.map((grp) => (
            <div key={grp}>
              <div className="px-2 pb-1.5 text-xs font-semibold text-[#0A2540] border-b border-[#DCE3EC]">
                {grp}
              </div>
              <div className="mt-1 space-y-0.5">
                {TOOLS.filter((t) => t.group === grp).map((tool) => {
                  const active = tool.id === activeTool.id;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => setActiveToolId(tool.id)}
                      className={`w-full flex items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-xs transition-colors ${
                        active
                          ? 'bg-[#0A2540] text-white font-semibold'
                          : 'text-slate-700 hover:bg-[#F0F4F8]'
                      }`}
                    >
                      <span className="truncate">
                        <span className={`font-mono mr-1.5 tabular-nums ${active ? 'text-[#00B4D8]' : 'text-slate-400'}`}>
                          {String(tool.num).padStart(2, '0')}
                        </span>
                        {tool.shortName}
                      </span>
                      <span className={`text-[10px] font-mono shrink-0 ${active ? 'text-white/75' : 'text-slate-400'}`}>
                        {tool.disciplineCode.replace('EPCID-', 'D')}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </aside>

        {/* Active tool workspace */}
        <section className="lg:col-span-9 space-y-5">
          {/* Active tool banner + save/export bar */}
          <div className="rounded-lg border border-[#DCE3EC] bg-white p-5 space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-xs text-slate-500">
                  Ferramenta {String(activeTool.num).padStart(2, '0')} de 18 · {activeTool.group} · {activeTool.disciplineCode}
                </p>
                <h2 className="font-display text-xl font-bold text-[#0A2540] mt-0.5">
                  {activeTool.name}
                </h2>
                <p className="text-sm text-slate-600 mt-1">{activeTool.summary}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleSaveScenario}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#087EA4] px-3 py-2 text-xs font-semibold text-white hover:bg-[#066888] transition-colors whitespace-nowrap shrink-0"
                >
                  <Save className="w-3.5 h-3.5" />
                  Salvar cenário
                </button>
                <button
                  type="button"
                  onClick={handleExportPdf}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#DCE3EC] bg-white px-3 py-2 text-xs font-semibold text-[#0A2540] hover:bg-[#F6F8FB] transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5 text-[#087EA4]" />
                  Exportar memorial PDF
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#DCE3EC]">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Identificação do cenário
                </label>
                <input
                  type="text"
                  value={scenarioTitle}
                  onChange={(e) => setScenarioTitle(e.target.value)}
                  className="w-full rounded-md border border-[#DCE3EC] bg-white px-3 py-1.5 text-xs text-[#0A2540] focus:border-[#087EA4] focus:outline-none"
                  placeholder="Ex.: Átrio central — cenário rápido"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Observação técnica (opcional)
                </label>
                <input
                  type="text"
                  value={scenarioNotes}
                  onChange={(e) => setScenarioNotes(e.target.value)}
                  className="w-full rounded-md border border-[#DCE3EC] bg-white px-3 py-1.5 text-xs text-[#0A2540] focus:border-[#087EA4] focus:outline-none"
                  placeholder="Premissas ou referência do estudo de caso"
                />
              </div>
            </div>

            {saveFeedback && (
              <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                <BookmarkCheck className="w-4 h-4 shrink-0" />
                {saveFeedback}
              </div>
            )}
          </div>

          {/* Interactive Tool Body */}
          <div className="rounded-lg border border-[#DCE3EC] bg-white p-5 space-y-5">
            {/* 1. HRR */}
            {activeTool.id === 'hrr' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-slate-500">Combustíveis típicos:</span>
                  {[
                    { name: 'n-Heptano', m: 0.055, chi: 0.92, hc: 44600 },
                    { name: 'Poliuretano (PU)', m: 0.025, chi: 0.68, hc: 26200 },
                    { name: 'Madeira (pinus)', m: 0.014, chi: 0.72, hc: 17500 },
                    { name: 'Etanol', m: 0.015, chi: 0.97, hc: 26800 },
                  ].map((p) => (
                    <button
                      key={p.name}
                      type="button"
                      onClick={() => {
                        setHrrMassFlux(p.m);
                        setHrrChi(p.chi);
                        setHrrHc(p.hc);
                      }}
                      className="rounded-md border border-[#DCE3EC] px-2.5 py-1 text-xs font-medium text-[#0A2540] hover:bg-[#F0F4F8]"
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Taxa mássica m&quot; [kg/(m²·s)]</span>
                    <input type="number" step="0.005" min="0.001" value={hrrMassFlux} onChange={(e) => setHrrMassFlux(Number(e.target.value) || 0)} className={inputCls} />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Área de queima A_f [m²]</span>
                    <input type="number" step="0.2" min="0.1" value={hrrArea} onChange={(e) => setHrrArea(Number(e.target.value) || 0)} className={inputCls} />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Eficiência χ [0–1]</span>
                    <input type="number" step="0.02" min="0.1" max="1" value={hrrChi} onChange={(e) => setHrrChi(Math.min(1, Math.max(0.05, Number(e.target.value) || 0)))} className={inputCls} />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Calor combustão ΔHc [kJ/kg]</span>
                    <input type="number" step="500" min="1000" value={hrrHc} onChange={(e) => setHrrHc(Number(e.target.value) || 0)} className={inputCls} />
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="rounded-lg border border-[#DCE3EC] bg-[#F6F8FB] p-4">
                    <div className="text-xs text-slate-500">HRR Total (Q̇)</div>
                    <div className="mt-1 font-mono text-2xl font-bold text-[#EA580C] tabular-nums">
                      {hrrKw.toFixed(0)} kW
                    </div>
                    <div className="text-xs font-mono text-slate-600 mt-0.5 tabular-nums">
                      {(hrrKw / 1000).toFixed(2)} MW
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#DCE3EC] bg-[#F6F8FB] p-4">
                    <div className="text-xs text-slate-500">HRRPUA (Q̇ / A_f)</div>
                    <div className="mt-1 font-mono text-2xl font-bold text-[#0A2540] tabular-nums">
                      {(hrrKw / Math.max(0.01, hrrArea)).toFixed(0)} kW/m²
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#DCE3EC] bg-[#F6F8FB] p-4">
                    <div className="text-xs text-slate-500">Taxa de perda de massa (ṁ)</div>
                    <div className="mt-1 font-mono text-2xl font-bold text-[#087EA4] tabular-nums">
                      {(hrrMassFlux * hrrArea * 1000).toFixed(1)} g/s
                    </div>
                  </div>
                </div>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={[
                        { label: '0,5× Área', kw: Math.round(hrrKw * 0.5) },
                        { label: 'Cenário Atual', kw: Math.round(hrrKw) },
                        { label: '1,5× Área', kw: Math.round(hrrKw * 1.5) },
                        { label: '2,0× Área', kw: Math.round(hrrKw * 2.0) },
                      ]}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#DCE3EC" />
                      <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} unit=" kW" />
                      <Tooltip formatter={(v) => [`${Number(v).toLocaleString('pt-BR')} kW`, 'HRR']} />
                      <Bar dataKey="kw" fill="#EA580C" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* 2. Fire Load */}
            {activeTool.id === 'fire_load' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <label className="text-xs text-slate-600 space-y-1 w-48">
                    <span>Área de piso A_f [m²]</span>
                    <input type="number" min="1" value={flArea} onChange={(e) => setFlArea(Math.max(1, Number(e.target.value) || 1))} className={inputCls} />
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setFlRows((prev) => [
                        ...prev,
                        { id: generateId('fl'), name: 'Novo material', mass: 150, pci: 19 },
                      ])
                    }
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#DCE3EC] px-3 py-1.5 text-xs font-medium text-[#0A2540] hover:bg-[#F6F8FB]"
                  >
                    <Plus className="w-3.5 h-3.5" /> Adicionar material
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-[#DCE3EC] text-left text-slate-500">
                        <th className="py-2 pr-2">Material combustível</th>
                        <th className="py-2 pr-2 w-28">Massa M_i [kg]</th>
                        <th className="py-2 pr-2 w-28">PCI H_i [MJ/kg]</th>
                        <th className="py-2 pr-2 text-right">Energia [MJ]</th>
                        <th className="py-2 text-right w-10"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DCE3EC]">
                      {flRows.map((row) => (
                        <tr key={row.id}>
                          <td className="py-1.5 pr-2">
                            <input
                              type="text"
                              value={row.name}
                              onChange={(e) =>
                                setFlRows((r) => r.map((x) => (x.id === row.id ? { ...x, name: e.target.value } : x)))
                              }
                              className="w-full rounded border border-[#DCE3EC] px-2 py-1 text-xs"
                            />
                          </td>
                          <td className="py-1.5 pr-2">
                            <input
                              type="number"
                              min="0"
                              value={row.mass}
                              onChange={(e) =>
                                setFlRows((r) =>
                                  r.map((x) => (x.id === row.id ? { ...x, mass: Number(e.target.value) || 0 } : x))
                                )
                              }
                              className="w-full rounded border border-[#DCE3EC] px-2 py-1 font-mono text-xs tabular-nums"
                            />
                          </td>
                          <td className="py-1.5 pr-2">
                            <input
                              type="number"
                              step="0.5"
                              min="0"
                              value={row.pci}
                              onChange={(e) =>
                                setFlRows((r) =>
                                  r.map((x) => (x.id === row.id ? { ...x, pci: Number(e.target.value) || 0 } : x))
                                )
                              }
                              className="w-full rounded border border-[#DCE3EC] px-2 py-1 font-mono text-xs tabular-nums"
                            />
                          </td>
                          <td className="py-1.5 pr-2 text-right font-mono tabular-nums text-[#0A2540]">
                            {(row.mass * row.pci).toLocaleString('pt-BR', { maximumFractionDigits: 0 })}
                          </td>
                          <td className="py-1.5 text-right">
                            {flRows.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setFlRows((r) => r.filter((x) => x.id !== row.id))}
                                className="text-slate-400 hover:text-rose-600"
                                aria-label="Remover material"
                              >
                                <Trash2 className="w-3.5 h-3.5 inline" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="rounded-lg border border-[#DCE3EC] bg-[#F6F8FB] p-4">
                    <div className="text-xs text-slate-500">Energia total (Σ M_i H_i)</div>
                    <div className="mt-1 font-mono text-xl font-bold text-[#0A2540] tabular-nums">
                      {flTotalMj.toLocaleString('pt-BR', { maximumFractionDigits: 0 })} MJ
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#DCE3EC] bg-[#F6F8FB] p-4">
                    <div className="text-xs text-slate-500">Carga específica (q_fi)</div>
                    <div className="mt-1 font-mono text-xl font-bold text-[#EA580C] tabular-nums">
                      {flSpecific.toFixed(1)} MJ/m²
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#DCE3EC] bg-[#F6F8FB] p-4">
                    <div className="text-xs text-slate-500">Referência de risco (didática)</div>
                    <div className="mt-1 text-sm font-semibold text-[#087EA4]">
                      {flSpecific <= 300 ? 'Baixa (≤ 300 MJ/m²)' : flSpecific <= 1200 ? 'Média (300–1200 MJ/m²)' : 'Elevada (> 1200 MJ/m²)'}
                    </div>
                  </div>
                </div>

                <div className="h-60">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={flRows.map((r) => ({ name: r.name.slice(0, 18), mj: Math.round(r.mass * r.pci) }))}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#DCE3EC" />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} unit=" MJ" />
                      <Tooltip formatter={(v) => [`${Number(v).toLocaleString('pt-BR')} MJ`, 'Energia']} />
                      <Bar dataKey="mj" fill="#087EA4" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* 3. t-squared */}
            {activeTool.id === 't_squared' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Taxa de crescimento (α)</span>
                    <select
                      value={t2Class}
                      onChange={(e) => setT2Class(e.target.value as typeof t2Class)}
                      className={inputCls}
                    >
                      <option value="slow">Lento (0,00293 kW/s²)</option>
                      <option value="medium">Médio (0,01172 kW/s²)</option>
                      <option value="fast">Rápido (0,04689 kW/s²)</option>
                      <option value="ultrafast">Ultrarrápido (0,18756 kW/s²)</option>
                    </select>
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>HRR de pico [kW]</span>
                    <input type="number" step="100" min="100" value={t2PeakKw} onChange={(e) => setT2PeakKw(Math.max(100, Number(e.target.value) || 100))} className={inputCls} />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Platô estacionário [min]</span>
                    <input type="number" min="0" value={t2PlateauMin} onChange={(e) => setT2PlateauMin(Math.max(0, Number(e.target.value) || 0))} className={inputCls} />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Decaimento linear [min]</span>
                    <input type="number" min="0" value={t2DecayMin} onChange={(e) => setT2DecayMin(Math.max(0, Number(e.target.value) || 0))} className={inputCls} />
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="rounded-lg border border-[#DCE3EC] bg-[#F6F8FB] p-3.5">
                    <div className="text-xs text-slate-500">Tempo até o pico</div>
                    <div className="font-mono text-xl font-bold text-[#0A2540] tabular-nums">{t2PeakSec.toFixed(0)} s</div>
                  </div>
                  <div className="rounded-lg border border-[#DCE3EC] bg-[#F6F8FB] p-3.5">
                    <div className="text-xs text-slate-500">Tempo característico t_g (1,055 MW)</div>
                    <div className="font-mono text-xl font-bold text-[#087EA4] tabular-nums">{Math.sqrt(1055 / selectedAlpha).toFixed(0)} s</div>
                  </div>
                  <div className="rounded-lg border border-[#DCE3EC] bg-[#F6F8FB] p-3.5">
                    <div className="text-xs text-slate-500">Energia liberada aprox.</div>
                    <div className="font-mono text-xl font-bold text-[#EA580C] tabular-nums">
                      {(((t2PeakKw * t2PeakSec) / 3 + t2PeakKw * t2PlateauMin * 60 + (t2PeakKw * t2DecayMin * 60) / 2) / 1000).toFixed(0)} MJ
                    </div>
                  </div>
                </div>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={t2Series}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#DCE3EC" />
                      <XAxis dataKey="t" tick={{ fontSize: 11 }} unit="s" />
                      <YAxis tick={{ fontSize: 11 }} unit=" kW" />
                      <Tooltip formatter={(v) => `${Number(v).toLocaleString('pt-BR')} kW`} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Line type="monotone" dataKey="selecionado" name="Curva completa selecionada" stroke="#EA580C" strokeWidth={2.6} dot={false} />
                      <Line type="monotone" dataKey="lento" name="Ref. Lento" stroke="#94A3B8" strokeDasharray="4 4" dot={false} />
                      <Line type="monotone" dataKey="medio" name="Ref. Médio" stroke="#087EA4" strokeDasharray="4 4" dot={false} />
                      <Line type="monotone" dataKey="rapido" name="Ref. Rápido" stroke="#0A2540" strokeDasharray="4 4" dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* 4. Temp-time curves */}
            {activeTool.id === 'temp_time' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Duração [min]</span>
                    <input type="number" min="30" max="240" value={ttDurationMin} onChange={(e) => setTtDurationMin(Math.max(30, Number(e.target.value) || 60))} className={inputCls} />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>T₀ [°C]</span>
                    <input type="number" value={ttT0} onChange={(e) => setTtT0(Number(e.target.value) || 20)} className={inputCls} />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>q_t,d [MJ/m²]</span>
                    <input type="number" min="50" max="1000" value={ttQtd} onChange={(e) => setTtQtd(Math.max(50, Number(e.target.value) || 180))} className={inputCls} />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Fator O [m^0,5]</span>
                    <input type="number" step="0.01" min="0.02" max="0.2" value={ttOpeningO} onChange={(e) => setTtOpeningO(Math.max(0.01, Number(e.target.value) || 0.04))} className={inputCls} />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Inércia b [SI]</span>
                    <input type="number" step="100" min="500" max="2200" value={ttInertiaB} onChange={(e) => setTtInertiaB(Math.max(400, Number(e.target.value) || 1400))} className={inputCls} />
                  </label>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-lg border border-[#DCE3EC] bg-[#F6F8FB] p-3">
                    <div className="text-xs text-slate-500">ISO 834-1 ({ttDurationMin} min)</div>
                    <div className="font-mono text-lg font-bold text-[#0A2540] tabular-nums">
                      {ttSeries[ttSeries.length - 1]?.iso834} °C
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#DCE3EC] bg-[#F6F8FB] p-3">
                    <div className="text-xs text-slate-500">Hidrocarbonetos</div>
                    <div className="font-mono text-lg font-bold text-[#EA580C] tabular-nums">
                      {ttSeries[ttSeries.length - 1]?.hidrocarb} °C
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#DCE3EC] bg-[#F6F8FB] p-3">
                    <div className="text-xs text-slate-500">Pico Paramétrica</div>
                    <div className="font-mono text-lg font-bold text-[#087EA4] tabular-nums">
                      {Math.max(...ttSeries.map((p) => p.parametrica))} °C
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#DCE3EC] bg-[#F6F8FB] p-3">
                    <div className="text-xs text-slate-500">Fator Γ · t_max</div>
                    <div className="font-mono text-sm font-bold text-[#0A2540] tabular-nums mt-1">
                      {ttGamma.toFixed(2)} · {(ttTmaxHr * 60).toFixed(0)} min
                    </div>
                  </div>
                </div>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={ttSeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#DCE3EC" />
                      <XAxis dataKey="min" tick={{ fontSize: 11 }} unit=" min" />
                      <YAxis tick={{ fontSize: 11 }} unit=" °C" />
                      <Tooltip formatter={(v) => `${v} °C`} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Line type="monotone" dataKey="iso834" name="ISO 834-1 (celulósica)" stroke="#0A2540" strokeWidth={2.2} dot={false} />
                      <Line type="monotone" dataKey="hidrocarb" name="Hidrocarbonetos (EN)" stroke="#EA580C" strokeWidth={2.2} dot={false} />
                      <Line type="monotone" dataKey="externa" name="Externa (EN)" stroke="#64748B" strokeDasharray="4 4" dot={false} />
                      <Line type="monotone" dataKey="parametrica" name="Paramétrica simplificada" stroke="#087EA4" strokeWidth={2.4} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* 5. Heat Transfer */}
            {activeTool.id === 'heat_transfer' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Temp. gás / face quente [°C]</span>
                    <input type="number" value={htTgC} onChange={(e) => setHtTgC(Number(e.target.value) || 0)} className={inputCls} />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Temp. superfície / fria [°C]</span>
                    <input type="number" value={htTsC} onChange={(e) => setHtTsC(Number(e.target.value) || 0)} className={inputCls} />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Condutividade k [W/(m·K)]</span>
                    <input type="number" step="0.1" value={htK} onChange={(e) => setHtK(Number(e.target.value) || 0)} className={inputCls} />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Espessura L [m]</span>
                    <input type="number" step="0.01" min="0.005" value={htL} onChange={(e) => setHtL(Math.max(0.005, Number(e.target.value) || 0.01))} className={inputCls} />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Coef. convectivo h [W/(m²·K)]</span>
                    <input type="number" value={htH} onChange={(e) => setHtH(Number(e.target.value) || 0)} className={inputCls} />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Emissividade ε [0–1]</span>
                    <input type="number" step="0.05" min="0.05" max="1" value={htEps} onChange={(e) => setHtEps(Math.min(1, Math.max(0.05, Number(e.target.value) || 0.8)))} className={inputCls} />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Fator de forma F [0–1]</span>
                    <input type="number" step="0.05" min="0.05" max="1" value={htF} onChange={(e) => setHtF(Math.min(1, Math.max(0.05, Number(e.target.value) || 1)))} className={inputCls} />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Área exposta A [m²]</span>
                    <input type="number" step="0.5" min="0.1" value={htArea} onChange={(e) => setHtArea(Math.max(0.1, Number(e.target.value) || 1))} className={inputCls} />
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="rounded-lg border border-[#DCE3EC] bg-[#F6F8FB] p-4">
                    <div className="text-xs text-slate-500">Condução (Fourier)</div>
                    <div className="font-mono text-xl font-bold text-[#0A2540] tabular-nums">{qCondKwM2.toFixed(2)} kW/m²</div>
                    <div className="text-xs font-mono text-slate-500 tabular-nums">{(qCondKwM2 * htArea).toFixed(1)} kW totais</div>
                  </div>
                  <div className="rounded-lg border border-[#DCE3EC] bg-[#F6F8FB] p-4">
                    <div className="text-xs text-slate-500">Convecção (Newton)</div>
                    <div className="font-mono text-xl font-bold text-[#087EA4] tabular-nums">{qConvKwM2.toFixed(2)} kW/m²</div>
                    <div className="text-xs font-mono text-slate-500 tabular-nums">{(qConvKwM2 * htArea).toFixed(1)} kW totais</div>
                  </div>
                  <div className="rounded-lg border border-[#DCE3EC] bg-[#F6F8FB] p-4">
                    <div className="text-xs text-slate-500">Radiação (Stefan-Boltzmann)</div>
                    <div className="font-mono text-xl font-bold text-[#EA580C] tabular-nums">{qRadKwM2.toFixed(2)} kW/m²</div>
                    <div className="text-xs font-mono text-slate-500 tabular-nums">{(qRadKwM2 * htArea).toFixed(1)} kW totais</div>
                  </div>
                </div>
                <div className="h-60">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={[
                        { modo: 'Condução', fluxo: Number(qCondKwM2.toFixed(2)) },
                        { modo: 'Convecção', fluxo: Number(qConvKwM2.toFixed(2)) },
                        { modo: 'Radiação', fluxo: Number(qRadKwM2.toFixed(2)) },
                        { modo: 'Conv. + Rad. (superfície)', fluxo: Number((qConvKwM2 + qRadKwM2).toFixed(2)) },
                      ]}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#DCE3EC" />
                      <XAxis dataKey="modo" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} unit=" kW/m²" />
                      <Tooltip formatter={(v) => [`${v} kW/m²`, 'Fluxo térmico']} />
                      <Bar dataKey="fluxo" fill="#087EA4" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* 6. Smoke Plume (Heskestad) */}
            {activeTool.id === 'smoke_plume' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>HRR total Q̇ [kW]</span>
                    <input type="number" step="100" min="50" value={spQkw} onChange={(e) => setSpQkw(Math.max(50, Number(e.target.value) || 50))} className={inputCls} />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Diâmetro D [m]</span>
                    <input type="number" step="0.1" min="0.2" value={spDiam} onChange={(e) => setSpDiam(Math.max(0.2, Number(e.target.value) || 0.2))} className={inputCls} />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Fração rad. χ_r</span>
                    <input type="number" step="0.05" min="0.1" max="0.6" value={spRadFrac} onChange={(e) => setSpRadFrac(Math.min(0.6, Math.max(0.1, Number(e.target.value) || 0.3)))} className={inputCls} />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Altura livre z [m]</span>
                    <input type="number" step="0.5" min="1" value={spZ} onChange={(e) => setSpZ(Math.max(1, Number(e.target.value) || 1))} className={inputCls} />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Temp. fumaça [°C]</span>
                    <input type="number" min="25" max="600" value={spTempC} onChange={(e) => setSpTempC(Math.max(25, Number(e.target.value) || 100))} className={inputCls} />
                  </label>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-lg border border-[#DCE3EC] bg-[#F6F8FB] p-3">
                    <div className="text-xs text-slate-500">Altura chama L</div>
                    <div className="font-mono text-lg font-bold text-[#EA580C] tabular-nums">{spL.toFixed(2)} m</div>
                  </div>
                  <div className="rounded-lg border border-[#DCE3EC] bg-[#F6F8FB] p-3">
                    <div className="text-xs text-slate-500">Origem virtual z₀</div>
                    <div className="font-mono text-lg font-bold text-[#0A2540] tabular-nums">{spZ0.toFixed(2)} m</div>
                  </div>
                  <div className="rounded-lg border border-[#DCE3EC] bg-[#F6F8FB] p-3">
                    <div className="text-xs text-slate-500">Vazão mássica ṁ_p</div>
                    <div className="font-mono text-lg font-bold text-[#087EA4] tabular-nums">{spMp.toFixed(2)} kg/s</div>
                  </div>
                  <div className="rounded-lg border border-[#DCE3EC] bg-[#F6F8FB] p-3">
                    <div className="text-xs text-slate-500">Vazão exaustão V̇</div>
                    <div className="font-mono text-lg font-bold text-[#0A2540] tabular-nums">{spVolM3s.toFixed(1)} m³/s</div>
                  </div>
                </div>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={spSeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#DCE3EC" />
                      <XAxis dataKey="z" tick={{ fontSize: 11 }} unit=" m" />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <ReferenceLine x={Number(spL.toFixed(1))} stroke="#EA580C" strokeDasharray="3 3" label={{ value: 'L (chama)', fontSize: 10 }} />
                      <Line type="monotone" dataKey="mp" name="ṁ_p (kg/s)" stroke="#087EA4" strokeWidth={2.2} dot={false} />
                      <Line type="monotone" dataKey="vol" name="V̇ (m³/s)" stroke="#0A2540" strokeWidth={2.2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* 7. Simplified Risk Analysis */}
            {activeTool.id === 'risk_analysis' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <label className="text-xs text-slate-600 space-y-1 w-56">
                    <span>Critério de risco tolerável [/ano]</span>
                    <input type="number" step="0.0005" min="0.00001" value={riskThreshold} onChange={(e) => setRiskThreshold(Math.max(1e-6, Number(e.target.value) || 0.001))} className={inputCls} />
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setRiskScenarios((prev) => [
                        ...prev,
                        { id: generateId('r'), name: 'Novo cenário', freq: 0.0005, cons: 0.2 },
                      ])
                    }
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#DCE3EC] px-3 py-1.5 text-xs font-medium text-[#0A2540] hover:bg-[#F6F8FB]"
                  >
                    <Plus className="w-3.5 h-3.5" /> Adicionar cenário
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-[#DCE3EC] text-left text-slate-500">
                        <th className="py-2 pr-2">Cenário de incêndio</th>
                        <th className="py-2 pr-2 w-28">Freq. f_i [/ano]</th>
                        <th className="py-2 pr-2 w-28">Conseq. C_i</th>
                        <th className="py-2 pr-2 text-right">Risco R_i</th>
                        <th className="py-2 w-8"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DCE3EC]">
                      {riskScenarios.map((s) => (
                        <tr key={s.id}>
                          <td className="py-1.5 pr-2">
                            <input
                              type="text"
                              value={s.name}
                              onChange={(e) => setRiskScenarios((p) => p.map((x) => (x.id === s.id ? { ...x, name: e.target.value } : x)))}
                              className="w-full rounded border border-[#DCE3EC] px-2 py-1 text-xs"
                            />
                          </td>
                          <td className="py-1.5 pr-2">
                            <input
                              type="number"
                              step="0.0001"
                              min="0"
                              value={s.freq}
                              onChange={(e) => setRiskScenarios((p) => p.map((x) => (x.id === s.id ? { ...x, freq: Number(e.target.value) || 0 } : x)))}
                              className="w-full rounded border border-[#DCE3EC] px-2 py-1 font-mono text-xs tabular-nums"
                            />
                          </td>
                          <td className="py-1.5 pr-2">
                            <input
                              type="number"
                              step="0.05"
                              min="0"
                              value={s.cons}
                              onChange={(e) => setRiskScenarios((p) => p.map((x) => (x.id === s.id ? { ...x, cons: Number(e.target.value) || 0 } : x)))}
                              className="w-full rounded border border-[#DCE3EC] px-2 py-1 font-mono text-xs tabular-nums"
                            />
                          </td>
                          <td className="py-1.5 pr-2 text-right font-mono tabular-nums text-[#0A2540]">
                            {(s.freq * s.cons).toExponential(2)}
                          </td>
                          <td className="py-1.5 text-right">
                            {riskScenarios.length > 1 && (
                              <button type="button" onClick={() => setRiskScenarios((p) => p.filter((x) => x.id !== s.id))} className="text-slate-400 hover:text-rose-600">
                                <Trash2 className="w-3.5 h-3.5 inline" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className={`rounded-lg border p-4 flex flex-wrap items-center justify-between gap-2 ${riskTotal <= riskThreshold ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-rose-200 bg-rose-50 text-rose-900'}`}>
                  <div>
                    <div className="text-xs">Risco agregado R = Σ(f_i × C_i)</div>
                    <div className="font-mono text-2xl font-bold tabular-nums">{riskTotal.toExponential(3)} /ano</div>
                  </div>
                  <div className="text-xs font-semibold flex items-center gap-1.5">
                    {riskTotal <= riskThreshold ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                    {riskTotal <= riskThreshold ? 'Abaixo do limiar tolerável adotado' : 'Acima do limiar — medidas adicionais recomendadas'}
                  </div>
                </div>
              </div>
            )}

            {/* 8. Risk Matrix 5x5 */}
            {activeTool.id === 'risk_matrix' && (
              <div className="space-y-4">
                <p className="text-xs text-slate-600">
                  Clique em qualquer célula da matriz 5×5 para posicionar o cenário de incêndio em análise.
                </p>
                <div className="overflow-x-auto">
                  <div className="min-w-[460px] grid grid-cols-6 gap-1.5 text-center text-xs">
                    <div className="flex items-center justify-center font-semibold text-slate-500">Prob. \ Sev.</div>
                    {['1 · Insignif.', '2 · Menor', '3 · Moderada', '4 · Grave', '5 · Catastr.'].map((s) => (
                      <div key={s} className="py-1.5 font-semibold text-[#0A2540] bg-[#F6F8FB] rounded border border-[#DCE3EC]">{s}</div>
                    ))}
                    {[5, 4, 3, 2, 1].map((p) => (
                      <React.Fragment key={p}>
                        <div className="flex items-center justify-center font-semibold text-[#0A2540] bg-[#F6F8FB] rounded border border-[#DCE3EC] px-2">
                          {p} · {['Rara', 'Improvável', 'Possível', 'Provável', 'Frequente'][p - 1]}
                        </div>
                        {[1, 2, 3, 4, 5].map((s) => {
                          const sc = p * s;
                          const info = classifyRm(sc);
                          const selected = p === rmProb && s === rmSev;
                          return (
                            <button
                              key={`${p}-${s}`}
                              type="button"
                              onClick={() => {
                                setRmProb(p);
                                setRmSev(s);
                              }}
                              className={`h-12 rounded border font-mono font-bold tabular-nums transition-all ${info.bg} ${
                                selected ? 'ring-2 ring-[#0A2540] scale-[1.03]' : 'opacity-85 hover:opacity-100'
                              }`}
                            >
                              {sc}
                            </button>
                          );
                        })}
                      </React.Fragment>
                    ))}
                  </div>
                </div>
                <div className={`rounded-lg border p-4 flex flex-wrap items-center justify-between gap-2 ${classifyRm(rmScore).bg}`}>
                  <div>
                    <div className="text-xs">Posição selecionada: P = {rmProb} · S = {rmSev}</div>
                    <div className="font-display text-lg font-bold">{classifyRm(rmScore).label} (IR = {rmScore}/25)</div>
                  </div>
                  <span className="text-xs max-w-md">
                    {rmScore <= 4
                      ? 'Manter controles de rotina e inspeções periódicas.'
                      : rmScore <= 9
                      ? 'Aplicar princípio ALARP: avaliar mitigação custo-efetiva.'
                      : rmScore <= 15
                      ? 'Redução de risco obrigatória antes da liberação do projeto.'
                      : 'Cenário inaceitável: reprojetar camadas de proteção ativas/passivas.'}
                  </span>
                </div>
              </div>
            )}

            {/* 9. Fault Tree */}
            {activeTool.id === 'fault_tree' && (
              <div className="space-y-5">
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Bomba Elétrica (PFD)</span>
                    <input type="number" step="0.005" min="0" max="1" value={ftPumpA} onChange={(e) => setFtPumpA(Math.min(1, Math.max(0, Number(e.target.value) || 0)))} className={inputCls} />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Bomba Diesel (PFD)</span>
                    <input type="number" step="0.005" min="0" max="1" value={ftPumpB} onChange={(e) => setFtPumpB(Math.min(1, Math.max(0, Number(e.target.value) || 0)))} className={inputCls} />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Válvula fechada</span>
                    <input type="number" step="0.002" min="0" max="1" value={ftValveClosed} onChange={(e) => setFtValveClosed(Math.min(1, Math.max(0, Number(e.target.value) || 0)))} className={inputCls} />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Falta de água</span>
                    <input type="number" step="0.001" min="0" max="1" value={ftWaterOut} onChange={(e) => setFtWaterOut(Math.min(1, Math.max(0, Number(e.target.value) || 0)))} className={inputCls} />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Obstrução de bico</span>
                    <input type="number" step="0.002" min="0" max="1" value={ftHeadBlocked} onChange={(e) => setFtHeadBlocked(Math.min(1, Math.max(0, Number(e.target.value) || 0)))} className={inputCls} />
                  </label>
                </div>

                {/* Clean SVG Fault Tree */}
                <div className="overflow-x-auto rounded-lg border border-[#DCE3EC] bg-[#F8FAFC] p-4">
                  <svg viewBox="0 0 680 260" className="w-full max-w-2xl mx-auto h-auto">
                    {/* Top Event */}
                    <rect x="210" y="10" width="260" height="44" rx="6" fill="#0A2540" />
                    <text x="340" y="29" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="700">FALHA DO SISTEMA SPRINKLER</text>
                    <text x="340" y="45" textAnchor="middle" fill="#00B4D8" fontSize="11" fontFamily="IBM Plex Mono">{(ftTopEvent * 100).toFixed(3)}%</text>
                    {/* Lines */}
                    <line x1="340" y1="54" x2="340" y2="74" stroke="#64748B" strokeWidth="1.5" />
                    <rect x="315" y="74" width="50" height="22" rx="11" fill="#EA580C" />
                    <text x="340" y="89" textAnchor="middle" fill="#FFF" fontSize="10" fontWeight="700">OR</text>
                    <line x1="340" y1="96" x2="210" y2="116" stroke="#64748B" strokeWidth="1.5" />
                    <line x1="340" y1="96" x2="520" y2="116" stroke="#64748B" strokeWidth="1.5" />
                    {/* Intermediate: Supply */}
                    <rect x="105" y="116" width="210" height="38" rx="5" fill="#FFFFFF" stroke="#087EA4" strokeWidth="1.5" />
                    <text x="210" y="133" textAnchor="middle" fill="#0A2540" fontSize="10" fontWeight="600">Falha no Suprimento</text>
                    <text x="210" y="147" textAnchor="middle" fill="#087EA4" fontSize="10" fontFamily="IBM Plex Mono">{(ftSupplyFail * 100).toFixed(3)}%</text>
                    {/* Head blocked */}
                    <rect x="435" y="116" width="170" height="38" rx="5" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1.5" />
                    <text x="520" y="133" textAnchor="middle" fill="#0A2540" fontSize="10" fontWeight="600">Obstrução de bico/ramal</text>
                    <text x="520" y="147" textAnchor="middle" fill="#475569" fontSize="10" fontFamily="IBM Plex Mono">{(ftHeadBlocked * 100).toFixed(2)}%</text>
                    {/* Sub-gate OR */}
                    <line x1="210" y1="154" x2="210" y2="170" stroke="#64748B" strokeWidth="1.5" />
                    <rect x="188" y="170" width="44" height="20" rx="10" fill="#EA580C" />
                    <text x="210" y="184" textAnchor="middle" fill="#FFF" fontSize="9.5" fontWeight="700">OR</text>
                    <line x1="210" y1="190" x2="90" y2="210" stroke="#64748B" strokeWidth="1.5" />
                    <line x1="210" y1="190" x2="210" y2="210" stroke="#64748B" strokeWidth="1.5" />
                    <line x1="210" y1="190" x2="335" y2="210" stroke="#64748B" strokeWidth="1.5" />
                    {/* Pumps AND */}
                    <rect x="15" y="210" width="150" height="38" rx="5" fill="#ECFDF5" stroke="#059669" strokeWidth="1.5" />
                    <text x="90" y="226" textAnchor="middle" fill="#065F46" fontSize="9.5" fontWeight="700">Bombas A AND B</text>
                    <text x="90" y="240" textAnchor="middle" fill="#065F46" fontSize="9.5" fontFamily="IBM Plex Mono">{(ftBothPumps * 100).toFixed(4)}%</text>
                    {/* Valve */}
                    <rect x="175" y="210" width="105" height="38" rx="5" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1.2" />
                    <text x="227" y="226" textAnchor="middle" fill="#0A2540" fontSize="9.5">Válvula fechada</text>
                    <text x="227" y="240" textAnchor="middle" fill="#475569" fontSize="9.5" fontFamily="IBM Plex Mono">{(ftValveClosed * 100).toFixed(2)}%</text>
                    {/* Water */}
                    <rect x="290" y="210" width="105" height="38" rx="5" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1.2" />
                    <text x="342" y="226" textAnchor="middle" fill="#0A2540" fontSize="9.5">Falta de água</text>
                    <text x="342" y="240" textAnchor="middle" fill="#475569" fontSize="9.5" fontFamily="IBM Plex Mono">{(ftWaterOut * 100).toFixed(2)}%</text>
                  </svg>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="rounded-lg border border-[#DCE3EC] bg-[#F6F8FB] p-3.5">
                    <div className="text-xs text-slate-500">Falha simultânea das bombas (AND)</div>
                    <div className="font-mono text-lg font-bold text-emerald-700 tabular-nums">{(ftBothPumps * 100).toFixed(4)}%</div>
                  </div>
                  <div className="rounded-lg border border-[#DCE3EC] bg-[#F6F8FB] p-3.5">
                    <div className="text-xs text-slate-500">Probabilidade de falha global (PFD)</div>
                    <div className="font-mono text-lg font-bold text-[#EA580C] tabular-nums">{(ftTopEvent * 100).toFixed(3)}%</div>
                  </div>
                  <div className="rounded-lg border border-[#DCE3EC] bg-[#F6F8FB] p-3.5">
                    <div className="text-xs text-slate-500">Confiabilidade operacional (1 − PFD)</div>
                    <div className="font-mono text-lg font-bold text-[#087EA4] tabular-nums">{(ftReliability * 100).toFixed(3)}%</div>
                  </div>
                </div>
              </div>
            )}

            {/* 10. Fire Resistance R, E, I */}
            {activeTool.id === 'fire_resistance' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>TRRF requerido [min]</span>
                    <select value={reiTrrf} onChange={(e) => setReiTrrf(Number(e.target.value))} className={inputCls}>
                      {[30, 60, 90, 120, 180, 240].map((v) => <option key={v} value={v}>{v} min</option>)}
                    </select>
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Tempo avaliado [min]</span>
                    <input type="number" min="0" value={reiTestMin} onChange={(e) => setReiTestMin(Number(e.target.value) || 0)} className={inputCls} />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Temp. inicial T₀ [°C]</span>
                    <input type="number" value={reiT0} onChange={(e) => setReiT0(Number(e.target.value) || 20)} className={inputCls} />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>T_média face fria [°C]</span>
                    <input type="number" value={reiTavg} onChange={(e) => setReiTavg(Number(e.target.value) || 0)} className={inputCls} />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>T_máx pontual [°C]</span>
                    <input type="number" value={reiTmax} onChange={(e) => setReiTmax(Number(e.target.value) || 0)} className={inputCls} />
                  </label>
                </div>
                <div className="flex flex-wrap gap-6 text-xs text-[#0A2540]">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={reiLoadOk} onChange={(e) => setReiLoadOk(e.target.checked)} />
                    Capacidade portante mantida sem colapso / deformação excessiva (R)
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={reiFlamesOk} onChange={(e) => setReiFlamesOk(e.target.checked)} />
                    Sem passagem de chamas, fumaça quente ou ignição de chumaço de algodão (E)
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {[
                    { code: 'R', name: 'Estabilidade Estrutural', ok: reiPassR, detail: `Tempo ${reiTestMin} vs ${reiTrrf} min` },
                    { code: 'E', name: 'Estanqueidade', ok: reiPassE, detail: reiFlamesOk ? 'Sem fissuras / chamas' : 'Perda de estanqueidade' },
                    { code: 'I', name: 'Isolamento Térmico', ok: reiPassI, detail: `Limites: ≤ ${reiLimitAvg} °C (méd) · ≤ ${reiLimitMax} °C (máx)` },
                  ].map((c) => (
                    <div key={c.code} className={`rounded-lg border p-4 ${c.ok ? 'border-emerald-200 bg-emerald-50' : 'border-rose-200 bg-rose-50'}`}>
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-2xl font-bold text-[#0A2540]">{c.code}</span>
                        <span className={`text-xs font-semibold ${c.ok ? 'text-emerald-800' : 'text-rose-800'}`}>
                          {c.ok ? 'ATENDE' : 'NÃO ATENDE'}
                        </span>
                      </div>
                      <div className="text-xs font-medium text-[#0A2540] mt-1">{c.name}</div>
                      <div className="text-[11px] text-slate-600 mt-0.5 font-mono">{c.detail}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 11. Thermal properties & mechanical degradation */}
            {activeTool.id === 'thermal_props' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Temperatura θ [°C]</span>
                    <input type="number" min="20" max="1200" step="25" value={tpTempC} onChange={(e) => setTpTempC(Math.min(1200, Math.max(20, Number(e.target.value) || 20)))} className={inputCls} />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Utilização aço μ₀ [0,05–0,9]</span>
                    <input type="number" step="0.05" min="0.05" max="0.9" value={tpMu0} onChange={(e) => setTpMu0(Number(e.target.value) || 0.5)} className={inputCls} />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Madeira β_n [mm/min]</span>
                    <input type="number" step="0.05" min="0.3" max="1.2" value={tpWoodBeta} onChange={(e) => setTpWoodBeta(Number(e.target.value) || 0.65)} className={inputCls} />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Tempo exposição [min]</span>
                    <input type="number" min="5" max="180" value={tpWoodMin} onChange={(e) => setTpWoodMin(Number(e.target.value) || 60)} className={inputCls} />
                  </label>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-lg border border-[#DCE3EC] bg-[#F6F8FB] p-3">
                    <div className="text-xs text-slate-500">Aço k_y,θ / k_E,θ</div>
                    <div className="font-mono text-lg font-bold text-[#0A2540] tabular-nums">{tpKy.toFixed(2)} / {tpKe.toFixed(2)}</div>
                  </div>
                  <div className="rounded-lg border border-[#DCE3EC] bg-[#F6F8FB] p-3">
                    <div className="text-xs text-slate-500">Temp. crítica θ_a,cr</div>
                    <div className="font-mono text-lg font-bold text-[#EA580C] tabular-nums">{tpTcrit.toFixed(0)} °C</div>
                  </div>
                  <div className="rounded-lg border border-[#DCE3EC] bg-[#F6F8FB] p-3">
                    <div className="text-xs text-slate-500">Concreto k_c,θ</div>
                    <div className="font-mono text-lg font-bold text-[#087EA4] tabular-nums">{tpKc.toFixed(2)}</div>
                  </div>
                  <div className="rounded-lg border border-[#DCE3EC] bg-[#F6F8FB] p-3">
                    <div className="text-xs text-slate-500">Carbonização madeira</div>
                    <div className="font-mono text-lg font-bold text-[#0A2540] tabular-nums">{tpCharMm.toFixed(1)} mm</div>
                  </div>
                </div>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={tpSeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#DCE3EC" />
                      <XAxis dataKey="temp" tick={{ fontSize: 11 }} unit=" °C" />
                      <YAxis domain={[0, 1]} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <ReferenceLine x={tpTempC} stroke="#EA580C" strokeDasharray="3 3" />
                      <Line type="monotone" dataKey="ky_aco" name="Aço k_y,θ (EN 1993-1-2)" stroke="#0A2540" strokeWidth={2.2} />
                      <Line type="monotone" dataKey="kE_aco" name="Aço k_E,θ (EN 1993-1-2)" stroke="#087EA4" strokeWidth={2.2} />
                      <Line type="monotone" dataKey="kc_concreto" name="Concreto silicoso k_c,θ" stroke="#EA580C" strokeWidth={2} strokeDasharray="4 3" />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* 12. SFPE People Flow */}
            {activeTool.id === 'people_flow' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Tipo de elemento</span>
                    <select value={pfType} onChange={(e) => setPfType(e.target.value as typeof pfType)} className={inputCls}>
                      {Object.entries(pfParams).map(([k, v]) => (
                        <option key={k} value={k}>{v.label} (k={v.k})</option>
                      ))}
                    </select>
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Densidade D [p/m²] (0,2–3,7)</span>
                    <input type="number" step="0.1" min="0.2" max="3.7" value={pfDensity} onChange={(e) => setPfDensity(Math.min(3.7, Math.max(0.2, Number(e.target.value) || 0.5)))} className={inputCls} />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Largura geométrica W [m]</span>
                    <input type="number" step="0.1" min="0.6" value={pfWidth} onChange={(e) => setPfWidth(Math.max(0.6, Number(e.target.value) || 1))} className={inputCls} />
                  </label>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-lg border border-[#DCE3EC] bg-[#F6F8FB] p-3">
                    <div className="text-xs text-slate-500">Velocidade (v)</div>
                    <div className="font-mono text-lg font-bold text-[#0A2540] tabular-nums">{pfVel.toFixed(2)} m/s</div>
                  </div>
                  <div className="rounded-lg border border-[#DCE3EC] bg-[#F6F8FB] p-3">
                    <div className="text-xs text-slate-500">Fluxo específico (F_s)</div>
                    <div className="font-mono text-lg font-bold text-[#087EA4] tabular-nums">{pfFs.toFixed(2)} p/(s·m)</div>
                  </div>
                  <div className="rounded-lg border border-[#DCE3EC] bg-[#F6F8FB] p-3">
                    <div className="text-xs text-slate-500">Largura efetiva (W_e)</div>
                    <div className="font-mono text-lg font-bold text-[#0A2540] tabular-nums">{pfWe.toFixed(2)} m</div>
                  </div>
                  <div className="rounded-lg border border-[#DCE3EC] bg-[#F6F8FB] p-3">
                    <div className="text-xs text-slate-500">Fluxo calculado (F_c)</div>
                    <div className="font-mono text-lg font-bold text-[#EA580C] tabular-nums">{pfFc.toFixed(2)} p/s</div>
                    <div className="text-[11px] font-mono text-slate-500 tabular-nums">{(pfFc * 60).toFixed(0)} p/min</div>
                  </div>
                </div>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={pfSeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#DCE3EC" />
                      <XAxis dataKey="d" tick={{ fontSize: 11 }} unit=" p/m²" />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Line type="monotone" dataKey="v" name="Velocidade v (m/s)" stroke="#0A2540" strokeWidth={2.2} dot={false} />
                      <Line type="monotone" dataKey="fs" name="Fluxo específico F_s (p/(s·m))" stroke="#EA580C" strokeWidth={2.2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* 13. RSET */}
            {activeTool.id === 'rset' && (
              <div className="space-y-5">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Detecção t_det [s]</span>
                    <input type="number" min="0" value={rsetDet} onChange={(e) => setRsetDet(Math.max(0, Number(e.target.value) || 0))} className={inputCls} />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Alarme t_alarm [s]</span>
                    <input type="number" min="0" value={rsetAlarm} onChange={(e) => setRsetAlarm(Math.max(0, Number(e.target.value) || 0))} className={inputCls} />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Pré-movimento t_pre [s]</span>
                    <input type="number" min="0" value={rsetPre} onChange={(e) => setRsetPre(Math.max(0, Number(e.target.value) || 0))} className={inputCls} />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Deslocamento t_trav [s]</span>
                    <input type="number" min="0" value={rsetTrav} onChange={(e) => setRsetTrav(Math.max(0, Number(e.target.value) || 0))} className={inputCls} />
                  </label>
                </div>
                <div className="rounded-lg border border-[#DCE3EC] bg-[#F6F8FB] p-4 space-y-3">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs font-medium text-slate-600">RSET Total Calculado</span>
                    <span className="font-mono text-2xl font-bold text-[#0A2540] tabular-nums">
                      {rsetTotal} s ({(rsetTotal / 60).toFixed(2)} min)
                    </span>
                  </div>
                  <div className="h-7 w-full flex overflow-hidden rounded border border-[#DCE3EC]">
                    {[
                      { label: 't_det', v: rsetDet, bg: 'bg-[#0A2540]' },
                      { label: 't_alarm', v: rsetAlarm, bg: 'bg-[#087EA4]' },
                      { label: 't_pre', v: rsetPre, bg: 'bg-[#EA580C]' },
                      { label: 't_trav', v: rsetTrav, bg: 'bg-[#00B4D8]' },
                    ].map((seg) => {
                      const pct = rsetTotal > 0 ? (seg.v / rsetTotal) * 100 : 25;
                      return (
                        <div
                          key={seg.label}
                          style={{ width: `${pct}%` }}
                          className={`${seg.bg} flex items-center justify-center text-[10px] font-mono text-white font-semibold overflow-hidden`}
                          title={`${seg.label}: ${seg.v} s (${pct.toFixed(0)}%)`}
                        >
                          {pct > 10 ? `${seg.label} ${seg.v}s` : ''}
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap gap-4 text-xs text-slate-600 font-mono">
                    <span>t_det: {rsetDet}s ({rsetTotal > 0 ? ((rsetDet / rsetTotal) * 100).toFixed(0) : 0}%)</span>
                    <span>t_alarm: {rsetAlarm}s ({rsetTotal > 0 ? ((rsetAlarm / rsetTotal) * 100).toFixed(0) : 0}%)</span>
                    <span>t_pre: {rsetPre}s ({rsetTotal > 0 ? ((rsetPre / rsetTotal) * 100).toFixed(0) : 0}%)</span>
                    <span>t_trav: {rsetTrav}s ({rsetTotal > 0 ? ((rsetTrav / rsetTotal) * 100).toFixed(0) : 0}%)</span>
                  </div>
                </div>
              </div>
            )}

            {/* 14. ASET / RSET */}
            {activeTool.id === 'aset_rset' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>ASET (tempo disponível) [s]</span>
                    <input type="number" min="1" value={arAset} onChange={(e) => setArAset(Math.max(1, Number(e.target.value) || 1))} className={inputCls} />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>RSET (tempo requerido) [s]</span>
                    <input type="number" min="1" value={arRset} onChange={(e) => setArRset(Math.max(1, Number(e.target.value) || 1))} className={inputCls} />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Fator de segurança alvo (FS_req)</span>
                    <input type="number" step="0.1" min="1" max="3" value={arFsReq} onChange={(e) => setArFsReq(Math.max(1, Number(e.target.value) || 1.5))} className={inputCls} />
                  </label>
                </div>
                <div className={`rounded-lg border p-4 flex flex-wrap items-center justify-between gap-3 ${arStatus.cls}`}>
                  <div>
                    <div className="text-xs font-semibold">{arStatus.label}</div>
                    <div className="font-mono text-2xl font-bold tabular-nums mt-0.5">
                      Margem: {arMargin >= 0 ? `+${arMargin}` : arMargin} s · FS = {arFs.toFixed(2)}
                    </div>
                  </div>
                  <div className="text-xs font-mono">
                    ASET mínimo p/ FS {arFsReq.toFixed(1)}: {(arRset * arFsReq).toFixed(0)} s
                  </div>
                </div>
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      layout="vertical"
                      data={[
                        { name: 'RSET requerido', seg: arRset },
                        { name: `FS_req × RSET`, seg: Math.round(arRset * arFsReq) },
                        { name: 'ASET disponível', seg: arAset },
                      ]}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#DCE3EC" />
                      <XAxis type="number" unit=" s" tick={{ fontSize: 11 }} />
                      <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(v) => `${v} s`} />
                      <Bar dataKey="seg" fill="#087EA4" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* 15. 2D Evacuation Canvas */}
            {activeTool.id === 'evac_sim' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Ocupantes (20–150)</span>
                    <input type="number" min="20" max="150" value={evOcc} onChange={(e) => setEvOcc(Math.min(150, Math.max(20, Number(e.target.value) || 60)))} className={inputCls} />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Número de saídas</span>
                    <select value={evExitCount} onChange={(e) => setEvExitCount(Number(e.target.value) as 1 | 2)} className={inputCls}>
                      <option value={1}>1 saída central</option>
                      <option value={2}>2 saídas distribuídas</option>
                    </select>
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Largura da saída [m]</span>
                    <input type="number" step="0.1" min="0.8" max="2.4" value={evExitW} onChange={(e) => setEvExitW(Math.min(2.4, Math.max(0.8, Number(e.target.value) || 1.2)))} className={inputCls} />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Pré-movimento médio [s]</span>
                    <input type="number" min="0" max="60" value={evPreMean} onChange={(e) => setEvPreMean(Math.min(60, Math.max(0, Number(e.target.value) || 0)))} className={inputCls} />
                  </label>
                </div>
                {evExitCount === 2 && (
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-[#0A2540] cursor-pointer">
                    <input type="checkbox" checked={evBlocked} onChange={(e) => setEvBlocked(e.target.checked)} />
                    Simular bloqueio da Saída 2 por fumaça/chamas
                  </label>
                )}
                <EvacuationCanvas
                  occupants={evOcc}
                  exitCount={evExitCount}
                  exitWidthM={evExitW}
                  exit2Blocked={evBlocked}
                  preMoveMeanSec={evPreMean}
                  onSnapshot={setEvSnap}
                />
              </div>
            )}

            {/* 16. FDS / CSV Scenario Viewer */}
            {activeTool.id === 'scenario_viewer' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#DCE3EC] bg-[#F6F8FB] px-4 py-3">
                  <div className="flex items-center gap-2 text-xs text-[#0A2540]">
                    <FileSpreadsheet className="w-4 h-4 text-[#087EA4]" />
                    <span className="font-medium">{csvName}</span>
                    <span className="text-slate-500 font-mono">({csvData.length} linhas)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input ref={csvInputRef} type="file" accept=".csv,.txt" onChange={handleCsvUpload} className="hidden" />
                    <button
                      type="button"
                      onClick={() => csvInputRef.current?.click()}
                      className="rounded-md bg-[#0A2540] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#103558]"
                    >
                      Importar CSV local
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCsvData(DEFAULT_CSV_SERIES);
                        setCsvName('compartimento_6x5x4_1500kW.csv (didático)');
                        setCsvError(null);
                      }}
                      className="rounded-md border border-[#DCE3EC] bg-white px-2.5 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                    >
                      Restaurar padrão
                    </button>
                  </div>
                </div>
                {csvError && <p className="text-xs text-rose-700">{csvError}</p>}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-lg border border-[#DCE3EC] bg-[#F6F8FB] p-3">
                    <div className="text-xs text-slate-500">ASET Visibilidade (&lt; 10 m)</div>
                    <div className="font-mono text-lg font-bold text-[#EA580C] tabular-nums">{csvAsetVis !== null ? `${csvAsetVis} s` : 'OK'}</div>
                  </div>
                  <div className="rounded-lg border border-[#DCE3EC] bg-[#F6F8FB] p-3">
                    <div className="text-xs text-slate-500">ASET Temp (&gt; 60 °C)</div>
                    <div className="font-mono text-lg font-bold text-[#0A2540] tabular-nums">{csvAsetTemp !== null ? `${csvAsetTemp} s` : 'OK'}</div>
                  </div>
                  <div className="rounded-lg border border-[#DCE3EC] bg-[#F6F8FB] p-3">
                    <div className="text-xs text-slate-500">ASET Interface (&lt; 2,0 m)</div>
                    <div className="font-mono text-lg font-bold text-[#087EA4] tabular-nums">{csvAsetLayer !== null ? `${csvAsetLayer} s` : 'OK'}</div>
                  </div>
                  <div className="rounded-lg border border-[#DCE3EC] bg-[#F6F8FB] p-3">
                    <div className="text-xs text-slate-500">ASET Crítico Global</div>
                    <div className="font-mono text-lg font-bold text-rose-700 tabular-nums">{csvAsetCritical !== null ? `${csvAsetCritical} s` : 'N/A'}</div>
                  </div>
                </div>
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                  <div className="h-60 rounded border border-[#DCE3EC] p-2">
                    <div className="text-xs font-semibold text-[#0A2540] px-2 mb-1">HRR (kW) &amp; Temperatura (°C)</div>
                    <ResponsiveContainer width="100%" height="90%">
                      <LineChart data={csvData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#DCE3EC" />
                        <XAxis dataKey="t" tick={{ fontSize: 10 }} unit="s" />
                        <YAxis tick={{ fontSize: 10 }} />
                        <Tooltip />
                        <Legend wrapperStyle={{ fontSize: 10 }} />
                        <Line type="monotone" dataKey="hrr" name="HRR (kW)" stroke="#EA580C" strokeWidth={2} dot={false} />
                        <Line type="monotone" dataKey="temp" name="Temp (°C)" stroke="#0A2540" strokeWidth={2} dot={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="h-60 rounded border border-[#DCE3EC] p-2">
                    <div className="text-xs font-semibold text-[#0A2540] px-2 mb-1">Visibilidade (m) &amp; Altura da Camada (m)</div>
                    <ResponsiveContainer width="100%" height="90%">
                      <LineChart data={csvData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#DCE3EC" />
                        <XAxis dataKey="t" tick={{ fontSize: 10 }} unit="s" />
                        <YAxis tick={{ fontSize: 10 }} />
                        <Tooltip />
                        <Legend wrapperStyle={{ fontSize: 10 }} />
                        <ReferenceLine y={10} stroke="#EA580C" strokeDasharray="3 3" label={{ value: '10 m', fontSize: 9 }} />
                        <Line type="monotone" dataKey="vis" name="Visibilidade (m)" stroke="#087EA4" strokeWidth={2} dot={false} />
                        <Line type="monotone" dataKey="layer" name="Camada livre (m)" stroke="#059669" strokeWidth={2} dot={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            )}

            {/* 17. Protection comparison */}
            {activeTool.id === 'protection_compare' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  {(
                    [
                      ['vida', 'Seg. à Vida'],
                      ['conf', 'Confiabilidade'],
                      ['custo', 'Custo-benefício'],
                      ['arq', 'Flex. Arq.'],
                      ['manut', 'Manutenção'],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="text-xs text-slate-600 space-y-1">
                      <span>Peso: {label}</span>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={pcWeights[key]}
                        onChange={(e) => setPcWeights((w) => ({ ...w, [key]: Math.max(0, Number(e.target.value) || 0) }))}
                        className={inputCls}
                      />
                    </label>
                  ))}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-[#DCE3EC] text-left text-slate-500">
                        <th className="py-2 pr-2">Alternativa</th>
                        <th className="py-2 px-1 text-center">Vida</th>
                        <th className="py-2 px-1 text-center">Conf.</th>
                        <th className="py-2 px-1 text-center">Custo</th>
                        <th className="py-2 px-1 text-center">Arq.</th>
                        <th className="py-2 px-1 text-center">Manut.</th>
                        <th className="py-2 pl-2 text-right font-semibold text-[#0A2540]">Score</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DCE3EC]">
                      {pcOptions.map((opt, idx) => (
                        <tr key={opt.name}>
                          <td className="py-1.5 pr-2 font-medium text-[#0A2540]">{opt.name}</td>
                          {(['vida', 'conf', 'custo', 'arq', 'manut'] as const).map((k) => (
                            <td key={k} className="py-1.5 px-1 text-center">
                              <input
                                type="number"
                                step="0.2"
                                min="0"
                                max="10"
                                value={opt[k]}
                                onChange={(e) => {
                                  const v = Math.min(10, Math.max(0, Number(e.target.value) || 0));
                                  setPcOptions((prev) => prev.map((x, i) => (i === idx ? { ...x, [k]: v } : x)));
                                }}
                                className="w-14 rounded border border-[#DCE3EC] px-1 py-0.5 text-center font-mono tabular-nums"
                              />
                            </td>
                          ))}
                          <td className="py-1.5 pl-2 text-right font-mono font-bold text-[#087EA4] tabular-nums">
                            {pcRanked[idx].score.toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="h-60">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={pcRanked}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#DCE3EC" />
                      <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                      <YAxis domain={[0, 10]} tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(v) => `${v} / 10`} />
                      <Bar dataKey="score" name="Pontuação ponderada" fill="#0A2540" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* 18. Sensitivity Tornado */}
            {activeTool.id === 'sensitivity' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>ASET nominal [s]</span>
                    <input type="number" min="60" value={sensAsetBase} onChange={(e) => setSensAsetBase(Number(e.target.value) || 60)} className={inputCls} />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>t_pre nominal [s]</span>
                    <input type="number" min="10" value={sensTpreBase} onChange={(e) => setSensTpreBase(Number(e.target.value) || 10)} className={inputCls} />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>População N</span>
                    <input type="number" min="10" value={sensPopBase} onChange={(e) => setSensPopBase(Number(e.target.value) || 10)} className={inputCls} />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Largura W_e [m]</span>
                    <input type="number" step="0.1" min="0.5" value={sensDoorWeBase} onChange={(e) => setSensDoorWeBase(Math.max(0.5, Number(e.target.value) || 0.5))} className={inputCls} />
                  </label>
                  <label className="text-xs text-slate-600 space-y-1">
                    <span>Variação (±%)</span>
                    <input type="number" min="5" max="50" step="5" value={sensVarPct} onChange={(e) => setSensVarPct(Math.min(50, Math.max(5, Number(e.target.value) || 20)))} className={inputCls} />
                  </label>
                </div>
                <div className="rounded-lg border border-[#DCE3EC] bg-[#F6F8FB] p-3.5 flex items-center justify-between">
                  <span className="text-xs text-slate-600">Margem nominal (ASET − RSET)</span>
                  <span className={`font-mono text-xl font-bold tabular-nums ${sensBaseMargin >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {sensBaseMargin >= 0 ? `+${sensBaseMargin.toFixed(1)}` : sensBaseMargin.toFixed(1)} s
                  </span>
                </div>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart layout="vertical" data={sensTornado}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#DCE3EC" />
                      <XAxis type="number" unit=" s" tick={{ fontSize: 11 }} />
                      <YAxis type="category" dataKey="param" width={190} tick={{ fontSize: 10 }} />
                      <Tooltip formatter={(v) => `${Number(v) > 0 ? '+' : ''}${v} s sobre a margem`} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <ReferenceLine x={0} stroke="#0A2540" />
                      <Bar dataKey="low" name={`Caso desfavorável (±${sensVarPct}%)`} fill="#EA580C" />
                      <Bar dataKey="high" name={`Caso favorável (±${sensVarPct}%)`} fill="#087EA4" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>

          {/* Governing equations, assumptions, limitations, disclaimer */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-lg border border-[#DCE3EC] bg-white p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#0A2540]">
                <Calculator className="w-4 h-4 text-[#087EA4]" />
                Equações governantes e hipóteses
              </div>
              <div className="rounded bg-[#F6F8FB] border border-[#DCE3EC] p-3 space-y-1 font-mono text-xs text-[#0A2540]">
                {activeTool.equations.map((eq) => (
                  <div key={eq}>{eq}</div>
                ))}
              </div>
              <ul className="list-disc pl-5 text-xs text-slate-600 space-y-1">
                {activeTool.assumptions.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-lg border border-[#DCE3EC] bg-white p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#0A2540]">
                <ShieldCheck className="w-4 h-4 text-[#EA580C]" />
                Limitações e referências
              </div>
              <ul className="list-disc pl-5 text-xs text-slate-600 space-y-1">
                {activeTool.limitations.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
              <div className="pt-2 border-t border-[#DCE3EC] text-[11px] text-slate-500 space-y-0.5">
                {activeTool.references.map((r) => (
                  <div key={r}>• {r}</div>
                ))}
              </div>
            </div>
          </div>

          {/* Mandatory Non-Substitution Disclaimer */}
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <span>
              <strong>Aviso técnico obrigatório:</strong> As ferramentas do EPCID Engineering Lab possuem finalidade exclusivamente didática e exploratória. Não substituem softwares validados de CFD/FEA/evacuação (FDS, FireFOAM, SAFIR, Pathfinder), ensaios laboratoriais normalizados nem projeto executivo assinado por profissional legalmente habilitado.
            </span>
          </div>
        </section>
      </div>

      {/* Unused icon reference guard */}
      <span className="hidden" aria-hidden="true">
        <Flame /> <Users />
      </span>
    </div>
  );
};
