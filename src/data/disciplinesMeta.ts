import { EPCID_IMAGES } from './assets';
import type { CourseModule, Discipline } from '../types/epcid';

const NOW = '2026-12-08T12:00:00.000Z';

export const SEED_DISCIPLINES: Discipline[] = [
  {
    id: 'disc-01',
    code: 'EPCID-01',
    order: 1,
    title: 'Fenômenos de Transporte',
    shortTitle: 'Fenômenos de Transporte',
    hours: 40,
    professor: 'Prof. Sérgio Baptista de Araújo / Corpo Docente SCIE',
    imageUrl: EPCID_IMAGES.ceilingJetSlice,
    imageCaption: 'FIG-EPCID-08 · Corte vertical CFD de pluma convectiva e jato de teto (ceiling jet) sob laje.',
    summary:
      'Leis de conservação de massa, quantidade de movimento e energia; condução, convecção e radiação térmica aplicadas ao escoamento de fumaça, gases aquecidos e ventilação em incêndios.',
    ementa:
      'Fundamentos dos fenômenos de transporte aplicados à Engenharia de Segurança Contra Incêndio. Equações governantes de conservação de massa, quantidade de movimento (Navier-Stokes) e energia. Mecanismos de transferência de calor: condução (Fourier), convecção (Newton) e radiação térmica (Stefan-Boltzmann). Mecânica dos fluidos, propriedades termofísicas de gases aquecidos, empuxo térmico, plumas e jatos de teto. Estratificação térmica, transporte de fumaça e aplicações em sistemas de ventilação e controle de fumaça.',
    generalObjective:
      'Capacitar o engenheiro a formular, quantificar e interpretar os processos físicos de transferência de calor, massa e quantidade de movimento que governam o desenvolvimento de incêndios e a movimentação da fumaça.',
    specificObjectives: [
      'Aplicar as leis de conservação em volumes de controle para estimar balanços térmicos e mássicos em compartimentos.',
      'Calcular fluxos de calor por condução em regime permanente e transiente, convecção natural/forçada e radiação térmica.',
      'Analisar o efeito da temperatura sobre a densidade, viscosidade e empuxo de gases de combustão.',
      'Quantificar vazões de fumaça em plumas axissimétricas e camadas térmicas para ventilação natural e mecânica.',
    ],
    competencies: [
      'Modelagem analítica de transferência de calor em barreiras e elementos construtivos.',
      'Dimensionamento conceitual de fluxos de gases e empuxo em rotas de fuga e átrios.',
      'Leitura crítica de resultados termohidráulicos de simulações computacionais.',
    ],
    syllabus: [
      'Fundamentos dos fenômenos de transporte e análise dimensional',
      'Conservação de massa, quantidade de movimento e energia',
      'Transferência de calor por condução (Lei de Fourier e difusividade térmica)',
      'Transferência de calor por convecção natural e forçada (Nusselt, Grashof, Reynolds)',
      'Transferência de calor por radiação térmica (Stefan-Boltzmann, emissividade, fator de forma)',
      'Escoamento de fluidos, propriedades dos gases e aproximação dos gases ideais',
      'Transporte de fumaça, empuxo térmico e camadas estratificadas',
      'Aplicações em ventilação natural, mecânica e controle de fumaça',
    ],
    caseStudyTitle: 'Transferência de calor em compartimento industrial e dimensionamento de exaustão de camada quente',
    caseStudySummary:
      'Análise de um galpão de armazenagem com pé-direito de 10 m submetido a um foco de incêndio de 4,0 MW convectivo, avaliando a taxa de arrastamento de ar pela pluma, a temperatura média da camada superior e o fluxo radiante incidente sobre uma divisória adjacente.',
    caseStudyAnalysis: [
      'Identificação do volume de controle na camada superior e balanço de massa entre pluma ascendente e exaustores de cobertura.',
      'Avaliação do fluxo de calor radiante a partir de gases quentes a 550 °C (emissividade efetiva estimada em 0,85) sobre alvo a 25 °C.',
      'Verificação da condução unidimensional através de parede de concreto de 150 mm para avaliação preliminar de isolamento térmico.',
      'Comparação entre ventilação natural por diferença de densidades (efeito chaminé) e exaustão mecânica controlada.',
    ],
    recommendedSimulators: ['heat_transfer', 'smoke_plume', 'hrr'],
    updatedAt: NOW,
  },
  {
    id: 'disc-02',
    code: 'EPCID-02',
    order: 2,
    title: 'Fundamentos da Combustão',
    shortTitle: 'Fundamentos da Combustão',
    hours: 40,
    professor: 'Prof. Sérgio Baptista de Araújo / Corpo Docente SCIE',
    imageUrl: EPCID_IMAGES.flameOpticalUv,
    imageCaption: 'FIG-EPCID-07 · Diagnóstico óptico UV da frente de chama laminar e zona de reação química.',
    summary:
      'Química e cinética da combustão, estequiometria, limites de inflamabilidade, pirólise, poder calorífico, explosões/deflagrações, taxa de liberação de calor (HRR) e carga de incêndio.',
    ementa:
      'Química da combustão e reações de oxirredução. Combustíveis sólidos, líquidos e gasosos; comburentes. Estequiometria, razão de equivalência, combustão completa e incompleta (geração de CO e fuligem). Limites inferior e superior de inflamabilidade (LII/LSI). Ponto de fulgor, ponto de combustão e temperatura de autoignição. Calor de combustão, poder calorífico superior e inferior (PCS/PCI) e eficiência de combustão. Cinética química, pirólise de sólidos e propagação de chamas pré-misturadas e difusivas. Combustão em ambientes confinados, deflagrações e explosões. Taxa de liberação de calor (HRR) e carga de incêndio específica.',
    generalObjective:
      'Fornecer base físico-química sólida para quantificar energia liberada, consumo de oxigênio, geração de espécies tóxicas e severidade energética de combustíveis em cenários de incêndio.',
    specificObjectives: [
      'Balancear reações de combustão e calcular demanda estequiométrica de oxigênio e razão de equivalência.',
      'Avaliar riscos de ignição utilizando ponto de fulgor, LII/LSI e temperatura de autoignição.',
      'Quantificar a taxa de liberação de calor (HRR) por perda de massa e pelo princípio da calorimetria de consumo de oxigênio.',
      'Determinar cargas de incêndio específicas para diferentes ocupações e misturas de materiais.',
    ],
    competencies: [
      'Cálculo quantitativo de HRR, energia total e curvas de queima para projetos PBD.',
      'Análise de perigos de atmosferas inflamáveis e combustão incompleta.',
      'Especificação de parâmetros de combustão em modelos computacionais.',
    ],
    syllabus: [
      'Química da combustão, combustíveis e comburentes',
      'Estequiometria, razão de equivalência e combustão completa vs. incompleta',
      'Limites de inflamabilidade, ponto de fulgor e temperatura de ignição',
      'Calor de combustão, poder calorífico (PCS/PCI) e calorimetria por consumo de O2',
      'Cinética química, Lei de Arrhenius e pirólise térmica',
      'Propagação de chamas difusivas e pré-misturadas',
      'Combustão confinada, deflagrações, detonações e explosões',
      'Taxa de liberação de calor (HRR) e carga de incêndio específica',
    ],
    caseStudyTitle: 'Derramamento confinado de n-heptano em bacia de contenção e cálculo de HRR de projeto',
    caseStudySummary:
      'Estimativa da taxa de liberação de calor, consumo de oxigênio e duração da queima de um derramamento de n-heptano (C7H16) em dique industrial de 12 m², comparando queima ao ar livre com restrição parcial de ventilação.',
    caseStudyAnalysis: [
      'Determinação da taxa de queima mássica por unidade de área em regime de poça opticamente espessa (referência SFPE/Babrauskas).',
      'Aplicação da eficiência de combustão (χ) e do calor efetivo de combustão do hidrocarboneto.',
      'Avaliação do balanço estequiométrico: 1 mol de C7H16 consome 11 mols de O2 em combustão completa.',
      'Cálculo da massa mínima de ar necessária para manter razão de equivalência φ < 1 e prevenir elevada emissão de CO.',
    ],
    recommendedSimulators: ['hrr', 'fire_load', 't_squared'],
    updatedAt: NOW,
  },
  {
    id: 'disc-03',
    code: 'EPCID-03',
    order: 3,
    title: 'Ciência do Fogo',
    shortTitle: 'Ciência do Fogo',
    hours: 40,
    professor: 'Prof. Sérgio Baptista de Araújo / Corpo Docente SCIE',
    imageUrl: EPCID_IMAGES.compartmentFire,
    imageCaption: 'FIG-EPCID-02 · Dinâmica de incêndio compartimentado e transição térmica.',
    summary:
      'Desenvolvimento de incêndios compartimentados, flashover, backdraft, regimes controlados por ventilação e combustível, toxicidade e tenabilidade, grandes volumes e túneis.',
    ementa:
      'Conceitos fundamentais da ciência do fogo. Fases do desenvolvimento de incêndios: ignição, crescimento, flashover, incêndio plenamente desenvolvido e decaimento. Fenômenos extremos: flashover, rollover e backdraft. Regimes de queima controlados pelo combustível e pela ventilação (fator de ventilação de Kawagoe). Propagação de calor e chamas em superfícies e fachadas. Produção, movimentação e visibilidade da fumaça. Gases tóxicos (CO, HCN, CO2, gases ácidos), FED e critérios de tenabilidade humana. Tipologias: edificações, plantas industriais, grandes volumes e túneis. Interação com sistemas de proteção ativa e passiva.',
    generalObjective:
      'Compreender a fenomenologia completa dos incêndios reais em compartimentos e espaços complexos, correlacionando severidade térmica, toxicidade e eficácia das medidas de proteção.',
    specificObjectives: [
      'Identificar as condições críticas para ocorrência de flashover (temperatura ~500–600 °C e fluxo ~15–20 kW/m² no piso).',
      'Distinguir regimes de combustão controlados pelo combustível e pela ventilação.',
      'Estimar limites de tenabilidade considerando temperatura, radiação, visibilidade óptica e gases tóxicos.',
      'Reconhecer particularidades de incêndios em edifícios altos, indústrias, átrios e túneis.',
    ],
    competencies: [
      'Diagnóstico fenomenológico de cenários de incêndio e investigação de eventos extremos.',
      'Definição de limites de tenabilidade para determinação do ASET.',
      'Integração conceitual entre proteção passiva (compartimentação) e ativa (detecção/supressão).',
    ],
    syllabus: [
      'Conceitos fundamentais e estágios de desenvolvimento do incêndio',
      'Incêndios compartimentados e correlações clássicas (MQH, Thomas)',
      'Flashover, rollover e backdraft: mecanismos e sinais precursores',
      'Regimes controlados pela ventilação e pelo combustível',
      'Propagação superficial de chamas e propagação vertical',
      'Produção e movimentação da fumaça, visibilidade e coeficiente de extinção',
      'Gases tóxicos, dose efetiva fracionária (FED) e tenabilidade',
      'Incêndios em edificações, indústrias, grandes volumes e túneis; proteção ativa e passiva',
    ],
    caseStudyTitle: 'Análise de flashover e tenabilidade em sala comercial compartimentada',
    caseStudySummary:
      'Avaliação do HRR mínimo para flashover segundo a correlação de Thomas em um compartimento de 5 m × 6 m × 4 m com uma porta aberta (2,0 m × 1,0 m), verificando o impacto do fechamento da abertura e da atuação precoce de sprinkler.',
    caseStudyAnalysis: [
      'Cálculo da área de abertura (A_o = 2,0 m²), altura (H_o = 2,0 m) e fator de ventilação A_o·√H_o ≈ 2,83 m^(5/2).',
      'Estimativa da área total interna de superfícies (A_T) descontada a abertura.',
      'Aplicação da correlação de Thomas: Q_fo = 7,8·A_T + 378·A_o·√H_o (kW) — hipótese didática para compartimentos convencionais.',
      'Análise do tempo para perda de tenabilidade (camada quente abaixo de 2,0 m ou visibilidade < 10 m) versus atuação de detecção.',
    ],
    recommendedSimulators: ['t_squared', 'smoke_plume', 'aset_rset'],
    updatedAt: NOW,
  },
  {
    id: 'disc-04',
    code: 'EPCID-04',
    order: 4,
    title: 'Projeto Baseado em Desempenho (PBD): Fundamentos e Metodologia',
    shortTitle: 'Projeto Baseado em Desempenho',
    hours: 40,
    professor: 'Prof. Sérgio Baptista de Araújo',
    imageUrl: EPCID_IMAGES.heroCfd,
    imageCaption: 'FIG-EPCID-01 · Simulação de átrio multipavimento para validação de solução alternativa em PBD.',
    summary:
      'Abordagem prescritiva vs. desempenho, metodologia SFPE/ISO 23932, cenários de incêndio de projeto, integração ASET/RSET, ferramentas de modelagem, Fire Engineering Brief (FEB) e aprovação perante AHJ.',
    ementa:
      'Unidade 1 – Fundamentos da Engenharia Baseada em Desempenho (8h): conceitos, evolução histórica, prescritivo vs. desempenho, objetivos de segurança, critérios de desempenho, perigos, vulnerabilidades e referências NFPA, ISO, EN, BS e SFPE. Unidade 2 – Metodologia de desenvolvimento de PBD (10h): escopo, caracterização da edificação e ocupação, Design Fire Scenarios, HRR, cargas de incêndio, propagação, evacuação, ASET/RSET, critérios de aceitação, incertezas e margens. Unidade 3 – Ferramentas de engenharia e modelagem (12h): CFD, FDS, Smokeview, Pathfinder, integração fogo-evacuação, sprinklers, watermist, controle de fumaça, verificação e validação. Unidade 4 – Documentação técnica e aprovação (10h): Fire Engineering Brief (FEB), soluções alternativas, memoriais, equivalência de segurança, AHJ e estudo de caso completo.',
    generalObjective:
      'Dominar o ciclo completo de concepção, modelagem, documentação e defesa técnica de Projetos Baseados em Desempenho (PBD) segundo as melhores práticas internacionais.',
    specificObjectives: [
      'Contrastar requisitos prescritivos com objetivos e critérios quantitativos de desempenho.',
      'Estruturar Design Fire Scenarios representativos e defensáveis para edificações complexas.',
      'Integrar análises de incêndio (ASET) e evacuação (RSET) com tratamento explícito de incertezas.',
      'Elaborar um Fire Engineering Brief (FEB) e dossiê de equivalência para submissão à AHJ.',
    ],
    competencies: [
      'Condução de reuniões de alinhamento qualitativo (FEB) com projetistas, proprietário e AHJ.',
      'Seleção de soluções de engenharia trial designs e análise comparativa de alternativas.',
      'Redação de relatórios de engenharia de incêndio auditáveis e rastreáveis.',
    ],
    syllabus: [
      'Unidade 1 (8h): Fundamentos do PBD, prescritivo vs. desempenho, NFPA, ISO, EN, BS e SFPE',
      'Unidade 2 (10h): Metodologia PBD, Design Fire Scenarios, HRR, ASET/RSET, incertezas e margens',
      'Unidade 3 (12h): Ferramentas de modelagem (FDS, Smokeview, Pathfinder), proteção ativa/passiva, V&V',
      'Unidade 4 (10h): Fire Engineering Brief (FEB), soluções alternativas, memoriais e aprovação AHJ',
    ],
    caseStudyTitle: 'Equivalência de segurança em centro de convenções com distância máxima de caminhamento ampliada',
    caseStudySummary:
      'Solução alternativa para um pavilhão de exposições de grande pé-direito (14 m) onde a arquitetura excede a distância máxima prescritiva de saída em 18 m, compensada por detecção por aspiração, exaustão mecânica dimensionada, sprinklers de resposta rápida e alarme por voz.',
    caseStudyAnalysis: [
      'Elaboração do FEB com stakeholders e definição dos critérios de aceitação: T < 60 °C a 2,0 m, visibilidade ≥ 10 m, radiação < 2,5 kW/m².',
      'Seleção de 4 cenários de incêndio de projeto (incluindo cenário de falha simples de sprinkler para teste de robustez).',
      'Avaliação determinística ASET (640 s via CFD) vs. RSET (345 s via evacuação), resultando em margem de segurança de 295 s (fator 1,85).',
      'Verificação de requisitos de comissionamento, manutenção contínua e restrições operacionais no manual da edificação.',
    ],
    recommendedSimulators: ['aset_rset', 'protection_compare', 'sensitivity', 't_squared'],
    updatedAt: NOW,
  },
  {
    id: 'disc-05',
    code: 'EPCID-05',
    order: 5,
    title: 'Análise de Risco, Resistência e Reação ao Fogo',
    shortTitle: 'Risco, Resistência e Reação',
    hours: 40,
    professor: 'Prof. Sérgio Baptista de Araújo / Corpo Docente SCIE',
    imageUrl: EPCID_IMAGES.smokePlume3d,
    imageCaption: 'FIG-EPCID-09 · Simulação CFD 3D de fração volumétrica de fumaça para avaliação de risco e ASET.',
    summary:
      'Avaliação de risco SFPE/NFPA 551, matrizes de risco, ALARP, árvores de falhas e eventos, reação ao fogo (ISO 5660-1, EN 13501-1) e resistência ao fogo (R, E, I; ISO 834-1; NBR 14432).',
    ementa:
      'Unidade 1 – Fundamentos da avaliação de risco: metodologia SFPE, identificação de perigos, frequência e consequências, tolerabilidade, análises qualitativa, semiquantitativa e quantitativa. Unidade 2 – Técnicas de quantificação: árvores de eventos (ETA), árvores de falhas (FTA), matrizes de risco, princípio ALARP, confiabilidade de sistemas, incertezas e sensibilidade. Unidade 3 – Reação ao fogo: ignição, inflamabilidade, propagação superficial de chama, HRR, produção de fumaça, calorímetro de cone (ISO 5660-1), Euroclasses (EN 13501-1) e classificação de materiais. Unidade 4 – Resistência ao fogo: estabilidade (R), estanqueidade (E) e isolamento térmico (I); ISO 834-1, EN 1363-1, EN 13501-2, ABNT NBR 14432, ensaios, instrumentação e interpretação.',
    generalObjective:
      'Habilitar o profissional a quantificar riscos de incêndio e interpretar corretamente ensaios e classificações de reação e resistência ao fogo de materiais e sistemas construtivos.',
    specificObjectives: [
      'Estruturar matrizes de risco, árvores de falhas (AND/OR) e árvores de eventos com taxas de falha realistas.',
      'Aplicar o princípio ALARP na tomada de decisão sobre investimentos em proteção.',
      'Interpretar curvas de calorímetro de cone (ISO 5660-1) e diferenciar reação de resistência ao fogo.',
      'Avaliar laudos de resistência ao fogo segundo os critérios R (estabilidade), E (estanqueidade) e I (isolamento).',
    ],
    competencies: [
      'Execução de avaliações de risco qualitativas, semiquantitativas e quantitativas.',
      'Auditoria técnica de especificações de revestimentos (CMAR) e elementos corta-fogo.',
      'Análise de confiabilidade de barreiras de proteção em sistemas complexos.',
    ],
    syllabus: [
      'Unidade 1: Fundamentos da avaliação de risco (metodologia SFPE, perigos, tolerabilidade)',
      'Unidade 2: Árvores de eventos, árvores de falhas, matrizes de risco, ALARP e sensibilidade',
      'Unidade 3: Reação ao fogo, calorímetro de cone (ISO 5660-1) e classificação EN 13501-1',
      'Unidade 4: Resistência ao fogo (R, E, I), ISO 834-1, EN 1363-1, EN 13501-2 e ABNT NBR 14432',
    ],
    caseStudyTitle: 'Árvore de falhas de supressão automática e classificação de vedação corta-fogo em hospital',
    caseStudySummary:
      'Avaliação probabilística da falha sob demanda de um conjunto bomba principal elétrica + bomba reserva diesel + válvula de controle, combinada à análise de ensaio de parede drywall EI 90.',
    caseStudyAnalysis: [
      'Construção da árvore de falhas combinando eventos independentes em porta AND (bombas redundantes) e porta OR (válvula principal fechada indevidamente).',
      'Demonstração de que a falha humana de válvula fechada sem supervisão domina a probabilidade do evento de topo.',
      'Interpretação das leituras de termopares na face não exposta do ensaio ISO 834-1: ΔT médio ≤ 140 °C e ΔT máximo pontual ≤ 180 °C (critério I).',
      'Posicionamento do risco residual na matriz 5×5 antes e após a implantação de monitoramento eletrônico das válvulas.',
    ],
    recommendedSimulators: ['risk_analysis', 'risk_matrix', 'fault_tree', 'fire_resistance'],
    updatedAt: NOW,
  },
  {
    id: 'disc-06',
    code: 'EPCID-06',
    order: 6,
    title: 'Modelagem Computacional de Incêndio e Fumaça (CFD) com Ferramentas Open-Source',
    shortTitle: 'Modelagem CFD Open-Source',
    hours: 40,
    professor: 'Prof. Sérgio Baptista de Araújo / Corpo Docente SCIE',
    imageUrl: EPCID_IMAGES.cfdTunnelMesh,
    imageCaption: 'FIG-EPCID-03 · Malha cartesiana de volumes finitos e planos de corte de velocidade em túnel.',
    summary:
      'Dinâmica dos fluidos computacional, discretização, malhas, LES vs. RANS, FDS, Smokeview, OpenFOAM/FireFOAM, ParaView, pós-processamento em Python e validação experimental.',
    ementa:
      'Unidade 1 – Fundamentos da dinâmica do fogo e fumaça: combustão, pirólise, propagação, radiação e equações de conservação. Unidade 2 – Fundamentos CFD: discretização espacial e temporal, método dos volumes finitos, qualidade e sensibilidade de malha (D*/δx), condições de contorno, turbulência LES e RANS, modelos de combustão e radiação. Unidade 3 – Ferramentas Open-Source: FDS (NIST), Smokeview, OpenFOAM, FireFOAM, instalação, estrutura de arquivos de entrada (.fds), geometria, geração de malhas, ParaView e análise de dados em Python. Unidade 4 – Aplicações e validação: ambientes fechados e abertos, detecção, exaustão, túneis, edifícios altos, grandes volumes, validação experimental e relatórios técnicos.',
    generalObjective:
      'Capacitar o engenheiro a configurar, auditar, interpretar e documentar simulações CFD de incêndio e fumaça utilizando softwares abertos validados, com rigor numérico e físico.',
    specificObjectives: [
      'Avaliar a resolução adequada de malha computacional pelo diâmetro característico do incêndio (D*/δx).',
      'Estruturar arquivos de entrada do FDS (&HEAD, &MESH, &TIME, &REAC, &SURF, &OBST, &VENT, &DEVC, &SLCF).',
      'Compreender as diferenças entre LES (Large Eddy Simulation) e RANS na modelagem de plumas térmicas.',
      'Executar verificação, análise de sensibilidade de malha e pós-processamento crítico de resultados.',
    ],
    competencies: [
      'Elaboração e auditoria de modelos FDS/Smokeview e introdução a fluxos FireFOAM/ParaView.',
      'Interpretação de slices de temperatura, visibilidade, velocidade e dispositivos pontuais.',
      'Redação de relatórios de V&V (Verificação e Validação) conforme guias NIST/ASTM/SFPE.',
    ],
    syllabus: [
      'Unidade 1: Equações governantes de escoamento reativo a baixo número de Mach',
      'Unidade 2: Volumes finitos, malhas, razão D*/δx, CFL, LES vs. RANS, combustão e radiação',
      'Unidade 3: FDS, Smokeview, OpenFOAM, FireFOAM, ParaView e Python para análise CSV',
      'Unidade 4: Aplicações em compartimentos, átrios, túneis, validação experimental e relatórios',
    ],
    caseStudyTitle: 'Análise de sensibilidade de malha e ventilação longitudinal em túnel rodoviário no FDS',
    caseStudySummary:
      'Comparação de três resoluções de malha (0,40 m, 0,20 m e 0,10 m) para um foco de 5 MW em geometria confinada, acompanhada de arquivo de entrada didático `.fds` pronto para download e estudo em FDS/Smokeview local.',
    caseStudyAnalysis: [
      'Cálculo do diâmetro característico D* = [Q / (ρ_∞·c_p·T_∞·√g)]^(2/5): para Q = 5000 kW, D* ≈ 1,83 m.',
      'Avaliação da razão D*/δx: δx = 0,20 m fornece D*/δx ≈ 9,1 (moderada); δx = 0,10 m fornece ≈ 18,3 (refinada).',
      'Verificação da conservação de massa nas aberturas &VENT OPEN e da estabilidade do número de Courant (CFL < 1).',
      'Nota metodológica: o navegador web não executa o solver Fortran/MPI do FDS; o aluno baixa o `.fds` e analisa resultados CSV pré-calculados no Engineering Lab.',
    ],
    recommendedSimulators: ['scenario_viewer', 'smoke_plume', 't_squared'],
    fdsExampleTitle: 'epcid_compartimento_didatico.fds',
    fdsExampleCode: `&HEAD CHID='epcid_comp_01', TITLE='EPCID - Exemplo Didatico de Compartimento 6x5x4m' /

! Malha cartesiana unica (dx = dy = dz = 0.20 m) - Exemplo didatico para estudo de D*/dx
&MESH IJK=30,25,20, XB=0.0,6.0,0.0,5.0,0.0,4.0 /

&TIME T_END=300.0 /
&DUMP DT_DEVC=2.0, DT_HRR=2.0, DT_SLCF=5.0 /

! Reacao simplificada de referencia (poliuretano generico - ajustar conforme PPC/ensaio)
&REAC FUEL='PROPANE', SOOT_YIELD=0.024, CO_YIELD=0.005 /

! Queimador t-quadrado rapido limitado a 1500 kW em area de 1.0 m2
&SURF ID='QUEIMADOR', HRRPUA=1500.0, TAU_Q=-178.0, COLOR='ORANGE' /
&OBST XB=2.5,3.5,2.0,3.0,0.0,0.4, SURF_IDS='QUEIMADOR','INERT','INERT' /

! Abertura de porta (1.0 m x 2.0 m) na face X=0
&VENT XB=0.0,0.0,2.0,3.0,0.0,2.0, SURF_ID='OPEN' /

! Planos de corte (Slice files) para visualizacao no Smokeview
&SLCF PBY=2.5, QUANTITY='TEMPERATURE', VECTOR=.TRUE. /
&SLCF PBY=2.5, QUANTITY='VISIBILITY' /
&SLCF PBZ=2.0, QUANTITY='TEMPERATURE' /

! Termopares pontuais e altura de camada
&DEVC XYZ=1.5,2.5,2.0, QUANTITY='TEMPERATURE', ID='TC_2m' /
&DEVC XYZ=1.5,2.5,3.5, QUANTITY='TEMPERATURE', ID='TC_3_5m' /
&DEVC XB=1.5,1.5,2.5,2.5,0.0,4.0, QUANTITY='LAYER HEIGHT', ID='H_CAMADA' /
&DEVC XYZ=1.5,2.5,2.0, QUANTITY='VISIBILITY', ID='VIS_2m' /

&TAIL /`,
    updatedAt: NOW,
  },
  {
    id: 'disc-07',
    code: 'EPCID-07',
    order: 7,
    title: 'Desempenho Estrutural em Situação de Incêndio',
    shortTitle: 'Desempenho Estrutural',
    hours: 40,
    professor: 'Prof. Sérgio Baptista de Araújo / Corpo Docente SCIE',
    imageUrl: EPCID_IMAGES.fullScaleFireTest,
    imageCaption: 'FIG-EPCID-10 · Ensaio experimental em escala real com pórtico metálico instrumentado sob calorímetro.',
    summary:
      'Ações térmicas, curvas ISO 834 / hidrocarbonetos / paramétricas, ABNT NBR 14323 e 15200, Eurocódigos 1–5, aço, concreto, madeira, degradação mecânica, proteção passiva e modelagem SAFIR.',
    ementa:
      'Ações térmicas em estruturas: curvas temperatura-tempo nominais (ISO 834, hidrocarbonetos, externa) e naturais/paramétricas. Normalização nacional e internacional: ABNT NBR 14323, ABNT NBR 15200, Eurocódigos 1 (EN 1991-1-2), 2, 3, 4 e 5. Comportamento em altas temperaturas do aço estrutural, concreto armado/protendido, madeira (taxa de carbonização) e estruturas mistas. Fatores de redução de resistência e módulo de elasticidade (ky,θ, kE,θ, kc,θ). Deformações térmicas e estabilidade global. Fator de massividade (Am/V) e proteção passiva (argamassa projetada, pintura intumescente, placas). Introdução à modelagem termoestrutural avançada (SAFIR) e estudos de caso.',
    generalObjective:
      'Capacitar o engenheiro a avaliar o aquecimento, a perda de rigidez/resistência e a estabilidade de elementos estruturais em situação de incêndio, integrando proteção passiva e análise baseada em desempenho.',
    specificObjectives: [
      'Gerar e comparar curvas temperatura-tempo ISO 834, de hidrocarbonetos e paramétricas.',
      'Quantificar a degradação mecânica do aço (EN 1993-1-2) e do concreto (EN 1992-1-2) em função da temperatura.',
      'Compreender o papel do fator de massividade e do grau de utilização na temperatura crítica do aço.',
      'Avaliar opções de proteção passiva e interpretar fluxos de análise termoestrutural (SAFIR).',
    ],
    competencies: [
      'Verificação preliminar de elementos metálicos, de concreto e de madeira em incêndio.',
      'Especificação conceitual de revestimentos contra fogo (RCF) e detalhamento construtivo.',
      'Interface técnica entre engenheiro de estruturas e engenheiro de segurança contra incêndio.',
    ],
    syllabus: [
      'Ações térmicas: ISO 834, hidrocarbonetos, curva externa e curvas paramétricas',
      'Arcabouço normativo: ABNT NBR 14323, NBR 15200 e Eurocódigos 1, 2, 3, 4 e 5',
      'Aço estrutural: fatores de redução ky,θ e kE,θ, fator de massividade e temperatura crítica',
      'Concreto armado: propriedades térmicas, spalling, cobrimento e método tabular',
      'Madeira estrutural: carbonização e seção residual efetiva; estruturas mistas',
      'Deformações térmicas, restrições axiais e estabilidade estrutural global',
      'Proteção passiva: argamassas, tintas intumescentes e placas isolantes',
      'Modelagem termoestrutural (SAFIR), interpretação de resultados e estudos de caso',
    ],
    caseStudyTitle: 'Comparação de viga metálica desprotegida vs. protegida sob curva ISO 834',
    caseStudySummary:
      'Avaliação didática da temperatura crítica e da perda de tensão de escoamento de uma viga de aço carbono submetida a fator de utilização μ_0 = 0,50, com e sem revestimento contra fogo para atendimento a 60 minutos.',
    caseStudyAnalysis: [
      'Em 60 min na curva ISO 834-1, a temperatura dos gases atinge θ_g ≈ 945 °C.',
      'Segundo EN 1993-1-2, para o aço carbono a 600 °C, k_y,θ = 0,47 (perda de 53% da resistência ao escoamento) e k_E,θ = 0,31.',
      'Para grau de utilização μ_0 = 0,50, a temperatura crítica do aço é aproximadamente 585 °C.',
      'Sem proteção passiva, perfis esbeltos atingem 585 °C em cerca de 15–20 min; exige-se proteção passiva ou análise estrutural avançada com efeito de membrana.',
    ],
    recommendedSimulators: ['temp_time', 'thermal_props', 'fire_resistance'],
    updatedAt: NOW,
  },
  {
    id: 'disc-08',
    code: 'EPCID-08',
    order: 8,
    title: 'Movimentação e Abandono de Pessoas',
    shortTitle: 'Movimentação e Abandono',
    hours: 40,
    professor: 'Prof. Sérgio Baptista de Araújo / Corpo Docente SCIE',
    imageUrl: EPCID_IMAGES.evacFire3d,
    imageCaption: 'FIG-EPCID-11 · Acoplamento 3D de propagação radial de incêndio e evacuação coletiva de ocupantes.',
    summary:
      'Comportamento humano, fases da evacuação, pré-movimento, densidade/velocidade/fluxo, NBR 9077, modelos hidráulicos e baseados em agentes (Pathfinder, JuPedSim, FDS+Evac) e ASET/RSET.',
    ementa:
      'Dinâmica de pedestres e comportamento humano em emergências (percepção, validação social, familiaridade). Fases da evacuação e composição do RSET: detecção, alarme, pré-movimento (reconhecimento e resposta) e deslocamento. Relação fundamental densidade-velocidade-fluxo (modelo hidráulico SFPE). Capacidade de escoamento em corredores, portas, escadas e rampas; largura efetiva. Acessibilidade e pessoas com mobilidade reduzida (PcD/PMR). Dimensionamento prescritivo (ABNT NBR 9077) vs. baseado em desempenho. Modelos computacionais baseados em agentes (JuPedSim, Pathfinder, FDS+Evac). Gargalos, contrafluxo, gestão de multidões e simulados em estádios, hospitais, shoppings e túneis.',
    generalObjective:
      'Capacitar o engenheiro a modelar, quantificar e otimizar sistemas de saídas de emergência considerando fatores humanos, físicos e arquitetônicos.',
    specificObjectives: [
      'Decompor e estimar o RSET identificando o peso crítico do tempo de pré-movimento.',
      'Aplicar o modelo hidráulico do SFPE Handbook para velocidade, fluxo específico e escoamento em portas e escadas.',
      'Avaliar requisitos de acessibilidade, áreas de resgate e evacuação assistida.',
      'Comparar criticamente modelos hidráulicos analíticos e simuladores baseados em agentes.',
    ],
    competencies: [
      'Cálculo de tempos de abandono e identificação de gargalos em plantas complexas.',
      'Integração de resultados de evacuação com limites de tenabilidade (ASET > RSET).',
      'Planejamento de procedimentos de abandono, sinalização e gestão de multidões.',
    ],
    syllabus: [
      'Comportamento humano em incêndios e teoria da afiliação / resposta social',
      'Fases da evacuação: detecção, alarme, pré-movimento e deslocamento',
      'Relação fundamental densidade, velocidade e fluxo específico (SFPE)',
      'Largura efetiva e escoamento em portas, corredores, escadas e rampas',
      'Acessibilidade, mobilidade reduzida e evacuação horizontal em hospitais',
      'Dimensionamento de saídas e referência ABNT NBR 9077',
      'Modelos hidráulicos vs. modelos baseados em agentes (JuPedSim, Pathfinder, FDS+Evac)',
      'Estudos aplicados: estádios, hospitais, shopping centers e túneis',
    ],
    caseStudyTitle: 'Otimização de gargalo em auditório para 420 ocupantes e análise ASET/RSET',
    caseStudySummary:
      'Cálculo do tempo de escoamento de 420 pessoas por duas saídas de 1,40 m (largura útil), analisando o cenário de bloqueio de uma saída pelo foco de incêndio e o efeito do alarme por voz sobre o tempo de pré-movimento.',
    caseStudyAnalysis: [
      'Redução de camada limite (boundary layer = 0,15 m por lado em portas, referência SFPE): largura efetiva W_e = 1,40 − 0,30 = 1,10 m por porta.',
      'Com fluxo específico máximo F_sm ≈ 1,32 p/(m·s) em porta plana, cada porta escoa F_c ≈ 1,45 p/s (~87 pessoas/min).',
      'Com duas portas disponíveis: tempo de fila ≈ 420 / 2,90 ≈ 145 s. Com bloqueio de 1 porta: ≈ 290 s (dobra o tempo!).',
      'Substituição de sirene convencional (t_pre ≈ 180 s) por alarme por voz treinado (t_pre ≈ 60 s) reduz drasticamente o RSET total.',
    ],
    recommendedSimulators: ['people_flow', 'rset', 'aset_rset', 'evac_sim'],
    updatedAt: NOW,
  },
  {
    id: 'disc-09',
    code: 'EPCID-09',
    order: 9,
    title: 'Inteligência Artificial Aplicada à Engenharia de Incêndio',
    shortTitle: 'IA Aplicada a Incêndio',
    hours: 40,
    professor: 'Prof. Sérgio Baptista de Araújo (SYGMA SMS)',
    imageUrl: EPCID_IMAGES.routeOptimization3d,
    imageCaption: 'FIG-EPCID-12 · Otimização algorítmica de rotas de fuga e mapa 3D de densidade/congestionamento.',
    summary:
      'Machine Learning, Deep Learning, LLMs, RAG, auditoria de projetos e normas, IA aplicada a CFD/evacuação, visão computacional, IoT, Digital Twins, governança e responsabilidade profissional.',
    ementa:
      'Unidade 1 – Fundamentos da IA (8h): IA, Machine Learning, Deep Learning, redes neurais, IA generativa, LLMs, modelos multimodais, NLP, engenharia de prompts, sistemas especialistas e plataformas. Unidade 2 – IA aplicada ao projeto e dimensionamento (10h): apoio à interpretação de NFPA, EN, BS, ISO, FM e ABNT; sprinklers, cálculos hidráulicos, detecção, watermist, gases limpos, espuma, proteção passiva, CAD/BIM, auditoria de projetos e não conformidades. Unidade 3 – IA aplicada à modelagem e análise (12h): modelos substitutos (surrogates) para dinâmica de incêndio e CFD, pós-processamento FDS, evacuação, ASET/RSET, consequências, visão computacional, IoT, detecção precoce e manutenção preditiva. Unidade 4 – Desenvolvimento de soluções inteligentes (10h): agentes, bases de conhecimento (RAG), automação low-code, verificação e validação, alucinações, vieses, segurança da informação, responsabilidade profissional e Digital Twins.',
    generalObjective:
      'Preparar o engenheiro para projetar, avaliar e auditar soluções de Inteligência Artificial aplicadas à segurança contra incêndio com rigor técnico, rastreabilidade normativa e ética profissional.',
    specificObjectives: [
      'Selecionar corretamente entre modelos determinísticos, ML supervisionado, visão computacional e sistemas RAG com LLMs.',
      'Estruturar fluxos de auditoria normativa e revisão de documentos PBD sem delegar responsabilidade técnica à IA.',
      'Compreender o uso de modelos substitutos e visão computacional na detecção precoce e análise FDS.',
      'Mitigar riscos de alucinação, citações normativas inventadas, vieses e vazamento de dados sensíveis.',
    ],
    competencies: [
      'Especificação de arquiteturas RAG auditáveis baseadas em normas e memoriais licenciados.',
      'Engenharia de prompts técnicos com verificação determinística independente.',
      'Avaliação crítica e validação de sistemas inteligentes e Digital Twins em SCIE.',
    ],
    syllabus: [
      'Unidade 1 (8h): Fundamentos da IA, ML, DL, LLMs, NLP, engenharia de prompts e sistemas especialistas',
      'Unidade 2 (10h): IA no apoio a normas, sistemas de proteção, CAD/BIM e auditoria de projetos',
      'Unidade 3 (12h): IA em CFD/FDS, modelos substitutos, evacuação, visão computacional, IoT e preditiva',
      'Unidade 4 (10h): Agentes, RAG, automação, V&V, alucinações, responsabilidade técnica e Digital Twins',
    ],
    caseStudyTitle: 'Arquitetura de assistente RAG auditável para verificação de Fire Engineering Brief (FEB)',
    caseStudySummary:
      'Projeto conceitual de um fluxo híbrido que combina base vetorial local de normas e memoriais licenciados, extração estruturada de critérios de aceitação e checagem matemática determinística (não realizada por LLM).',
    caseStudyAnalysis: [
      'Separação estrita de papéis: LLM atua na busca semântica e síntese textual com citação obrigatória da fonte; cálculos de HRR, D*/δx e ASET/RSET permanecem em código determinístico auditável.',
      'Prevenção de alucinações normativas exigindo retorno do identificador exato de cláusula e bloqueio quando a norma não consta na base licenciada.',
      'Conformidade com privacidade: operação com modelos locais (ex.: Ollama/vLLM offline) para plantas industriais confidenciais.',
      'Responsabilidade profissional intransferível: revisão e assinatura final sempre por engenheiro habilitado.',
    ],
    recommendedSimulators: ['protection_compare', 'sensitivity', 'scenario_viewer'],
    updatedAt: NOW,
  },
];

export const SEED_MODULES: CourseModule[] = [
  // DISC 01 (40h = 5 modules x 8h)
  { id: 'mod-01-1', disciplineId: 'disc-01', order: 1, code: 'MÓDULO 01', title: 'Fundamentos e Leis de Conservação', hours: 8, description: 'Análise dimensional, volumes de controle e conservação de massa, momento e energia.', updatedAt: NOW },
  { id: 'mod-01-2', disciplineId: 'disc-01', order: 2, code: 'MÓDULO 02', title: 'Transferência de Calor: Condução e Convecção', hours: 8, description: 'Lei de Fourier, regime transiente, convecção natural/forçada e números adimensionais.', updatedAt: NOW },
  { id: 'mod-01-3', disciplineId: 'disc-01', order: 3, code: 'MÓDULO 03', title: 'Radiação Térmica e Propriedades dos Gases', hours: 8, description: 'Lei de Stefan-Boltzmann, emissividade de fumaça/chamas, fatores de forma e gases ideais.', updatedAt: NOW },
  { id: 'mod-01-4', disciplineId: 'disc-01', order: 4, code: 'MÓDULO 04', title: 'Transporte de Fumaça, Camadas Térmicas e Ventilação', hours: 8, description: 'Empuxo térmico, plumas, jatos de teto, estratificação e controle de fumaça.', updatedAt: NOW },
  { id: 'mod-01-5', disciplineId: 'disc-01', order: 5, code: 'MÓDULO 05', title: 'Estudos de Caso, Exercícios e Avaliação', hours: 8, description: 'Aplicação integrada de balanços térmicos e preparação para avaliação da disciplina.', updatedAt: NOW },

  // DISC 02 (40h = 5 modules x 8h)
  { id: 'mod-02-1', disciplineId: 'disc-02', order: 1, code: 'MÓDULO 01', title: 'Química e Estequiometria da Combustão', hours: 8, description: 'Combustíveis, comburentes, balanceamento, razão de equivalência e combustão incompleta.', updatedAt: NOW },
  { id: 'mod-02-2', disciplineId: 'disc-02', order: 2, code: 'MÓDULO 02', title: 'Propriedades de Ignição e Inflamabilidade', hours: 8, description: 'LII/LSI, ponto de fulgor, combustão, autoignição e classificação de riscos.', updatedAt: NOW },
  { id: 'mod-02-3', disciplineId: 'disc-02', order: 3, code: 'MÓDULO 03', title: 'Termoquímica, Cinética e Pirólise', hours: 8, description: 'Calor de combustão, PCS/PCI, calorimetria de O2, Arrhenius e pirólise de sólidos.', updatedAt: NOW },
  { id: 'mod-02-4', disciplineId: 'disc-02', order: 4, code: 'MÓDULO 04', title: 'Propagação de Chamas, HRR e Explosões', hours: 8, description: 'Chamas difusivas/pré-misturadas, deflagrações, HRR e carga de incêndio.', updatedAt: NOW },
  { id: 'mod-02-5', disciplineId: 'disc-02', order: 5, code: 'MÓDULO 05', title: 'Aplicações Numéricas e Avaliação', hours: 8, description: 'Resolução de problemas de incêndios em poça, carga térmica e avaliação final.', updatedAt: NOW },

  // DISC 03 (40h = 5 modules x 8h)
  { id: 'mod-03-1', disciplineId: 'disc-03', order: 1, code: 'MÓDULO 01', title: 'Desenvolvimento dos Incêndios Compartimentados', hours: 8, description: 'Estágios do fogo, ignição, crescimento, correlações de temperatura de camada.', updatedAt: NOW },
  { id: 'mod-03-2', disciplineId: 'disc-03', order: 2, code: 'MÓDULO 02', title: 'Flashover, Backdraft e Regimes de Queima', hours: 8, description: 'Critérios físicos de flashover, backdraft e controle por ventilação vs. combustível.', updatedAt: NOW },
  { id: 'mod-03-3', disciplineId: 'disc-03', order: 3, code: 'MÓDULO 03', title: 'Fumaça, Gases Tóxicos e Tenabilidade', hours: 8, description: 'Visibilidade, CO, HCN, FED e limites fisiológicos de exposição.', updatedAt: NOW },
  { id: 'mod-03-4', disciplineId: 'disc-03', order: 4, code: 'MÓDULO 04', title: 'Tipologias Especiais e Sistemas de Proteção', hours: 8, description: 'Edificações, indústrias, grandes volumes, túneis e proteção ativa/passiva.', updatedAt: NOW },
  { id: 'mod-03-5', disciplineId: 'disc-03', order: 5, code: 'MÓDULO 05', title: 'Estudos de Caso e Avaliação', hours: 8, description: 'Análise integrada de cenários reais e consolidação avaliativa.', updatedAt: NOW },

  // DISC 04 (40h = 4 mandatory units: 8h + 10h + 12h + 10h)
  { id: 'mod-04-1', disciplineId: 'disc-04', order: 1, code: 'UNIDADE 01', title: 'Fundamentos da Engenharia Baseada em Desempenho', hours: 8, description: 'Evolução histórica, prescritivo vs. PBD, objetivos, critérios e normas internacionais.', updatedAt: NOW },
  { id: 'mod-04-2', disciplineId: 'disc-04', order: 2, code: 'UNIDADE 02', title: 'Metodologia de Desenvolvimento de PBD', hours: 10, description: 'Escopo, caracterização, Design Fire Scenarios, HRR, ASET/RSET e incertezas.', updatedAt: NOW },
  { id: 'mod-04-3', disciplineId: 'disc-04', order: 3, code: 'UNIDADE 03', title: 'Ferramentas de Engenharia e Modelagem', hours: 12, description: 'CFD, FDS, Smokeview, Pathfinder, sistemas de proteção e verificação/validação.', updatedAt: NOW },
  { id: 'mod-04-4', disciplineId: 'disc-04', order: 4, code: 'UNIDADE 04', title: 'Documentação Técnica e Aprovação (FEB & AHJ)', hours: 10, description: 'Fire Engineering Brief, soluções alternativas, memoriais, equivalência e AHJ.', updatedAt: NOW },

  // DISC 05 (40h = 4 mandatory units x 10h)
  { id: 'mod-05-1', disciplineId: 'disc-05', order: 1, code: 'UNIDADE 01', title: 'Fundamentos da Avaliação de Risco', hours: 10, description: 'Metodologia SFPE, perigos, frequência, consequência e tolerabilidade.', updatedAt: NOW },
  { id: 'mod-05-2', disciplineId: 'disc-05', order: 2, code: 'UNIDADE 02', title: 'Técnicas de Quantificação de Risco', hours: 10, description: 'Árvores de eventos, árvores de falhas, matrizes de risco, ALARP e confiabilidade.', updatedAt: NOW },
  { id: 'mod-05-3', disciplineId: 'disc-05', order: 3, code: 'UNIDADE 03', title: 'Reação ao Fogo de Materiais', hours: 10, description: 'Ignição, propagação superficial, calorímetro de cone (ISO 5660-1) e EN 13501-1.', updatedAt: NOW },
  { id: 'mod-05-4', disciplineId: 'disc-05', order: 4, code: 'UNIDADE 04', title: 'Resistência ao Fogo de Elementos Construtivos', hours: 10, description: 'Critérios R, E e I; ISO 834-1, EN 1363-1, EN 13501-2, NBR 14432 e ensaios.', updatedAt: NOW },

  // DISC 06 (40h = 4 mandatory units x 10h)
  { id: 'mod-06-1', disciplineId: 'disc-06', order: 1, code: 'UNIDADE 01', title: 'Fundamentos da Dinâmica do Fogo e Fumaça', hours: 10, description: 'Conservação em escoamentos reativos, combustão, pirólise e radiação.', updatedAt: NOW },
  { id: 'mod-06-2', disciplineId: 'disc-06', order: 2, code: 'UNIDADE 02', title: 'Fundamentos de CFD', hours: 10, description: 'Volumes finitos, discretização, malhas (D*/δx), contornos, LES e RANS.', updatedAt: NOW },
  { id: 'mod-06-3', disciplineId: 'disc-06', order: 3, code: 'UNIDADE 03', title: 'Ferramentas Open-Source (FDS, OpenFOAM, ParaView)', hours: 10, description: 'Arquivos .fds, Smokeview, FireFOAM, ParaView e análise de dados em Python.', updatedAt: NOW },
  { id: 'mod-06-4', disciplineId: 'disc-06', order: 4, code: 'UNIDADE 04', title: 'Aplicações, Validação Experimental e Relatórios', hours: 10, description: 'Túneis, átrios, edifícios altos, exaustão, validação e documentação.', updatedAt: NOW },

  // DISC 07 (40h = 4 modules x 10h)
  { id: 'mod-07-1', disciplineId: 'disc-07', order: 1, code: 'MÓDULO 01', title: 'Ações Térmicas e Arcabouço Normativo', hours: 10, description: 'Curvas ISO 834, hidrocarbonetos, paramétricas, NBR 14323, NBR 15200 e Eurocódigos.', updatedAt: NOW },
  { id: 'mod-07-2', disciplineId: 'disc-07', order: 2, code: 'MÓDULO 02', title: 'Comportamento do Aço e Estruturas Mistas', hours: 10, description: 'Degradação mecânica, fator de massividade, temperatura crítica e proteção passiva.', updatedAt: NOW },
  { id: 'mod-07-3', disciplineId: 'disc-07', order: 3, code: 'MÓDULO 03', title: 'Concreto Armado e Madeira em Incêndio', hours: 10, description: 'Cobrimentos, spalling, carbonização da madeira e seção residual.', updatedAt: NOW },
  { id: 'mod-07-4', disciplineId: 'disc-07', order: 4, code: 'MÓDULO 04', title: 'Modelagem Termoestrutural (SAFIR) e Casos', hours: 10, description: 'Deformações térmicas, estabilidade global, SAFIR e avaliação da disciplina.', updatedAt: NOW },

  // DISC 08 (40h = 4 modules x 10h)
  { id: 'mod-08-1', disciplineId: 'disc-08', order: 1, code: 'MÓDULO 01', title: 'Comportamento Humano e Fases da Evacuação', hours: 10, description: 'Detecção, reconhecimento, pré-movimento, resposta social e composição do RSET.', updatedAt: NOW },
  { id: 'mod-08-2', disciplineId: 'disc-08', order: 2, code: 'MÓDULO 02', title: 'Dinâmica de Pedestres e Modelos Hidráulicos', hours: 10, description: 'Densidade, velocidade, fluxo específico, portas, escadas e ABNT NBR 9077.', updatedAt: NOW },
  { id: 'mod-08-3', disciplineId: 'disc-08', order: 3, code: 'MÓDULO 03', title: 'Acessibilidade e Modelagem Baseada em Agentes', hours: 10, description: 'Mobilidade reduzida, Pathfinder, JuPedSim, FDS+Evac e integração ASET/RSET.', updatedAt: NOW },
  { id: 'mod-08-4', disciplineId: 'disc-08', order: 4, code: 'MÓDULO 04', title: 'Gestão de Multidões, Tipologias e Avaliação', hours: 10, description: 'Estádios, hospitais, shoppings, túneis, gargalos e simulados.', updatedAt: NOW },

  // DISC 09 (40h = 4 mandatory units: 8h + 10h + 12h + 10h)
  { id: 'mod-09-1', disciplineId: 'disc-09', order: 1, code: 'UNIDADE 01', title: 'Fundamentos da Inteligência Artificial', hours: 8, description: 'ML, DL, redes neurais, LLMs, multimodalidade, NLP e engenharia de prompts.', updatedAt: NOW },
  { id: 'mod-09-2', disciplineId: 'disc-09', order: 2, code: 'UNIDADE 02', title: 'IA Aplicada ao Projeto e Dimensionamento', hours: 10, description: 'Apoio a normas, sistemas de proteção, CAD/BIM e auditoria de projetos.', updatedAt: NOW },
  { id: 'mod-09-3', disciplineId: 'disc-09', order: 3, code: 'UNIDADE 03', title: 'IA Aplicada à Modelagem, IoT e Análise', hours: 12, description: 'Surrogates para CFD/FDS, evacuação, visão computacional, IoT e manutenção preditiva.', updatedAt: NOW },
  { id: 'mod-09-4', disciplineId: 'disc-09', order: 4, code: 'UNIDADE 04', title: 'Soluções Inteligentes, RAG e Governança', hours: 10, description: 'Agentes, RAG, low-code, alucinações, responsabilidade profissional e Digital Twins.', updatedAt: NOW },
];
