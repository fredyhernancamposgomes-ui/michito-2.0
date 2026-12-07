import React from 'react';
import { Hammer, Package, Play, RotateCcw, Save, X } from 'lucide-react';
import { getItemDef, RECIPES } from '../game/gameData';
import { HudSnapshot } from '../game/gameEngine';
import { hasItems } from '../game/gameRules';
import { KINGDOM_STRUCTURES, STRUCTURE_ORDER, StructureKind } from '../game/michiData';

interface GameModalsProps {
  modal: 'build' | 'craft' | 'pause' | 'defeat' | null;
  hud: HudSnapshot;
  onClose: () => void;
  onSelectBlueprint: (kind: StructureKind) => void;
  onCraft: (recipeId: string) => void;
  onSave: () => void;
  onRestart: () => void;
}

export const GameModals: React.FC<GameModalsProps> = ({
  modal,
  hud,
  onClose,
  onSelectBlueprint,
  onCraft,
  onSave,
  onRestart,
}) => {
  if (!modal) return null;

  if (modal === 'build') {
    return (
      <div
        className="fixed inset-0 z-30 flex items-center justify-center bg-black/65 p-4"
        role="dialog"
        aria-modal="true"
        aria-label="Planos del Reino"
      >
        <div className="w-full max-w-2xl overflow-hidden rounded-xl border-2 border-[#d4ae66]/75 bg-[#1b1814] text-[#f5eedc] shadow-2xl">
          <div className="flex items-center justify-between border-b border-[#3a3126] bg-[#15120f] px-5 py-3.5">
            <div>
              <h2 className="flex items-center gap-2 font-serif text-lg font-bold text-[#ffe29e]">
                <Hammer className="h-5 w-5 text-[#ffd166]" />
                Planos del Reino
              </h2>
              <p className="text-xs text-[#cbbca1]">
                Elegí una estructura para colocar el plano: tus michis correrán a construirla solos.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar Planos"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#443a2e] bg-[#241f19] text-[#efe5cf] hover:bg-[#332b22] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2.5 p-4 sm:grid-cols-2 max-h-[70vh] overflow-y-auto">
            {STRUCTURE_ORDER.map((kind) => {
              const def = KINGDOM_STRUCTURES[kind];
              const affordable = hasItems(hud.inventory, def.cost);
              return (
                <div
                  key={kind}
                  className="flex flex-col justify-between rounded-lg border border-[#3a3228] bg-[#221d18] p-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-[#fbf2dc]">{def.name}</h3>
                      <span
                        className="h-3 w-3 rounded-full border border-black/50"
                        style={{ backgroundColor: def.color }}
                      />
                    </div>
                    <p className="mt-1 text-xs text-[#cfc2ab]">{def.desc}</p>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/10 pt-2">
                    <span className="text-[11px] text-[#e0d2b8]">
                      {Object.entries(def.cost)
                        .map(([k, v]) => `${v} ${k}`)
                        .join(' · ')}
                    </span>
                    <button
                      type="button"
                      disabled={!affordable}
                      onClick={() => {
                        onSelectBlueprint(kind);
                        onClose();
                      }}
                      className={`rounded px-2.5 py-1 text-xs font-bold ${
                        affordable
                          ? 'border border-[#f1ca74] bg-[#a96e24] text-[#1a1106] hover:brightness-110 cursor-pointer'
                          : 'border border-[#3a332a] bg-[#29231d] text-[#857a6b] cursor-not-allowed'
                      }`}
                    >
                      Colocar
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (modal === 'craft') {
    const invEntries = Object.entries(hud.inventory).filter(([, qty]) => qty > 0);
    return (
      <div
        className="fixed inset-0 z-30 flex items-center justify-center bg-black/65 p-4"
        role="dialog"
        aria-modal="true"
        aria-label="Mochila y Taller de Crafteo"
      >
        <div className="w-full max-w-2xl overflow-hidden rounded-xl border-2 border-[#c2a46c]/75 bg-[#1b1814] text-[#f5eedc] shadow-2xl">
          <div className="flex items-center justify-between border-b border-[#3a3126] bg-[#15120f] px-5 py-3.5">
            <h2 className="flex items-center gap-2 font-serif text-lg font-bold text-[#ffe29e]">
              <Package className="h-5 w-5 text-[#d9b672]" />
              Mochila y Taller del Reino
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar Taller"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#443a2e] bg-[#241f19] text-[#efe5cf] hover:bg-[#332b22] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="p-4 max-h-[72vh] overflow-y-auto space-y-4">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#c9b898] mb-2">
                Suministros del Reino
              </h3>
              <div className="flex flex-wrap gap-2">
                {invEntries.length === 0 ? (
                  <span className="text-xs text-[#9c8f7a]">Sin suministros todavía.</span>
                ) : (
                  invEntries.map(([id, qty]) => {
                    const item = getItemDef(id);
                    return (
                      <div
                        key={id}
                        className="flex items-center gap-1.5 rounded border border-[#3d342a] bg-[#241f19] px-2.5 py-1 text-xs font-semibold"
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-xs"
                          style={{ backgroundColor: item?.color ?? '#c8b896' }}
                        />
                        <span>{item?.name ?? id}</span>
                        <span className="font-mono text-[#ffd166]">x{qty}</span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#c9b898] mb-2">
                Recetas de Equipo
              </h3>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {RECIPES.map((r) => {
                  const outItem = getItemDef(r.out);
                  const canCraft = hasItems(hud.inventory, r.cost);
                  return (
                    <div
                      key={r.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#383026] bg-[#221d17] p-2.5"
                    >
                      <div>
                        <div className="text-sm font-bold text-[#fbf2dc]">
                          {outItem?.name ?? r.out}
                          {r.amount > 1 ? ` x${r.amount}` : ''}
                        </div>
                        <div className="text-[11px] text-[#c7b99f]">
                          {Object.entries(r.cost)
                            .map(([k, v]) => `${v} ${k}`)
                            .join(' · ')}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!canCraft}
                        onClick={() => onCraft(r.id)}
                        className={`rounded px-2.5 py-1 text-xs font-bold ${
                          canCraft
                            ? 'border border-[#f1ca74] bg-[#a96e24] text-[#1a1106] hover:brightness-110 cursor-pointer'
                            : 'border border-[#383129] bg-[#29231d] text-[#84796a] cursor-not-allowed'
                        }`}
                      >
                        Crear
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (modal === 'pause') {
    return (
      <div
        className="fixed inset-0 z-30 flex items-center justify-center bg-black/68 p-4"
        role="dialog"
        aria-modal="true"
        aria-label="Juego en Pausa"
      >
        <div className="w-full max-w-sm rounded-xl border-2 border-[#d4ae66]/75 bg-[#1b1814] p-6 text-center text-[#f5eedc] shadow-2xl">
          <h2 className="font-serif text-2xl font-bold text-[#ffe29e]">Pausa</h2>
          <p className="mt-1 text-xs text-[#cbbca1]">
            Día {hud.day} · {hud.unlockedIds.length}/{hud.totalMichis} Michis · Puntaje {hud.score}
          </p>

          <div className="mt-5 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="flex items-center justify-center gap-2 rounded-lg border border-[#f1ca74] bg-[#b87b2b] px-4 py-2.5 text-sm font-extrabold text-[#1a1106] hover:brightness-110 cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              Reanudar
            </button>
            <button
              type="button"
              onClick={() => {
                onSave();
                onClose();
              }}
              className="flex items-center justify-center gap-2 rounded-lg border border-[#5a4e3f] bg-[#27221b] px-4 py-2 text-sm font-bold text-[#f3e8ce] hover:bg-[#352e25] cursor-pointer"
            >
              <Save className="h-4 w-4" />
              Guardar Reino
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="flex items-center justify-center gap-2 rounded-lg border border-[#6e3a34] bg-[#2d1a18] px-4 py-2 text-sm font-bold text-[#ffcdc7] hover:bg-[#3f2320] cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              Reiniciar Reino
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Reino Caído"
    >
      <div className="w-full max-w-sm rounded-xl border-2 border-[#d96c5a] bg-[#1e1514] p-6 text-center text-[#f7eae5] shadow-2xl">
        <h2 className="font-serif text-2xl font-bold text-[#ff9f8e]">¡El Reino cayó!</h2>
        <p className="mt-2 text-xs text-[#d6bdb5]">
          Resististe hasta el Día {hud.day} con {hud.unlockedIds.length} michis y {hud.score} puntos.
        </p>
        <button
          type="button"
          onClick={onRestart}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg border border-[#f1ca74] bg-[#b87b2b] px-4 py-2.5 text-sm font-extrabold text-[#1a1106] hover:brightness-110 cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" />
          Volver a Intentar
        </button>
      </div>
    </div>
  );
};
