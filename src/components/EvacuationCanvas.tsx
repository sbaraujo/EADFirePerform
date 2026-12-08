import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, ShieldAlert } from 'lucide-react';

export interface EvacSnapshot {
  occupants: number;
  exitCount: 1 | 2;
  exitWidthM: number;
  exit2Blocked: boolean;
  simTimeSec: number;
  evacuated: number;
  remaining: number;
  evacFlowRate: number;
  estimatedTotalSec: number;
  completed: boolean;
}

interface Agent {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  speed: number;
  preMoveSec: number;
  targetExit: 0 | 1;
  exited: boolean;
  exitTime: number;
}

interface EvacuationCanvasProps {
  occupants: number;
  exitCount: 1 | 2;
  exitWidthM: number;
  exit2Blocked: boolean;
  preMoveMeanSec: number;
  onSnapshot?: (snap: EvacSnapshot) => void;
}

// Room physical dimensions: 24 m × 14 m mapped to 720 × 420 px (30 px/m)
const ROOM_W_M = 24;
const ROOM_H_M = 14;
const SCALE = 30;
const CANVAS_W = ROOM_W_M * SCALE;
const CANVAS_H = ROOM_H_M * SCALE;
const WALL_PAD = 36;

export const EvacuationCanvas: React.FC<EvacuationCanvasProps> = ({
  occupants,
  exitCount,
  exitWidthM,
  exit2Blocked,
  preMoveMeanSec,
  onSnapshot,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const agentsRef = useRef<Agent[]>([]);
  const simTimeRef = useRef<number>(0);
  const runningRef = useRef<boolean>(false);
  const speedMultRef = useRef<number>(2);
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number | null>(null);

  const [running, setRunning] = useState(false);
  const [speedMult, setSpeedMult] = useState<1 | 2 | 4>(2);
  const [hud, setHud] = useState<EvacSnapshot>({
    occupants,
    exitCount,
    exitWidthM,
    exit2Blocked,
    simTimeSec: 0,
    evacuated: 0,
    remaining: occupants,
    evacFlowRate: 0,
    estimatedTotalSec: 0,
    completed: false,
  });

  const getExits = useCallback(() => {
    const rightX = CANVAS_W - WALL_PAD;
    const widthPx = Math.max(24, Math.min(84, exitWidthM * SCALE));
    const exit1 = { x: rightX, y: exitCount === 2 ? CANVAS_H * 0.32 : CANVAS_H * 0.5, widthPx, blocked: false };
    const exit2 = { x: rightX, y: CANVAS_H * 0.68, widthPx, blocked: exit2Blocked };
    return exitCount === 2 ? [exit1, exit2] : [exit1];
  }, [exitCount, exitWidthM, exit2Blocked]);

  const computeAnalyticalEstimate = useCallback(() => {
    const activeExits = exitCount === 2 && !exit2Blocked ? 2 : 1;
    const we = Math.max(0.4, exitWidthM - 0.3); // SFPE boundary layer 0.15 m each side
    const maxFlow = 1.3 * we * activeExits; // p/s approx (SFPE door)
    const meanTravel = 14 / 1.1; // approx 12.7 s
    return preMoveMeanSec + meanTravel + occupants / Math.max(0.3, maxFlow);
  }, [exitCount, exit2Blocked, exitWidthM, occupants, preMoveMeanSec]);

  const spawnAgents = useCallback(() => {
    const list: Agent[] = [];
    const exits = getExits();
    const minX = WALL_PAD + 18;
    const maxX = CANVAS_W - WALL_PAD - 150;
    const minY = WALL_PAD + 18;
    const maxY = CANVAS_H - WALL_PAD - 18;

    // Deterministic-ish seeded distribution so resets feel realistic yet varied
    for (let i = 0; i < occupants; i++) {
      let x = minX + Math.random() * (maxX - minX);
      let y = minY + Math.random() * (maxY - minY);
      // Avoid central obstacle (partition desk block)
      if (x > 250 && x < 380 && y > 155 && y < 265) {
        y = y < 210 ? 135 : 285;
      }
      const speedMps = 0.95 + Math.random() * 0.45; // 0.95–1.40 m/s
      const preMove = Math.max(0, preMoveMeanSec * (0.4 + Math.random() * 1.1));
      let targetExit: 0 | 1 = 0;
      if (exits.length === 2 && !exits[1].blocked) {
        const d0 = Math.hypot(exits[0].x - x, exits[0].y - y);
        const d1 = Math.hypot(exits[1].x - x, exits[1].y - y);
        targetExit = d1 < d0 ? 1 : 0;
      }
      list.push({
        x,
        y,
        vx: 0,
        vy: 0,
        radius: 6.2, // ~0.41 m shoulder diameter
        speed: speedMps * SCALE,
        preMoveSec: preMove,
        targetExit,
        exited: false,
        exitTime: 0,
      });
    }
    agentsRef.current = list;
    simTimeRef.current = 0;
    const est = computeAnalyticalEstimate();
    const snap: EvacSnapshot = {
      occupants,
      exitCount,
      exitWidthM,
      exit2Blocked,
      simTimeSec: 0,
      evacuated: 0,
      remaining: occupants,
      evacFlowRate: 0,
      estimatedTotalSec: est,
      completed: false,
    };
    setHud(snap);
    onSnapshot?.(snap);
  }, [occupants, exitCount, exitWidthM, exit2Blocked, preMoveMeanSec, getExits, computeAnalyticalEstimate, onSnapshot]);

  const drawScene = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const exits = getExits();

    // Clean technical slate background
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Subtle 2 m architectural grid
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    for (let x = WALL_PAD; x <= CANVAS_W - WALL_PAD; x += SCALE * 2) {
      ctx.beginPath();
      ctx.moveTo(x, WALL_PAD);
      ctx.lineTo(x, CANVAS_H - WALL_PAD);
      ctx.stroke();
    }
    for (let y = WALL_PAD; y <= CANVAS_H - WALL_PAD; y += SCALE * 2) {
      ctx.beginPath();
      ctx.moveTo(WALL_PAD, y);
      ctx.lineTo(CANVAS_W - WALL_PAD, y);
      ctx.stroke();
    }

    // Safe exterior discharge zone
    ctx.fillStyle = '#ECFDF5';
    ctx.fillRect(CANVAS_W - WALL_PAD, WALL_PAD, WALL_PAD - 4, CANVAS_H - WALL_PAD * 2);
    ctx.save();
    ctx.translate(CANVAS_W - 14, CANVAS_H / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#047857';
    ctx.font = '600 10px "DM Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ÁREA SEGURA / DESCARGA', 0, 0);
    ctx.restore();

    // Central architectural obstacle (ilha / núcleo técnico)
    ctx.fillStyle = '#E2E8F0';
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 1.5;
    ctx.fillRect(260, 165, 110, 90);
    ctx.strokeRect(260, 165, 110, 90);
    ctx.fillStyle = '#475569';
    ctx.font = '600 10px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('OBSTÁCULO', 315, 207);
    ctx.font = '400 9px "IBM Plex Mono", monospace';
    ctx.fillText('3,7 × 3,0 m', 315, 221);

    // Room perimeter walls
    ctx.strokeStyle = '#0A2540';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(WALL_PAD, WALL_PAD);
    ctx.lineTo(CANVAS_W - WALL_PAD, WALL_PAD);
    ctx.moveTo(WALL_PAD, WALL_PAD);
    ctx.lineTo(WALL_PAD, CANVAS_H - WALL_PAD);
    ctx.lineTo(CANVAS_W - WALL_PAD, CANVAS_H - WALL_PAD);
    ctx.stroke();

    // Right wall segmented around exits
    const sortedExits = [...exits].sort((a, b) => a.y - b.y);
    let cursorY = WALL_PAD;
    ctx.strokeStyle = '#0A2540';
    ctx.lineWidth = 5;
    for (const ex of sortedExits) {
      const topGap = ex.y - ex.widthPx / 2;
      const botGap = ex.y + ex.widthPx / 2;
      ctx.beginPath();
      ctx.moveTo(CANVAS_W - WALL_PAD, cursorY);
      ctx.lineTo(CANVAS_W - WALL_PAD, topGap);
      ctx.stroke();

      // Draw door leaf / blocked sign
      if (ex.blocked) {
        ctx.fillStyle = 'rgba(220, 38, 38, 0.16)';
        ctx.fillRect(CANVAS_W - WALL_PAD - 8, topGap, 16, ex.widthPx);
        ctx.strokeStyle = '#DC2626';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(CANVAS_W - WALL_PAD - 6, topGap + 4);
        ctx.lineTo(CANVAS_W - WALL_PAD + 6, botGap - 4);
        ctx.moveTo(CANVAS_W - WALL_PAD + 6, topGap + 4);
        ctx.lineTo(CANVAS_W - WALL_PAD - 6, botGap - 4);
        ctx.stroke();
        ctx.fillStyle = '#B91C1C';
        ctx.font = '700 9px "IBM Plex Mono", monospace';
        ctx.textAlign = 'right';
        ctx.fillText('BLOQUEADA', CANVAS_W - WALL_PAD - 14, ex.y + 3);
      } else {
        ctx.fillStyle = 'rgba(16, 185, 129, 0.22)';
        ctx.fillRect(CANVAS_W - WALL_PAD - 4, topGap, 8, ex.widthPx);
        ctx.strokeStyle = '#059669';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(CANVAS_W - WALL_PAD, topGap);
        ctx.lineTo(CANVAS_W - WALL_PAD + 14, topGap - 6);
        ctx.stroke();
        ctx.fillStyle = '#047857';
        ctx.font = '700 9px "IBM Plex Mono", monospace';
        ctx.textAlign = 'right';
        ctx.fillText(`SAÍDA (${exitWidthM.toFixed(2)}m)`, CANVAS_W - WALL_PAD - 10, topGap - 5);
      }
      ctx.strokeStyle = '#0A2540';
      ctx.lineWidth = 5;
      cursorY = botGap;
    }
    ctx.beginPath();
    ctx.moveTo(CANVAS_W - WALL_PAD, cursorY);
    ctx.lineTo(CANVAS_W - WALL_PAD, CANVAS_H - WALL_PAD);
    ctx.stroke();

    // Scale label & dimensions
    ctx.fillStyle = '#334155';
    ctx.font = '500 10px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`COMPARTIMENTO DIDÁTICO: ${ROOM_W_M} m × ${ROOM_H_M} m (${ROOM_W_M * ROOM_H_M} m²) · Grade = 2 m`, WALL_PAD, 22);
    ctx.textAlign = 'right';
    ctx.fillText(`t = ${simTimeRef.current.toFixed(1)} s`, CANVAS_W - WALL_PAD, 22);

    // Agents
    const t = simTimeRef.current;
    for (const ag of agentsRef.current) {
      if (ag.exited) continue;
      const inPreMove = t < ag.preMoveSec;
      const speedMag = Math.hypot(ag.vx, ag.vy);
      const isQueued = !inPreMove && speedMag < ag.speed * 0.32;

      ctx.beginPath();
      ctx.arc(ag.x, ag.y, ag.radius, 0, Math.PI * 2);
      if (inPreMove) {
        ctx.fillStyle = '#94A3B8'; // waiting / pre-movement
      } else if (isQueued) {
        ctx.fillStyle = '#EA580C'; // bottleneck congestion
      } else {
        ctx.fillStyle = '#087EA4'; // free movement
      }
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }

    // Legend bar at bottom margin
    const ly = CANVAS_H - 14;
    const items = [
      { color: '#94A3B8', label: 'Pré-movimento' },
      { color: '#087EA4', label: 'Fluxo livre' },
      { color: '#EA580C', label: 'Fila / gargalo' },
    ];
    let lx = WALL_PAD;
    for (const it of items) {
      ctx.beginPath();
      ctx.arc(lx + 5, ly - 3, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = it.color;
      ctx.fill();
      ctx.fillStyle = '#334155';
      ctx.font = '500 10px "DM Sans", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(it.label, lx + 14, ly);
      lx += 112;
    }
  }, [getExits, exitWidthM]);

  const stepPhysics = useCallback(
    (dt: number) => {
      const exits = getExits();
      const agents = agentsRef.current;
      const t = simTimeRef.current;

      // Update active exits assignment if blocked toggled during run
      for (const ag of agents) {
        if (ag.exited) continue;
        if (ag.targetExit === 1 && (exits.length === 1 || exits[1].blocked)) {
          ag.targetExit = 0;
        }
      }

      for (let i = 0; i < agents.length; i++) {
        const a = agents[i];
        if (a.exited) continue;
        if (t < a.preMoveSec) {
          a.vx = 0;
          a.vy = 0;
          continue;
        }

        const exit = exits[a.targetExit] ?? exits[0];
        let goalX = exit.x + 12;
        let goalY = exit.y;

        // Steer cleanly around central obstacle
        if (a.x < 375 && a.x > 210 && a.y > 152 && a.y < 268) {
          goalX = 385;
          goalY = a.y < 210 ? 142 : 278;
        }

        const dx = goalX - a.x;
        const dy = goalY - a.y;
        const dist = Math.hypot(dx, dy) || 1;

        let fx = (dx / dist) * a.speed;
        let fy = (dy / dist) * a.speed;

        // Neighbor pairwise repulsion (social force approximation)
        for (let j = 0; j < agents.length; j++) {
          if (i === j) continue;
          const b = agents[j];
          if (b.exited) continue;
          const rx = a.x - b.x;
          const ry = a.y - b.y;
          const d = Math.hypot(rx, ry);
          const minDist = a.radius + b.radius + 2.2;
          if (d > 0.001 && d < minDist * 1.45) {
            const overlap = minDist * 1.45 - d;
            const push = (overlap / minDist) * (d < minDist ? 140 : 42);
            fx += (rx / d) * push;
            fy += (ry / d) * push;
          }
        }

        // Clamp speed to individual max walking speed
        const mag = Math.hypot(fx, fy);
        if (mag > a.speed) {
          fx = (fx / mag) * a.speed;
          fy = (fy / mag) * a.speed;
        }

        a.vx = fx;
        a.vy = fy;
      }

      // Integrate positions and resolve solid boundaries
      let evacuated = 0;
      for (const a of agents) {
        if (a.exited) {
          evacuated++;
          continue;
        }
        a.x += a.vx * dt;
        a.y += a.vy * dt;

        // Central obstacle collision
        if (a.x + a.radius > 260 && a.x - a.radius < 370 && a.y + a.radius > 165 && a.y - a.radius < 255) {
          const penTop = Math.abs(a.y - 165);
          const penBot = Math.abs(255 - a.y);
          const penLeft = Math.abs(a.x - 260);
          if (penLeft < penTop && penLeft < penBot) {
            a.x = 260 - a.radius;
          } else if (penTop < penBot) {
            a.y = 165 - a.radius;
          } else {
            a.y = 255 + a.radius;
          }
        }

        // Left, top, bottom walls
        if (a.x < WALL_PAD + a.radius + 2) a.x = WALL_PAD + a.radius + 2;
        if (a.y < WALL_PAD + a.radius + 2) a.y = WALL_PAD + a.radius + 2;
        if (a.y > CANVAS_H - WALL_PAD - a.radius - 2) a.y = CANVAS_H - WALL_PAD - a.radius - 2;

        // Right wall & exits
        const rightWall = CANVAS_W - WALL_PAD;
        const inOpenExit = exits.some(
          (ex) => !ex.blocked && Math.abs(a.y - ex.y) <= ex.widthPx / 2 - a.radius * 0.4
        );

        if (inOpenExit) {
          if (a.x > rightWall + 8) {
            a.exited = true;
            a.exitTime = simTimeRef.current;
            evacuated++;
          }
        } else if (a.x > rightWall - a.radius - 2) {
          a.x = rightWall - a.radius - 2;
        }
      }

      simTimeRef.current += dt;
      return evacuated;
    },
    [getExits]
  );

  // Respawn when geometric/population inputs change
  useEffect(() => {
    runningRef.current = false;
    setRunning(false);
    spawnAgents();
    drawScene();
  }, [occupants, exitCount, exitWidthM, exit2Blocked, preMoveMeanSec, spawnAgents, drawScene]);

  useEffect(() => {
    speedMultRef.current = speedMult;
  }, [speedMult]);

  useEffect(() => {
    if (!running) {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      lastFrameRef.current = null;
      return;
    }

    let hudTick = 0;
    const loop = (now: number) => {
      if (!runningRef.current) return;
      if (lastFrameRef.current === null) lastFrameRef.current = now;
      const realDt = Math.min(0.05, (now - lastFrameRef.current) / 1000);
      lastFrameRef.current = now;

      const subSteps = 3;
      const simDt = (realDt * speedMultRef.current) / subSteps;
      let evacuated = 0;
      for (let s = 0; s < subSteps; s++) {
        evacuated = stepPhysics(simDt);
      }
      drawScene();

      hudTick++;
      const completed = evacuated >= occupants;
      if (hudTick % 6 === 0 || completed) {
        const effTime = Math.max(0.1, simTimeRef.current - preMoveMeanSec * 0.5);
        const snap: EvacSnapshot = {
          occupants,
          exitCount,
          exitWidthM,
          exit2Blocked,
          simTimeSec: simTimeRef.current,
          evacuated,
          remaining: Math.max(0, occupants - evacuated),
          evacFlowRate: evacuated > 0 ? evacuated / effTime : 0,
          estimatedTotalSec: computeAnalyticalEstimate(),
          completed,
        };
        setHud(snap);
        onSnapshot?.(snap);
      }

      if (completed) {
        runningRef.current = false;
        setRunning(false);
        return;
      }

      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [running, occupants, exitCount, exitWidthM, exit2Blocked, preMoveMeanSec, stepPhysics, drawScene, computeAnalyticalEstimate, onSnapshot]);

  const togglePlay = () => {
    if (hud.completed) {
      spawnAgents();
      drawScene();
    }
    const next = !runningRef.current;
    runningRef.current = next;
    setRunning(next);
  };

  const handleReset = () => {
    runningRef.current = false;
    setRunning(false);
    spawnAgents();
    drawScene();
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#DCE3EC] bg-white px-4 py-2.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={togglePlay}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#0A2540] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#103558] transition-colors whitespace-nowrap shrink-0"
          >
            {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {running ? 'Pausar' : hud.completed ? 'Simular novamente' : 'Iniciar simulação'}
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#DCE3EC] bg-white px-3 py-1.5 text-xs font-medium text-[#0A2540] hover:bg-[#F6F8FB] transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reiniciar
          </button>
        </div>

        <div className="flex items-center gap-1.5 text-xs text-slate-600">
          <span>Velocidade:</span>
          {([1, 2, 4] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setSpeedMult(m)}
              className={`rounded px-2 py-1 text-xs font-mono font-medium transition-colors ${
                speedMult === m
                  ? 'bg-[#087EA4] text-white'
                  : 'border border-[#DCE3EC] bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {m}×
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-[#DCE3EC] bg-white">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          className="w-full h-auto block"
          aria-label="Simulação 2D simplificada de evacuação de agentes"
        />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-lg border border-[#DCE3EC] bg-white p-3">
          <div className="text-xs text-slate-500">Tempo simulado</div>
          <div className="mt-1 font-mono text-lg font-semibold text-[#0A2540] tabular-nums">
            {hud.simTimeSec.toFixed(1)} s
          </div>
        </div>
        <div className="rounded-lg border border-[#DCE3EC] bg-white p-3">
          <div className="text-xs text-slate-500">Evacuados / Total</div>
          <div className="mt-1 font-mono text-lg font-semibold text-emerald-700 tabular-nums">
            {hud.evacuated} / {hud.occupants}
          </div>
        </div>
        <div className="rounded-lg border border-[#DCE3EC] bg-white p-3">
          <div className="text-xs text-slate-500">Taxa média efetiva</div>
          <div className="mt-1 font-mono text-lg font-semibold text-[#087EA4] tabular-nums">
            {hud.evacFlowRate.toFixed(2)} p/s
          </div>
        </div>
        <div className="rounded-lg border border-[#DCE3EC] bg-white p-3">
          <div className="text-xs text-slate-500">Estimativa analítica SFPE</div>
          <div className="mt-1 font-mono text-lg font-semibold text-[#EA580C] tabular-nums">
            {hud.estimatedTotalSec.toFixed(1)} s
          </div>
        </div>
      </div>

      {exitCount === 2 && exit2Blocked && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
          <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <span>
            Cenário de contingência ativo: a Saída 2 está bloqueada, redirecionando 100% da população para a Saída 1 (análise de redundância e formação de fila).
          </span>
        </div>
      )}
    </div>
  );
};
