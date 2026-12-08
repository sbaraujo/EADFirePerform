export const UNIVERSYGMA_LOGO = '/assets/aistudio/Logo_Universygma_ed321ff3.png';

export const OFFICIAL_TEXTBOOK_PDF_URL =
  '/assets/aistudio/UNIVERSYGMA_EPCID_Livro_Texto_Completo_v2026.2.1_CORRIGIDO_bdb19b0e.pdf';

export const OFFICIAL_TEXTBOOK_PDF_FILENAME =
  'UNIVERSYGMA_EPCID_Livro_Texto_Completo_v2026.2.1_CORRIGIDO.pdf';

export const EPCID_IMAGES = {
  logo: UNIVERSYGMA_LOGO,
  heroCfd: '/src/assets/images/hero_epcid_cfd_1796722925525.jpg',
  compartmentFire: '/src/assets/images/img_combustion_flashover_1796722926063.jpg',
  cfdTunnelMesh: '/src/assets/images/img_cfd_mesh_fds_1796722927678.jpg',
  structuralFire: '/src/assets/images/img_structural_fire_1796722931619.jpg',
  evacuationFlow: '/src/assets/images/img_evacuation_agents_1796722931411.jpg',
  aiDigitalTwin: '/src/assets/images/img_ai_fire_engineering_1796722931646.jpg',
  // Imagens técnicas anexadas pela Coordenação Acadêmica UNIVERSYGMA
  evacFire3d:
    '/assets/aistudio/hqy7d6LfoL4OUbhEnO2XLAVZWNCjZmu4dR1HV9NvpfMLwfTx3CCxg189izuAbD3QM86bhQmwV955aaa6krH0dJgXHMdis-U7sHNHwGw6xmlUaITEgl4Gyy92zL-0Qkir3uIzy2GDr1w27l8-Wdcsy_KZFHMtlDIZZIwTmxBtm4gvYrT5h5QHTxPuXZI8_bbf93fa4.jfif',
  flameOpticalUv:
    '/assets/aistudio/8CYUfVac1MwT97BACVHe7LVRmgIilNvrFcAWfBTjde7V4K0dJkofi7OiJ7rp355CcRrB46o9DfmgF80CZTILrI7DLCF82xq--B6xVu40_tdPFvOdrq3xFmEIEm9zuUugeYACDMEoo6neqrpkYiBpBRdi4FHqRlD2n7pwVIASUSxUAfbO4veN-Dy1nk6Q_d944b771.jfif',
  routeOptimization3d:
    '/assets/aistudio/O8HIq3R2NenkadMh0Ii0s6dPCo7V_cEm5xM5XsKrklGXjAzfLyPQhXaDNvdUEJpe69HVzQWMRTPwRdaSl_xHmfpagNritOzeMVBD1FZEPLdvCl-JwFSADrfZdZrpH5411yubo4x_m0qN1y2z-DOW_35bwrjq3PNSbADDoZzE6-WXo5-EgNBBPLyQUunD_816bb367.jfif',
  smokePlume3d:
    '/assets/aistudio/I9J5OoRAlJKcQ5kN1Z8rzGz1sP9wxP0g0o58-UvKcjJXkjoK_jVYhV6Lk35zq8vZqyrIypS-y5JylksbeH3HO2ezjukA4879UE833ByP_FQmpRCzUerkqOliwfnifiulHRjD-kZBhr5vepwgPphmsH3M49fAq7lSUbBVsr4a52B67-3Mug26Lqzo_-cmIjKM_6af2c4fe.jfif',
  ceilingJetSlice:
    '/assets/aistudio/SzRRv9pk3_dgNH8LGf2hrU2DPeBBGp9wC8RNhTRPDOeMvgke0SaPtjwOkkO5GFoKqkHP4lPAv90OH74ZypilwQ0fOF9aarnkm5HkF84sNN1bKRA5-tFOOBIRvSPpmzCW_hc5SS2-UAhw5QNJAO8Qb-EfU_9Tl_Gl890amIf5cMcu0Sql-bi6GBB9T_T1_20b70302.jfif',
  fullScaleFireTest:
    '/assets/aistudio/Jf6EzrNWTfiAEhc2xQhoHTYbCCSJnG5aXqp87yUlumm2D39T9iDVY5LAqt65Likw1T2UAjeEmt8_ZRfd1WC3yiE_x662cZXY-3e6QVluDvaBbO6Rn21Jvn9fNO00XGUX3nqlnAqwaVscbxl4QY346agBll8CIZwmFvxlOBF4ER6BfRBaUo6KW7uFv5eE_df9a1d5c.jfif',
} as const;

export interface VisualAssetMeta {
  id: string;
  figureCode: string;
  title: string;
  disciplineId: string;
  url: string;
  caption: string;
  credit: string;
  tags: string;
}

export const VISUAL_GALLERY_META: VisualAssetMeta[] = [
  {
    id: 'vis-01',
    figureCode: 'FIG-EPCID-01',
    title: 'Simulação CFD de pluma térmica em átrio de grande volume',
    disciplineId: 'disc-04',
    url: EPCID_IMAGES.heroCfd,
    caption:
      'Representação didática de escoamento ascendente de gases aquecidos (empuxo térmico) e distribuição de malha estruturada em átrio envidraçado multipavimento — aplicação típica de Projeto Baseado em Desempenho (PBD).',
    credit: 'Acervo Visual Técnico UNIVERSYGMA EPCID',
    tags: 'PBD · CFD · Átrio · Controle de Fumaça',
  },
  {
    id: 'vis-02',
    figureCode: 'FIG-EPCID-02',
    title: 'Estratificação térmica, plano neutro e transição para flashover',
    disciplineId: 'disc-03',
    url: EPCID_IMAGES.compartmentFire,
    caption:
      'Corte esquemático de incêndio compartimentado (5 m × 6 m × 4 m) ilustrando entrada de ar frio pela região inferior da abertura, formação de camada quente superior, radiação descendente e exaustão acima do plano neutro.',
    credit: 'Acervo Visual Técnico UNIVERSYGMA EPCID',
    tags: 'Ciência do Fogo · Flashover · Plano Neutro · Radiação',
  },
  {
    id: 'vis-03',
    figureCode: 'FIG-EPCID-03',
    title: 'Malha cartesiana de volumes finitos e ventilação longitudinal em túnel',
    disciplineId: 'disc-06',
    url: EPCID_IMAGES.cfdTunnelMesh,
    caption:
      'Discretização espacial em volumes finitos com planos de corte (slice planes) de velocidade e temperatura, ventiladores de jato no teto e controle de backlayering em túnel rodoviário.',
    credit: 'Acervo Visual Técnico UNIVERSYGMA EPCID',
    tags: 'CFD · FDS · Smokeview · Malha · Túneis',
  },
  {
    id: 'vis-04',
    figureCode: 'FIG-EPCID-04',
    title: 'Distribuição térmica em viga mista aço-concreto sob ação de incêndio',
    disciplineId: 'disc-07',
    url: EPCID_IMAGES.structuralFire,
    caption:
      'Gradiente térmico qualitativo em perfil metálico I ligado a laje de concreto armado: aquecimento severo na mesa inferior exposta e efeito dissipador (heat sink) da laje superior em contato.',
    credit: 'Acervo Visual Técnico UNIVERSYGMA EPCID',
    tags: 'Estruturas · Aço · Concreto · NBR 14323 · Eurocódigo',
  },
  {
    id: 'vis-05',
    figureCode: 'FIG-EPCID-05',
    title: 'Dinâmica de evacuação baseada em agentes e fluxos em escadas',
    disciplineId: 'disc-08',
    url: EPCID_IMAGES.evacuationFlow,
    caption:
      'Modelo isométrico de abandono em edificação pública de dois pavimentos, evidenciando trajetórias de pedestres, convergência em gargalos de escadas e saídas de descarga para cálculo de RSET.',
    credit: 'Acervo Visual Técnico UNIVERSYGMA EPCID',
    tags: 'Evacuação · RSET · NBR 9077 · Agentes · Fluxo',
  },
  {
    id: 'vis-06',
    figureCode: 'FIG-EPCID-06',
    title: 'Digital Twin de edifício alto com rede de sprinklers e sensores IoT',
    disciplineId: 'disc-09',
    url: EPCID_IMAGES.aiDigitalTwin,
    caption:
      'Arquitetura conceitual de Gêmeo Digital integrando colunas de chuveiros automáticos, malha de sensores térmicos distribuídos e planos de análise preditiva para Engenharia de Incêndio assistida por IA.',
    credit: 'Acervo Visual Técnico UNIVERSYGMA EPCID',
    tags: 'IA · Digital Twin · BIM · IoT · Sprinklers',
  },
  {
    id: 'vis-07',
    figureCode: 'FIG-EPCID-07',
    title: 'Diagnóstico óptico UV e estrutura da frente de chama laminar',
    disciplineId: 'disc-02',
    url: EPCID_IMAGES.flameOpticalUv,
    caption:
      'Registro experimental de zona de reação e quimioluminescência em chama com lente UV, destacando a transição entre pré-aquecimento, frente azul de oxidação e pluma luminosa de fuligem.',
    credit: 'Acervo Didático Anexado · Coordenação UNIVERSYGMA EPCID',
    tags: 'Combustão · Frente de Chama · Espectroscopia · Cinética Química',
  },
  {
    id: 'vis-08',
    figureCode: 'FIG-EPCID-08',
    title: 'Corte vertical CFD de pluma e jato de teto (ceiling jet)',
    disciplineId: 'disc-01',
    url: EPCID_IMAGES.ceilingJetSlice,
    caption:
      'Plano de corte térmico vertical (slice plane) evidenciando ascensão da pluma convectiva, impacto na laje de cobertura e escoamento radial do jato de teto junto à malha de detecção/sprinklers.',
    credit: 'Acervo Didático Anexado · Coordenação UNIVERSYGMA EPCID',
    tags: 'Fenômenos de Transporte · Ceiling Jet · FDS · Convecção',
  },
  {
    id: 'vis-09',
    figureCode: 'FIG-EPCID-09',
    title: 'Fração volumétrica de fumaça em simulação CFD 3D de pavimento',
    disciplineId: 'disc-05',
    url: EPCID_IMAGES.smokePlume3d,
    caption:
      'Visualização tridimensional da fração volumétrica de fumaça (Volume Fraction Smoke) emergindo de compartimento em planta arquitetônica, empregada para avaliação de visibilidade e ASET.',
    credit: 'Acervo Didático Anexado · Coordenação UNIVERSYGMA EPCID',
    tags: 'Fumaça · CFD 3D · Visibilidade · ASET · Risco',
  },
  {
    id: 'vis-10',
    figureCode: 'FIG-EPCID-10',
    title: 'Ensaio experimental de incêndio em escala real sob calorímetro',
    disciplineId: 'disc-07',
    url: EPCID_IMAGES.fullScaleFireTest,
    caption:
      'Montagem laboratorial em escala real com pórtico de aço instrumentado sob coifa de exaustão/calorimetria por consumo de oxigênio, utilizada para validação de modelos térmicos e estruturais.',
    credit: 'Acervo Didático Anexado · Coordenação UNIVERSYGMA EPCID',
    tags: 'Ensaio em Escala Real · Calorimetria · Validação · Estruturas',
  },
  {
    id: 'vis-11',
    figureCode: 'FIG-EPCID-11',
    title: 'Acoplamento 3D de propagação de incêndio e evacuação de ocupantes',
    disciplineId: 'disc-08',
    url: EPCID_IMAGES.evacFire3d,
    caption:
      'Cenário tridimensional em pavimento corporativo ilustrando frente radial de chamas próxima ao núcleo central e deslocamento coletivo de agentes em direção às rotas de saída livres.',
    credit: 'Acervo Didático Anexado · Coordenação UNIVERSYGMA EPCID',
    tags: 'Evacuação 3D · Agentes · Propagação · ASET/RSET',
  },
  {
    id: 'vis-12',
    figureCode: 'FIG-EPCID-12',
    title: 'Otimização algorítmica de rotas de fuga e mapa 3D de densidade',
    disciplineId: 'disc-09',
    url: EPCID_IMAGES.routeOptimization3d,
    caption:
      'Superposição de planta de saídas (EXIT A–E) e superfície potencial de congestionamento/risco: rota verde adaptativa desvia de picos de densidade observados no trajeto vermelho mais curto.',
    credit: 'Acervo Didático Anexado · Coordenação UNIVERSYGMA EPCID',
    tags: 'IA · Otimização de Rotas · Densidade · Segurança Humana',
  },
];
