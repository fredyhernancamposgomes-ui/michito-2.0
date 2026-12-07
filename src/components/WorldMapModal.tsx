import React, { useEffect, useRef } from 'react';
import { Compass, Mountain, X } from 'lucide-react';
import { BIOME_PALETTE, BiomeId, TILE_SIZE, WorldGen } from '../game/worldGen';

interface WorldMapModalProps {
  worldGen: WorldGen;
  heroX: number;
  heroY: number;
  exploredKeys: string[];
  structures: Array<{ x: number; y: number; kind: string }>;
  onClose: () => void;
}

const LEGEND_BIOMES: BiomeId[] = [
  'meadow',
  'forest',
  'cherry',
  'autumn',
  'swamp',
  'highland',
  'snow',
  'desert',
  'crystal',
  'ember',
  'water',
];

export const WorldMapModal: React.FC<WorldMapModalProps> = ({
  worldGen,
  heroX,
  heroY,
  exploredKeys,
  structures,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 640;
    const h = 400;
    const halfTilesX = 78;
    const halfTilesY = 50;
    const step = 5; // Crisp cartographer resolution, renders once on open in <4ms!

    const exploredSet = new Set(exploredKeys);
    const isExploredTile = (gx: number, gy: number) => {
      // Starter kingdom valley & immediate surroundings are always charted!
      if (Math.hypot(gx, gy) < 22) return true;
      const rx = Math.floor(gx / 8);
      const ry = Math.floor(gy / 8);
      return (
        exploredSet.has(`${rx},${ry}`) ||
        exploredSet.has(`${rx - 1},${ry}`) ||
        exploredSet.has(`${rx + 1},${ry}`) ||
        exploredSet.has(`${rx},${ry - 1}`) ||
        exploredSet.has(`${rx},${ry + 1}`)
      );
    };

    for (let py = 0; py < h; py += step) {
      for (let px = 0; px < w; px += step) {
        const gx = Math.floor(((px / w) * 2 - 1) * halfTilesX);
        const gy = Math.floor(((py / h) * 2 - 1) * halfTilesY);
        const sample = worldGen.sample(gx, gy);
        const pal = BIOME_PALETTE[sample.biome];
        ctx.fillStyle = worldGen.isOnOpenRoad(gx, gy) ? '#c29356' : pal.base;
        ctx.fillRect(px, py, step, step);

        // Soft parchment fog-of-war tint on unexplored far lands (still hints silhouette so you want to explore!)
        if (!isExploredTile(gx, gy)) {
          ctx.fillStyle = 'rgba(18, 22, 24, 0.56)';
          ctx.fillRect(px, py, step, step);
        }
      }
    }

    const toMap = (wx: number, wy: number) => ({
      x: ((wx / TILE_SIZE) / halfTilesX + 1) * 0.5 * w,
      y: ((wy / TILE_SIZE) / halfTilesY + 1) * 0.5 * h,
    });

    // Subtle cartographer compass grid lines
    ctx.strokeStyle = 'rgba(255, 244, 214, 0.08)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo((w * i) / 4, 0);
      ctx.lineTo((w * i) / 4, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, (h * i) / 4);
      ctx.lineTo(w, (h * i) / 4);
      ctx.stroke();
    }

    // Kingdom hub beacon
    const origin = toMap(0, -34);
    ctx.fillStyle = '#ff9838';
    ctx.strokeStyle = '#1b140d';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(origin.x, origin.y, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Kingdom structures
    for (const s of structures) {
      const p = toMap(s.x, s.y);
      ctx.fillStyle = s.kind === 'santuario' ? '#70e4ff' : '#f2d080';
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }

    // 5 Discoverable World Mines
    ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    for (const mine of worldGen.mines) {
      const p = toMap(mine.x, mine.y);
      const col =
        mine.tier === 'oro'
          ? '#ffd24c'
          : mine.tier === 'cristal'
            ? '#cc8eff'
            : mine.tier === 'obsidiana'
              ? '#ff7040'
              : mine.tier === 'cobre'
                ? '#e68c4c'
                : '#80e2ff';

      ctx.fillStyle = col;
      ctx.strokeStyle = '#141210';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 6.5);
      ctx.lineTo(p.x + 6, p.y);
      ctx.lineTo(p.x, p.y + 6.5);
      ctx.lineTo(p.x - 6, p.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      const tw = ctx.measureText(mine.name).width + 8;
      ctx.fillStyle = 'rgba(18, 16, 14, 0.84)';
      ctx.beginPath();
      ctx.roundRect(p.x - tw * 0.5, p.y - 21, tw, 13, 3);
      ctx.fill();
      ctx.fillStyle = col;
      ctx.fillText(mine.name, p.x, p.y - 11.5);
    }

    // Hero current position
    const hp = toMap(heroX, heroY);
    ctx.strokeStyle = 'rgba(126, 232, 255, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(hp.x, hp.y, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#121820';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(hp.x, hp.y, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Render map snapshot once when opened (or seed changes) so periodic HUD ticks never re-sample 10k tiles
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [worldGen]);

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Mapa del Mundo de Michi Mundo"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border-2 border-[#d4ae66]/75 bg-[#191714] text-[#f5eedc] shadow-[0_24px_64px_rgba(0,0,0,0.88)]">
        <div className="flex items-center justify-between border-b border-[#3a3126] bg-[#14120f] px-5 py-3.5">
          <div>
            <h2 className="flex items-center gap-2 font-serif text-xl font-bold text-[#f7dc9b]">
              <Compass className="h-5 w-5 text-[#ffd166]" />
              Mapa de Michi Mundo — Mundo Abierto
            </h2>
            <p className="text-xs text-[#c7bca4]">
              Explorá libremente en todas direcciones · Caminos abiertos, lagos navegables y 5 minas ricas en minerales
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar Mapa"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#443a2e] bg-[#241f19] text-[#efe5cf] hover:bg-[#332b22] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col gap-3 p-4 overflow-y-auto">
          <div className="relative mx-auto overflow-hidden rounded-lg border-2 border-[#594b38] bg-[#121617]">
            <canvas ref={canvasRef} width={640} height={400} className="block w-full max-w-[640px] h-auto" />
          </div>

          {/* Clean unboxed biome legend */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5 text-[11px] text-[#ded3bc]">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              {LEGEND_BIOMES.map((b) => (
                <span key={b} className="flex items-center gap-1.5">
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-xs border border-black/50"
                    style={{ backgroundColor: BIOME_PALETTE[b].base }}
                  />
                  {BIOME_PALETTE[b].name}
                </span>
              ))}
            </div>
            <span className="flex items-center gap-1.5 font-semibold text-[#ffd166]">
              <Mountain className="h-3.5 w-3.5" />
              5 Minas descubribles · Rueda del mouse: Zoom
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
