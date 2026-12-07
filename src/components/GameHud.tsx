import React from 'react';
import {
  Backpack,
  Compass,
  Crown,
  Hammer,
  Heart,
  Moon,
  Pause,
  Pickaxe,
  Shield,
  Sparkles,
  Sun,
  Swords,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CommandTarget } from '../game/colonySim';
import { HudSnapshot } from '../game/gameEngine';
import { MichiOrderKind, MichiSquad } from '../game/michiData';
import { WorldGen } from '../game/worldGen';
import { MichiAvatar } from './MichiAvatar';
import { Minimap } from './Minimap';

interface GameHudProps {
  hud: HudSnapshot;
  worldGen: WorldGen | null;
  onTriggerAbility: () => void;
  onTriggerInteract: () => void;
  onOrderShortcut: (kind: MichiOrderKind) => void;
  onSelectTarget: (target: CommandTarget) => void;
  onSwitchHero: (instanceId: string) => void;
  onOpenModal: (modal: 'sanctuary' | 'build' | 'craft' | 'pause' | 'map') => void;
  onToggleMute: () => void;
  onCallWave: () => void;
}

const SQUAD_LABELS: Record<MichiSquad, string> = {
  recolectores: 'Recolect.',
  constructores: 'Constr.',
  guardia: 'Guardia',
};

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  worldGen,
  onTriggerAbility,
  onTriggerInteract,
  onOrderShortcut,
  onSelectTarget,
  onSwitchHero,
  onOpenModal,
  onToggleMute,
  onCallWave,
}) => {
  // 5 crisp RPG hearts mapped to current Hero HP
  const totalHearts = 5;
  const hpRatio = Math.max(0, Math.min(1, hud.health / Math.max(1, hud.maxHealth)));
  const filledHearts = Math.ceil(hpRatio * totalHearts);

  const abilityReady = hud.heroAbilityCd <= 0.05;
  const cdPercent =
    hud.heroAbilityMaxCd > 0
      ? Math.min(100, Math.max(0, (hud.heroAbilityCd / hud.heroAbilityMaxCd) * 100))
      : 0;

  const targetSummary =
    hud.selectedTarget.scope === 'all'
      ? 'Toda la manada'
      : hud.selectedTarget.scope === 'squad'
        ? `Grupo: ${SQUAD_LABELS[hud.selectedTarget.squad]}`
        : `Michi: ${
            hud.michis.find((m) => m.instanceId === (hud.selectedTarget as { scope: 'single'; instanceId: string }).instanceId)
              ?.name ?? '1 michi'
          }`;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {/* TOP-LEFT: Crisp RPG Hearts + Inline Resources (matches reference screenshot) */}
      <div className="absolute top-3.5 left-4 flex flex-col gap-1.5">
        <div className="flex items-center gap-1" aria-label={`Salud ${hud.health} de ${hud.maxHealth}`}>
          {Array.from({ length: totalHearts }).map((_, i) => {
            const full = i < filledHearts;
            return (
              <Heart
                key={i}
                className={`h-5 w-5 drop-shadow-[0_2px_2px_rgba(0,0,0,0.85)] transition-transform ${
                  full ? 'fill-[#e84a5f] text-[#3a1118]' : 'fill-[#282120]/70 text-[#191413]'
                }`}
                strokeWidth={2.2}
              />
            );
          })}
          <span className="ml-2 text-xs font-bold tracking-wide text-[#fbf1d6] drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
            {hud.heroName}
          </span>
        </div>

        {/* Lightweight inline resource strip (no bulky panel!) */}
        <div className="flex items-center gap-3 text-xs font-bold text-[#f6ebd0] drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
          <span title="Madera" className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-xs bg-[#b97e46] border border-[#2d1c0d]" />
            {hud.inventory.madera ?? 0}
          </span>
          <span title="Piedra" className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-xs bg-[#9aa09a] border border-[#232624]" />
            {hud.inventory.piedra ?? 0}
          </span>
          <span title="Mineral" className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-xs bg-[#6fd6eb] border border-[#183942]" />
            {hud.inventory.mineral ?? 0}
          </span>
          <span title="Fibra" className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-xs bg-[#8bc34a] border border-[#243812]" />
            {hud.inventory.fibra ?? 0}
          </span>
          <span title="Gel / Botín" className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-xs bg-[#d689ff] border border-[#3a1a4d]" />
            {hud.inventory.gel ?? 0}
          </span>
        </div>
      </div>

      {/* TOP-RIGHT: Fantasy Serif Zone Title + Subtle Day/Clock & Utility Icons (matches reference!) */}
      <div className="absolute top-3.5 right-4 flex flex-col items-end gap-1.5">
        <div
          className="font-serif text-lg sm:text-xl font-bold uppercase tracking-[0.14em] text-[#f7ecd0]"
          style={{ textShadow: '0 2px 6px rgba(0,0,0,0.92), 0 1px 0 #1f1912' }}
        >
          {hud.biomeName}
        </div>

        <div className="flex items-center gap-2 pointer-events-auto">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-[#eee3c7] drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
            {hud.isNight ? (
              <Moon className="h-3.5 w-3.5 text-[#9fd4ff]" />
            ) : (
              <Sun className="h-3.5 w-3.5 text-[#ffd166]" />
            )}
            Día {hud.day} · {hud.clock}
          </span>

          {hud.waveActive ? (
            <span className="rounded border border-[#ff8066]/70 bg-[#4a1814]/85 px-2 py-0.5 text-[11px] font-bold text-[#ffd2c7]">
              Oleada {hud.waveNumber} · {hud.enemiesAlive}
            </span>
          ) : (
            <button
              type="button"
              onClick={onCallWave}
              title="Llamar una oleada de prueba ahora"
              aria-label="Llamar oleada"
              className="flex items-center gap-1 rounded border border-[#c99b52]/60 bg-[#231d17]/82 px-2 py-0.5 text-[11px] font-semibold text-[#f3dfb2] hover:bg-[#382d22] cursor-pointer"
            >
              <Swords className="h-3 w-3 text-[#ff9f66]" />
              Asalto
            </button>
          )}

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={hud.muted ? 'Activar sonido' : 'Silenciar sonido'}
            className="flex h-7 w-7 items-center justify-center rounded border border-[#b99b6b]/55 bg-[#1b1815]/82 text-[#efe4cb] hover:bg-[#2c2620] cursor-pointer"
          >
            {hud.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => onOpenModal('pause')}
            aria-label="Pausar juego"
            className="flex h-7 w-7 items-center justify-center rounded border border-[#b99b6b]/55 bg-[#1b1815]/82 text-[#efe4cb] hover:bg-[#2c2620] cursor-pointer"
          >
            <Pause className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Compact RPG Live Explorer Minimap (Click or press N for Full World Map!) */}
        {worldGen && (
          <div className="pointer-events-auto">
            <Minimap
              worldGen={worldGen}
              heroX={hud.heroX}
              heroY={hud.heroY}
              heroFacingX={hud.heroFacingX}
              heroFacingY={hud.heroFacingY}
              michis={hud.michiPositions}
              structures={hud.structurePositions}
              onOpenWorldMap={() => onOpenModal('map')}
            />
          </div>
        )}
      </div>

      {/* BOTTOM-LEFT: Dark Obsidian RPG Action & Command Slots (matches reference screenshot!) */}
      <div className="absolute bottom-3.5 left-4 flex flex-col gap-1.5 pointer-events-auto">
        {/* Top micro-row: Hero Ability + Context Interact */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onTriggerAbility}
            title={`${hud.heroAbilityName}: ${hud.heroAbilityDesc}`}
            aria-label={`Usar habilidad ${hud.heroAbilityName}`}
            className={`relative flex h-12 w-12 flex-col items-center justify-center overflow-hidden rounded border-2 shadow-[0_4px_12px_rgba(0,0,0,0.65)] transition cursor-pointer ${
              hud.heroAbilityActive
                ? 'border-[#ffe082] bg-[#3f311b]'
                : abilityReady
                  ? 'border-[#c4a163] bg-[#1a1816]/90 hover:border-[#ffe082]'
                  : 'border-[#5a5146] bg-[#161514]/85'
            }`}
          >
            {!abilityReady && (
              <div
                className="absolute inset-x-0 bottom-0 bg-black/60"
                style={{ height: `${cdPercent}%` }}
              />
            )}
            <span className="absolute top-0.5 left-1 text-[9px] font-mono font-bold text-[#e2c68a]">
              Q
            </span>
            <Sparkles className="h-5 w-5 text-[#ffd166] relative z-10" />
            <span className="text-[8px] font-bold text-[#f3e8ce] relative z-10 truncate max-w-[42px]">
              {abilityReady ? hud.heroAbilityName.split(' ')[0] : `${hud.heroAbilityCd.toFixed(0)}s`}
            </span>
          </button>

          <button
            type="button"
            onClick={onTriggerInteract}
            title="Interactuar con Santuario, Cofres o Acariciar Michis (E)"
            aria-label="Interactuar o Acariciar"
            className="relative flex h-12 w-12 flex-col items-center justify-center rounded border-2 border-[#7b9a9e] bg-[#1a1c1d]/90 shadow-[0_4px_12px_rgba(0,0,0,0.65)] transition hover:border-[#9ee7ff] cursor-pointer"
          >
            <span className="absolute top-0.5 left-1 text-[9px] font-mono font-bold text-[#9ee7ff]">
              E
            </span>
            <Heart className="h-4 w-4 text-[#ff9bb8]" />
            <span className="text-[8px] font-bold text-[#e9f4f6]">Mimar</span>
          </button>

          <span className="ml-1 rounded border border-[#b99b6b]/45 bg-[#171513]/82 px-2 py-1 text-[10px] font-semibold text-[#f1e4c6]">
            {targetSummary}
          </span>
        </div>

        {/* Bottom RPG command slots: 1 Gather, 2 Build, 3 Defend, 4 Follow, 0 Auto */}
        <div className="flex items-center gap-1.5">
          {(
            [
              { kind: 'gather', key: '1', label: 'Recol.', icon: Pickaxe, accent: '#96f279' },
              { kind: 'build', key: '2', label: 'Obra', icon: Hammer, accent: '#ffd166' },
              { kind: 'defend', key: '3', label: 'Guardia', icon: Shield, accent: '#ff8a73' },
              { kind: 'follow', key: '4', label: 'Seguir', icon: Compass, accent: '#74dcff' },
              { kind: 'auto', key: '0', label: 'Libre', icon: Users, accent: '#d8d2c3' },
            ] as const
          ).map((cmd) => {
            const Icon = cmd.icon;
            const active = hud.pendingOrder === cmd.kind;
            return (
              <button
                key={cmd.kind}
                type="button"
                onClick={() => onOrderShortcut(cmd.kind)}
                aria-label={`Orden ${cmd.label}`}
                className={`relative flex h-11 w-11 flex-col items-center justify-center rounded border-2 shadow-[0_4px_10px_rgba(0,0,0,0.65)] transition cursor-pointer ${
                  active
                    ? 'border-[#ffe082] bg-[#362b1c]'
                    : 'border-[#6d6253] bg-[#191715]/90 hover:border-[#d9b879]'
                }`}
              >
                <span className="absolute top-0.5 left-1 text-[9px] font-mono font-bold text-[#c9b793]">
                  {cmd.key}
                </span>
                <Icon className="h-4 w-4" style={{ color: cmd.accent }} />
                <span className="text-[8px] font-bold text-[#ece2cb]">{cmd.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* BOTTOM-RIGHT: Squad/Individual Michi Selector + Sanctuary/Build/Craft RPG Slots */}
      <div className="absolute bottom-3.5 right-4 flex flex-col items-end gap-1.5 pointer-events-auto">
        {/* Squad filter tabs */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onSelectTarget({ scope: 'all' })}
            className={`rounded border px-2 py-0.5 text-[10px] font-bold cursor-pointer ${
              hud.selectedTarget.scope === 'all'
                ? 'border-[#ffe082] bg-[#3a2d1b]/95 text-[#fff4d4]'
                : 'border-[#665b4d] bg-[#181614]/82 text-[#d5cab4] hover:border-[#b99b6b]'
            }`}
          >
            Todos ({Math.max(0, hud.michis.length - 1)})
          </button>
          {(['recolectores', 'constructores', 'guardia'] as MichiSquad[]).map((sq) => {
            const isActive =
              hud.selectedTarget.scope === 'squad' && hud.selectedTarget.squad === sq;
            return (
              <button
                key={sq}
                type="button"
                onClick={() => onSelectTarget({ scope: 'squad', squad: sq })}
                className={`rounded border px-2 py-0.5 text-[10px] font-bold cursor-pointer ${
                  isActive
                    ? 'border-[#ffe082] bg-[#3a2d1b]/95 text-[#fff4d4]'
                    : 'border-[#665b4d] bg-[#181614]/82 text-[#d5cab4] hover:border-[#b99b6b]'
                }`}
              >
                {SQUAD_LABELS[sq]}
              </button>
            );
          })}
        </div>

        {/* Mini portraits of active colony michis + 3 RPG menu slots */}
        <div className="flex items-end gap-1.5">
          {/* Active Michi mini-cards (up to 6 visible inline, rest in Sanctuary) */}
          <div className="flex items-center gap-1 max-w-[330px] overflow-x-auto pb-0.5">
            {hud.michis.slice(0, 6).map((m) => {
              const isSelectedSingle =
                hud.selectedTarget.scope === 'single' &&
                hud.selectedTarget.instanceId === m.instanceId;
              return (
                <button
                  key={m.instanceId}
                  type="button"
                  onClick={() => {
                    if (m.isHero) return;
                    if (isSelectedSingle) {
                      onSwitchHero(m.instanceId);
                    } else {
                      onSelectTarget({ scope: 'single', instanceId: m.instanceId });
                    }
                  }}
                  title={
                    m.isHero
                      ? `${m.name} (Héroe actual)`
                      : `${m.name} "${m.nickname}" · ${m.taskLabel} (Clic: mandar · 2° clic: controlar)`
                  }
                  aria-label={`Michi ${m.name} ${m.taskLabel}`}
                  className={`relative flex h-12 w-11 shrink-0 flex-col items-center justify-end overflow-hidden rounded border-2 bg-[#1a1816]/90 pb-0.5 shadow-[0_4px_10px_rgba(0,0,0,0.65)] transition cursor-pointer ${
                    m.isHero
                      ? 'border-[#74dcff]'
                      : isSelectedSingle
                        ? 'border-[#ffe082] bg-[#352a1b]'
                        : 'border-[#5c5347] hover:border-[#c9a86b]'
                  }`}
                >
                  {m.isHero && (
                    <Crown className="absolute top-0.5 right-0.5 h-3 w-3 text-[#74dcff]" />
                  )}
                  <MichiAvatar defId={m.defId} size={30} />
                  <span className="text-[7.5px] font-bold text-[#efe4cb] truncate max-w-[38px]">
                    {m.taskLabel}
                  </span>
                </button>
              );
            })}
          </div>

          {/* 3 Compact RPG Menu Slots: Sanctuary (M), Blueprints (B), Craft (C) */}
          <button
            type="button"
            onClick={() => onOpenModal('sanctuary')}
            aria-label="Abrir Santuario de los 16 Michis"
            className="relative flex h-12 w-12 flex-col items-center justify-center rounded border-2 border-[#6fd8ff] bg-[#162229]/92 shadow-[0_4px_12px_rgba(0,0,0,0.65)] hover:bg-[#1f323d] cursor-pointer"
          >
            <span className="absolute top-0.5 left-1 text-[9px] font-mono font-bold text-[#8ef0ff]">
              M
            </span>
            <Sparkles className="h-4 w-4 text-[#7ce6ff]" />
            <span className="text-[8px] font-bold text-[#e6f9ff]">
              {hud.unlockedIds.length}/{hud.totalMichis}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onOpenModal('build')}
            aria-label="Abrir Planos de Construcción"
            className={`relative flex h-12 w-12 flex-col items-center justify-center rounded border-2 shadow-[0_4px_12px_rgba(0,0,0,0.65)] cursor-pointer ${
              hud.buildMode
                ? 'border-[#ffe082] bg-[#3b2e1a]'
                : 'border-[#b99b6b] bg-[#1b1815]/92 hover:border-[#ffe082]'
            }`}
          >
            <span className="absolute top-0.5 left-1 text-[9px] font-mono font-bold text-[#e0c48b]">
              B
            </span>
            <Hammer className="h-4 w-4 text-[#ffd166]" />
            <span className="text-[8px] font-bold text-[#f3e8ce]">Planos</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenModal('craft')}
            aria-label="Abrir Mochila y Crafteo"
            className="relative flex h-12 w-12 flex-col items-center justify-center rounded border-2 border-[#7b7060] bg-[#1b1815]/92 shadow-[0_4px_12px_rgba(0,0,0,0.65)] hover:border-[#d6b981] cursor-pointer"
          >
            <span className="absolute top-0.5 left-1 text-[9px] font-mono font-bold text-[#d4c39e]">
              C
            </span>
            <Backpack className="h-4 w-4 text-[#d6c295]" />
            <span className="text-[8px] font-bold text-[#f3e8ce]">Taller</span>
          </button>
        </div>
      </div>

      {/* EPHEMERAL BOTTOM-CENTER CONTEXT HINT / TOAST (only appears when needed) */}
      {(hud.contextHint || hud.toast) && (
        <div className="absolute bottom-20 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5">
          {hud.contextHint && (
            <div className="rounded-md border border-[#9be6ff]/65 bg-[#121c21]/88 px-3.5 py-1 text-xs font-bold text-[#e5f8ff] shadow-lg">
              {hud.contextHint}
            </div>
          )}
          {hud.toast && (
            <div className="rounded-md border border-[#e3be74]/60 bg-[#1e1812]/90 px-3.5 py-1 text-xs font-semibold text-[#fdf2d6] shadow-lg">
              {hud.toast}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
