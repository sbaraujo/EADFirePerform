import React from 'react';

export const LessonTechnicalDiagram: React.FC<{ diagramKey?: string }> = ({ diagramKey }) => {
  if (!diagramKey) return null;

  if (diagramKey === 'heat_transfer') {
    return (
      <figure className="my-6 rounded-lg border border-[#DCE3EC] bg-white p-5">
        <svg viewBox="0 0 720 220" className="w-full h-auto" role="img" aria-label="Diagrama dos três modos de transferência de calor em compartimento">
          <rect x="0" y="0" width="720" height="220" fill="#F8FAFC" rx="4" />
          {/* Left: Conduction */}
          <rect x="28" y="34" width="198" height="152" fill="#FFFFFF" stroke="#DCE3EC" />
          <text x="127" y="56" textAnchor="middle" fill="#0A2540" fontSize="12" fontWeight="700">1. Condução (Fourier)</text>
          <rect x="92" y="76" width="70" height="72" fill="#CBD5E1" stroke="#475569" strokeWidth="1.5" />
          <rect x="92" y="76" width="12" height="72" fill="#EA580C" fillOpacity="0.65" />
          <line x1="98" y1="84" x2="156" y2="140" stroke="#0A2540" strokeWidth="2" strokeDasharray="4 3" />
          <path d="M58 112 H86" stroke="#EA580C" strokeWidth="2.5" />
          <polygon points="86,107 92,112 86,117" fill="#EA580C" />
          <text x="72" y="102" textAnchor="middle" fill="#C2410C" fontSize="10" fontWeight="600">T₁</text>
          <text x="176" y="102" textAnchor="middle" fill="#087EA4" fontSize="10" fontWeight="600">T₂</text>
          <text x="127" y="170" textAnchor="middle" fill="#334155" fontSize="10" fontFamily="monospace">q&quot; = k·(T₁−T₂)/L</text>

          {/* Center: Convection */}
          <rect x="261" y="34" width="198" height="152" fill="#FFFFFF" stroke="#DCE3EC" />
          <text x="360" y="56" textAnchor="middle" fill="#0A2540" fontSize="12" fontWeight="700">2. Convecção (Newton)</text>
          <rect x="292" y="132" width="136" height="16" fill="#0A2540" />
          <path d="M306 122 C318 96, 332 108, 344 82" stroke="#087EA4" strokeWidth="2.2" fill="none" />
          <polygon points="340,83 347,76 348,86" fill="#087EA4" />
          <path d="M348 122 C360 96, 374 108, 386 82" stroke="#00B4D8" strokeWidth="2.2" fill="none" />
          <polygon points="382,83 389,76 390,86" fill="#00B4D8" />
          <path d="M390 122 C402 96, 412 108, 422 84" stroke="#087EA4" strokeWidth="2.2" fill="none" />
          <text x="360" y="143" textAnchor="middle" fill="#FFFFFF" fontSize="9">Superfície T_s</text>
          <text x="360" y="170" textAnchor="middle" fill="#334155" fontSize="10" fontFamily="monospace">q&quot; = h·(T_g − T_s)</text>

          {/* Right: Radiation */}
          <rect x="494" y="34" width="198" height="152" fill="#FFFFFF" stroke="#DCE3EC" />
          <text x="593" y="56" textAnchor="middle" fill="#0A2540" fontSize="12" fontWeight="700">3. Radiação (Stefan-Boltz.)</text>
          <rect x="520" y="76" width="146" height="22" fill="#EA580C" fillOpacity="0.85" rx="2" />
          <text x="593" y="90" textAnchor="middle" fill="#FFFFFF" fontSize="9" fontWeight="600">Camada quente T₁ [K]</text>
          <path d="M548 102 L548 128 M593 102 L593 128 M638 102 L638 128" stroke="#EA580C" strokeWidth="2" strokeDasharray="3 2" />
          <polygon points="544,126 548,133 552,126" fill="#EA580C" />
          <polygon points="589,126 593,133 597,126" fill="#EA580C" />
          <polygon points="634,126 638,133 642,126" fill="#EA580C" />
          <rect x="520" y="135" width="146" height="13" fill="#475569" />
          <text x="593" y="170" textAnchor="middle" fill="#334155" fontSize="10" fontFamily="monospace">q&quot; = ε·F·σ·(T₁⁴−T₂⁴)</text>
        </svg>
        <figcaption className="mt-2.5 text-xs text-slate-500">
          DIAG-01 · Síntese esquemática dos três mecanismos de transferência de calor relevantes em incêndios · Crédito: UNIVERSYGMA EPCID.
        </figcaption>
      </figure>
    );
  }

  if (diagramKey === 'aset_rset') {
    return (
      <figure className="my-6 rounded-lg border border-[#DCE3EC] bg-white p-5">
        <svg viewBox="0 0 720 190" className="w-full h-auto" role="img" aria-label="Linha do tempo comparativa ASET versus RSET">
          <rect x="0" y="0" width="720" height="190" fill="#F8FAFC" rx="4" />
          <text x="28" y="28" fill="#0A2540" fontSize="12" fontWeight="700">Linha do tempo determinística — Critério ASET &gt; RSET</text>
          {/* Baseline */}
          <line x1="28" y1="142" x2="692" y2="142" stroke="#0A2540" strokeWidth="1.5" />
          <text x="28" y="159" fill="#475569" fontSize="10">Ignição (t = 0)</text>
          <text x="692" y="159" textAnchor="end" fill="#475569" fontSize="10">Tempo (s)</text>

          {/* ASET Bar */}
          <rect x="28" y="50" width="590" height="28" fill="#087EA4" fillOpacity="0.16" stroke="#087EA4" strokeWidth="1.2" rx="3" />
          <text x="320" y="68" textAnchor="middle" fill="#0A2540" fontSize="11" fontWeight="700">ASET — Tempo Disponível até Perda de Tenabilidade</text>
          <line x1="618" y1="44" x2="618" y2="146" stroke="#EA580C" strokeWidth="2" strokeDasharray="4 3" />
          <text x="618" y="40" textAnchor="middle" fill="#C2410C" fontSize="9.5" fontWeight="600">Condição insustentável</text>

          {/* RSET Segmented Bar */}
          <rect x="28" y="96" width="66" height="28" fill="#0A2540" rx="2" />
          <text x="61" y="114" textAnchor="middle" fill="#FFFFFF" fontSize="9.5">t_det</text>
          <rect x="96" y="96" width="46" height="28" fill="#1B4A73" rx="2" />
          <text x="119" y="114" textAnchor="middle" fill="#FFFFFF" fontSize="9.5">t_al</text>
          <rect x="144" y="96" width="166" height="28" fill="#087EA4" rx="2" />
          <text x="227" y="114" textAnchor="middle" fill="#FFFFFF" fontSize="9.5">t_pre (pré-movimento)</text>
          <rect x="312" y="96" width="142" height="28" fill="#00B4D8" rx="2" />
          <text x="383" y="114" textAnchor="middle" fill="#0A2540" fontSize="9.5" fontWeight="600">t_trav (mov./fila)</text>

          {/* Safety Margin */}
          <rect x="456" y="96" width="162" height="28" fill="#059669" fillOpacity="0.16" stroke="#059669" strokeWidth="1.2" strokeDasharray="3 2" rx="2" />
          <text x="537" y="114" textAnchor="middle" fill="#047857" fontSize="10" fontWeight="700">Margem de Segurança</text>
        </svg>
        <figcaption className="mt-2.5 text-xs text-slate-500">
          DIAG-02 · Decomposição temporal de RSET (t_det + t_alarm + t_pre + t_trav) comparada ao ASET · Referência: SFPE PBD Guide / ISO 23932-1.
        </figcaption>
      </figure>
    );
  }

  return (
    <figure className="my-6 rounded-lg border border-[#DCE3EC] bg-white p-5">
      <svg viewBox="0 0 720 175" className="w-full h-auto" role="img" aria-label="Esquema qualitativo de curvas de crescimento de incêndio">
        <rect x="0" y="0" width="720" height="175" fill="#F8FAFC" rx="4" />
        <line x1="56" y1="140" x2="670" y2="140" stroke="#0A2540" strokeWidth="1.5" />
        <line x1="56" y1="24" x2="56" y2="140" stroke="#0A2540" strokeWidth="1.5" />
        <text x="30" y="84" textAnchor="middle" fill="#475569" fontSize="10" transform="rotate(-90 30 84)">
          {diagramKey === 'temp_time' ? 'Temperatura (°C)' : 'HRR (MW)'}
        </text>
        <text x="360" y="160" textAnchor="middle" fill="#475569" fontSize="10">Tempo</text>
        {diagramKey === 'temp_time' ? (
          <>
            <path d="M56 136 C78 44, 120 38, 650 34" fill="none" stroke="#EA580C" strokeWidth="2.5" />
            <text x="645" y="27" textAnchor="end" fill="#C2410C" fontSize="10" fontWeight="600">Hidrocarbonetos (~1100 °C)</text>
            <path d="M56 136 C120 74, 240 58, 650 48" fill="none" stroke="#087EA4" strokeWidth="2.5" />
            <text x="645" y="64" textAnchor="end" fill="#087EA4" fontSize="10" fontWeight="600">ISO 834-1 (crescente)</text>
            <path d="M56 136 C135 64, 245 44, 310 52 C410 70, 520 112, 650 132" fill="none" stroke="#0A2540" strokeWidth="2" strokeDasharray="5 3" />
            <text x="480" y="96" fill="#0A2540" fontSize="10">Paramétrica / Natural (resfriamento)</text>
          </>
        ) : (
          <>
            <path d="M56 140 Q120 120 175 30" fill="none" stroke="#EA580C" strokeWidth="2.4" />
            <text x="182" y="34" fill="#C2410C" fontSize="10" fontWeight="600">Ultrarrápido (75s)</text>
            <path d="M56 140 Q175 125 270 30" fill="none" stroke="#D97706" strokeWidth="2.2" />
            <text x="278" y="34" fill="#B45309" fontSize="10" fontWeight="600">Rápido (150s)</text>
            <path d="M56 140 Q260 130 415 30" fill="none" stroke="#087EA4" strokeWidth="2.2" />
            <text x="424" y="34" fill="#087EA4" fontSize="10" fontWeight="600">Médio (300s)</text>
            <path d="M56 140 Q360 134 610 38" fill="none" stroke="#0A2540" strokeWidth="2" strokeDasharray="4 3" />
            <text x="605" y="30" textAnchor="end" fill="#0A2540" fontSize="10">Lento (600s)</text>
          </>
        )}
      </svg>
      <figcaption className="mt-2.5 text-xs text-slate-500">
        {diagramKey === 'temp_time'
          ? 'DIAG-04 · Comparação qualitativa entre curvas nominais e curva natural com resfriamento · Use o Engineering Lab para traçado exato.'
          : 'DIAG-03 · Família de curvas parabólicas t² (Q̇ = α·t²) · Tempo de referência para atingir 1.055 kW.'}
      </figcaption>
    </figure>
  );
};
