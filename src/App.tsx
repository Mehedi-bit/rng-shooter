import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  Crosshair,
  Hand,
  LogOut,
  Music,
  Shield,
  Smile,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Zap,
  Award,
} from 'lucide-react';
import { IronMesaEngine, type HudSnapshot } from './game/engine';
import {
  EMOTE_LIST,
  MAPS,
  MAP_LIST,
  MAX_PLAYERS_PER_ROOM,
  RARITY_CONFIG,
  UPGRADE_DEFS,
  WEAPON_DEFS,
  buildWeaponInstance,
  type EmoteId,
  type GameMode,
  type MapId,
  type UpgradeId,
} from './shared/protocol';

const EMOTE_ICONS: Record<EmoteId, React.ReactNode> = {
  wave: <Hand className="w-3.5 h-3.5" />,
  salute: <Shield className="w-3.5 h-3.5" />,
  dance: <Music className="w-3.5 h-3.5" />,
  flex: <Zap className="w-3.5 h-3.5" />,
  gg: <Award className="w-3.5 h-3.5" />,
  taunt: <Crosshair className="w-3.5 h-3.5" />,
};

function randomRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 4; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

const INITIAL_HUD: HudSnapshot = {
  phase: 'lobby',
  connected: false,
  offline: false,
  roomCode: 'MESA',
  mode: 'coop',
  mapId: 'iron_mesa',
  playerId: null,
  playerCount: 1,
  maxPlayers: MAX_PLAYERS_PER_ROOM,
  wave: 1,
  timeRemaining: 240,
  winner: null,
  hp: 100,
  maxHp: 100,
  shield: 50,
  maxShield: 50,
  armor: 50,
  maxArmor: 100,
  armorDR: 35,
  alive: true,
  respawnTimer: 0,
  kills: 0,
  deaths: 0,
  score: 0,
  fps: 60,
  pointerLocked: false,
  weapon: buildWeaponInstance('carbine', 'common'),
  inventory: [buildWeaponInstance('carbine', 'common')],
  activeSlot: 0,
  reloading: false,
  reloadProgress: 0,
  upgrades: {},
  nearbyChest: null,
  activeEmote: null,
  feed: [],
  scoreboard: [],
  lootToast: null,
  damageFlashSeq: 0,
  errorMsg: null,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const hudCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<IronMesaEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [name, setName] = useState<string>(() => {
    try {
      return localStorage.getItem('iron_mesa_name') || 'Ranger';
    } catch {
      return 'Ranger';
    }
  });
  const [roomInput, setRoomInput] = useState<string>(() => {
    const param = new URLSearchParams(window.location.search).get('room');
    return param ? param.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) : 'MESA';
  });
  const [mode, setMode] = useState<GameMode>('coop');
  const [selectedMap, setSelectedMap] = useState<MapId>('iron_mesa');
  const [muted, setMuted] = useState(false);
  const [copied, setCopied] = useState(false);
  const [emotesExpanded, setEmotesExpanded] = useState(true);
  const [showScores, setShowScores] = useState(false);
  const [flashKey, setFlashKey] = useState(0);

  useEffect(() => {
    if (!mountRef.current || !hudCanvasRef.current) return;
    const engine = new IronMesaEngine(mountRef.current, hudCanvasRef.current, (snap) => {
      setHud(snap);
    });
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (hud.damageFlashSeq > 0) {
      setFlashKey(hud.damageFlashSeq);
    }
  }, [hud.damageFlashSeq]);

  const handleSelectMap = (id: MapId) => {
    setSelectedMap(id);
    engineRef.current?.setPreviewMap(id);
  };

  const handlePlay = (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleanName = name.trim() || 'Ranger';
    try {
      localStorage.setItem('iron_mesa_name', cleanName);
    } catch {
      // ignore storage errors
    }
    engineRef.current?.connectAndPlay(cleanName, roomInput || 'MESA', mode, selectedMap);
  };

  const handleCopyInvite = () => {
    const url = `${window.location.origin}${window.location.pathname}?room=${hud.roomCode}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleToggleMute = () => {
    if (!engineRef.current) return;
    setMuted(engineRef.current.toggleMute());
  };

  const upgradeEntries = Object.entries(hud.upgrades).filter(
    ([, count]) => (count || 0) > 0,
  ) as Array<[UpgradeId, number]>;
  const activeWeaponDef = WEAPON_DEFS[hud.weapon.id];
  const activeRarity = RARITY_CONFIG[hud.weapon.rarity];

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0f1318] text-[#f4f1ea]">
      {/* Isolated WebGL Viewport */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* High-FPS 2D HUD Canvas Overlay (crosshair, hitmarker, damage numbers, nameplates) */}
      <canvas ref={hudCanvasRef} className="pointer-events-none absolute inset-0 w-full h-full z-10" />

      {/* Directional Damage Vignette */}
      {flashKey > 0 && hud.phase === 'playing' && (
        <div
          key={flashKey}
          className="pointer-events-none absolute inset-0 z-20 animate-damage"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(220,38,38,0) 48%, rgba(220,38,38,0.58) 100%)',
          }}
        />
      )}

      {/* ==================== LOBBY OVERLAY ==================== */}
      {hud.phase === 'lobby' && (
        <div className="absolute inset-0 z-30 flex items-center justify-start px-8 md:px-16 pointer-events-none">
          <form
            onSubmit={handlePlay}
            className="pointer-events-auto w-full max-w-[420px] rounded-xl p-5 border border-white/15 shadow-2xl"
            style={{ backgroundColor: 'rgba(13, 17, 23, 0.88)' }}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-medium tracking-wide text-[#f59e0b]">
                25-Player Tactical Shooter · {MAP_LIST.length} Maps
              </span>
              <span className="text-xs font-mono-num text-[#9aa3ae]">
                {hud.fps} FPS
              </span>
            </div>

            <h1 className="font-display text-3xl font-bold tracking-tight text-[#f4f1ea] leading-none mb-1.5">
              IRON MESA
            </h1>
            <p className="text-xs text-[#b8c0ca] mb-4 leading-relaxed">
              RNG supply chests, {Object.keys(WEAPON_DEFS).length} weapons &amp; gear, armor plating, {Object.keys(UPGRADE_DEFS).length} upgrades, and 3D emotes across 8 arenas.
            </p>

            {/* Mode Segmented Control */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-black/40 border border-white/10 mb-3.5">
              <button
                type="button"
                onClick={() => setMode('coop')}
                className={`py-1.5 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'coop'
                    ? 'bg-[#f59e0b] text-[#11151b]'
                    : 'text-[#cbd5e1] hover:text-white'
                }`}
              >
                Co-op Waves
              </button>
              <button
                type="button"
                onClick={() => setMode('ffa')}
                className={`py-1.5 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'ffa'
                    ? 'bg-[#f59e0b] text-[#11151b]'
                    : 'text-[#cbd5e1] hover:text-white'
                }`}
              >
                Free-For-All
              </button>
            </div>

            {/* Live 8-Map Selector Grid */}
            <div className="mb-3.5">
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs text-[#9aa3ae]">Arena Map</label>
                <span className="text-[11px] text-[#cbd5e1] truncate ml-2">
                  {MAPS[selectedMap].subtitle}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {MAP_LIST.map((m) => {
                  const active = selectedMap === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleSelectMap(m.id)}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md text-left text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap overflow-hidden ${
                        active
                          ? 'bg-white/14 border-[#f59e0b] text-white'
                          : 'bg-black/35 border-white/10 text-[#cbd5e1] hover:border-white/25 hover:text-white'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: m.theme.swatchHex }}
                      />
                      <span className="truncate">{m.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Callsign + Room Code */}
            <div className="grid grid-cols-2 gap-2.5 mb-4">
              <div>
                <label className="block text-xs text-[#9aa3ae] mb-1">Callsign</label>
                <input
                  type="text"
                  maxLength={16}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ranger"
                  className="w-full rounded-lg bg-black/45 border border-white/15 px-3 py-1.5 text-sm text-white placeholder-[#64748b] focus:outline-none focus:border-[#f59e0b]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs text-[#9aa3ae]">Room</label>
                  <button
                    type="button"
                    onClick={() => setRoomInput(randomRoomCode())}
                    className="text-[11px] text-[#f59e0b] hover:underline whitespace-nowrap cursor-pointer"
                  >
                    Random
                  </button>
                </div>
                <input
                  type="text"
                  maxLength={6}
                  value={roomInput}
                  onChange={(e) =>
                    setRoomInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                  }
                  placeholder="MESA"
                  className="w-full font-mono-num rounded-lg bg-black/45 border border-white/15 px-3 py-1.5 text-sm tracking-widest text-white focus:outline-none focus:border-[#f59e0b]"
                />
              </div>
            </div>

            {hud.errorMsg && (
              <p className="text-xs text-red-400 mb-3">{hud.errorMsg}</p>
            )}

            <button
              type="submit"
              className="w-full font-display font-bold text-base tracking-wide py-2.5 px-4 rounded-lg bg-[#f59e0b] hover:bg-[#fbbf24] text-[#11151b] transition-colors cursor-pointer"
            >
              Play {MAPS[selectedMap].name}
            </button>

            <div className="mt-3 pt-2.5 border-t border-white/10 text-[11px] text-[#9aa3ae] flex flex-wrap gap-x-3 gap-y-1">
              <span>WASD Move</span>
              <span>Click Shoot</span>
              <span>E Chest</span>
              <span>R Reload</span>
              <span>1–6 Emotes</span>
            </div>
          </form>
        </div>
      )}

      {/* ==================== ACTIVE PLAYING HUD ==================== */}
      {hud.phase === 'playing' && (
        <div className="pointer-events-none absolute inset-0 z-30 flex flex-col justify-between p-4 md:p-5">
          {/* TOP ROW */}
          <div className="flex items-start justify-between gap-4">
            {/* Top-Left: Match / Room Status */}
            <div
              className="pointer-events-auto rounded-lg px-3.5 py-2 border border-white/12 flex items-center gap-4 text-xs"
              style={{ backgroundColor: 'rgba(13, 17, 23, 0.8)' }}
            >
              <div>
                <div className="font-display font-bold text-sm tracking-wide text-[#f4f1ea] flex items-center gap-2">
                  <span>{hud.mode === 'coop' ? `Wave ${hud.wave}` : formatClock(hud.timeRemaining)}</span>
                  <span className="text-[#64748b]">·</span>
                  <span className="text-[#fbbf24] font-semibold">{MAPS[hud.mapId].name}</span>
                </div>
                <div className="text-[#9aa3ae] font-mono-num">
                  {hud.kills} K · {hud.score} PTS
                </div>
              </div>

              <div className="h-7 w-px bg-white/12" />

              <div className="flex items-center gap-2">
                <Users className="w-3.5 h-3.5 text-[#f59e0b]" />
                {hud.offline ? (
                  <span className="text-[#cbd5e1] font-medium whitespace-nowrap">Solo</span>
                ) : (
                  <>
                    <span className="font-mono-num text-[#f4f1ea]">
                      {hud.playerCount}/{hud.maxPlayers}
                    </span>
                    <span className="text-[#64748b]">·</span>
                    <span className="font-mono-num text-[#cbd5e1]">{hud.roomCode}</span>
                    <button
                      type="button"
                      onClick={handleCopyInvite}
                      title="Copy invite link"
                      className="ml-0.5 p-1 rounded hover:bg-white/10 text-[#9aa3ae] hover:text-white transition-colors cursor-pointer"
                    >
                      {copied ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </>
                )}
              </div>

              <div className="h-7 w-px bg-white/12" />

              <span className="font-mono-num text-[#cbd5e1] whitespace-nowrap">
                {hud.fps} FPS
              </span>
            </div>

            {/* Top-Right: Kill Feed & Quick Utility Buttons */}
            <div className="flex flex-col items-end gap-2">
              <div
                className="pointer-events-auto rounded-lg px-2 py-1.5 border border-white/12 flex items-center gap-1"
                style={{ backgroundColor: 'rgba(13, 17, 23, 0.8)' }}
              >
                <button
                  type="button"
                  onClick={() => setShowScores((s) => !s)}
                  className="px-2.5 py-1 rounded text-xs font-medium text-[#cbd5e1] hover:text-white hover:bg-white/10 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Trophy className="w-3.5 h-3.5 text-[#f59e0b]" />
                  <span>Squad</span>
                </button>
                <button
                  type="button"
                  onClick={handleToggleMute}
                  title={muted ? 'Unmute audio' : 'Mute audio'}
                  className="p-1.5 rounded text-[#cbd5e1] hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.leaveToLobby()}
                  title="Leave match"
                  className="p-1.5 rounded text-[#cbd5e1] hover:text-red-400 hover:bg-white/10 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>

              {/* Kill Feed */}
              {hud.feed.length > 0 && (
                <div className="flex flex-col items-end gap-1">
                  {hud.feed.slice(0, 4).map((item) => (
                    <div
                      key={item.id}
                      className="rounded px-2.5 py-1 text-[11px] font-medium border border-white/10 flex items-center gap-1.5"
                      style={{ backgroundColor: 'rgba(12, 16, 22, 0.72)' }}
                    >
                      <span style={{ color: item.colorHex }}>{item.killer}</span>
                      <span className="text-[#64748b]">·</span>
                      <span className="text-[#9aa3ae]">{item.weapon}</span>
                      <span className="text-[#64748b]">→</span>
                      <span className="text-[#f4f1ea]">{item.victim}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Squad / Scoreboard Popup */}
          {showScores && (
            <div
              className="pointer-events-auto self-end rounded-xl p-4 border border-white/15 w-72 shadow-xl"
              style={{ backgroundColor: 'rgba(12, 16, 22, 0.92)' }}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="font-display font-semibold text-sm text-[#f4f1ea]">
                  Room {hud.roomCode} Players
                </span>
                <span className="text-xs text-[#9aa3ae] font-mono-num">
                  {hud.playerCount}/{hud.maxPlayers}
                </span>
              </div>
              <div className="space-y-1.5 text-xs max-h-72 overflow-y-auto pr-1">
                {hud.scoreboard.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between py-1 border-b border-white/8 last:border-b-0"
                  >
                    <div className="flex items-center gap-2 truncate">
                      <span
                        className="w-2 h-2 rounded-sm shrink-0"
                        style={{ backgroundColor: p.colorHex }}
                      />
                      <span className="text-[#f4f1ea] truncate">{p.name}</span>
                    </div>
                    <div className="font-mono-num text-[#cbd5e1] shrink-0">
                      {p.kills}K / {p.deaths}D · {p.score}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Pointer Lock Hint when unlocked in match */}
          {!hud.pointerLocked && hud.alive && !hud.winner && (
            <div className="self-center pointer-events-auto">
              <button
                type="button"
                onClick={() => engineRef.current?.requestPointerLock()}
                className="rounded-lg px-4 py-1.5 text-xs font-medium text-[#f4f1ea] border border-white/20 hover:border-[#f59e0b] transition-colors cursor-pointer"
                style={{ backgroundColor: 'rgba(12, 16, 22, 0.8)' }}
              >
                Click viewport to lock aim (or drag to look)
              </button>
            </div>
          )}

          {/* Contextual Chest Prompt */}
          {hud.nearbyChest && hud.alive && (
            <div className="self-center">
              <div
                className="rounded-lg px-4 py-2 border text-sm font-display font-semibold flex items-center gap-2"
                style={{
                  backgroundColor: 'rgba(12, 16, 22, 0.88)',
                  borderColor: RARITY_CONFIG[hud.nearbyChest.rarity].hex,
                }}
              >
                <Sparkles
                  className="w-4 h-4"
                  style={{ color: RARITY_CONFIG[hud.nearbyChest.rarity].hex }}
                />
                <span>
                  Press <strong className="text-[#f59e0b]">E</strong> to open{' '}
                  <span style={{ color: RARITY_CONFIG[hud.nearbyChest.rarity].hex }}>
                    {RARITY_CONFIG[hud.nearbyChest.rarity].label}
                  </span>{' '}
                  Supply Chest
                </span>
              </div>
            </div>
          )}

          {/* Loot Roll Toast */}
          {hud.lootToast && (
            <div
              key={hud.lootToast.id}
              className="pointer-events-none fixed bottom-28 left-1/2 animate-loot-toast rounded-lg px-5 py-2.5 border text-center shadow-2xl"
              style={{
                backgroundColor: 'rgba(12, 16, 22, 0.94)',
                borderColor: RARITY_CONFIG[hud.lootToast.loot.rarity].hex,
              }}
            >
              <div
                className="text-[11px] font-semibold tracking-wide"
                style={{ color: RARITY_CONFIG[hud.lootToast.loot.rarity].hex }}
              >
                {RARITY_CONFIG[hud.lootToast.loot.rarity].label}{' '}
                {hud.lootToast.loot.kind === 'weapon'
                  ? 'Weapon Equipped'
                  : hud.lootToast.loot.kind === 'armor'
                    ? 'Armor Plating Equipped'
                    : 'Upgrade Installed'}
              </div>
              <div className="font-display text-lg font-bold text-white leading-tight">
                {hud.lootToast.loot.title}
              </div>
              <div className="text-xs text-[#cbd5e1]">{hud.lootToast.loot.subtitle}</div>
            </div>
          )}

          {/* Respawn Banner */}
          {!hud.alive && (
            <div className="self-center">
              <div
                className="rounded-xl px-6 py-4 border border-red-500/40 text-center"
                style={{ backgroundColor: 'rgba(12, 16, 22, 0.92)' }}
              >
                <div className="font-display text-2xl font-bold text-red-400">
                  Eliminated
                </div>
                <div className="text-sm text-[#cbd5e1] font-mono-num mt-1">
                  Redeploying in {hud.respawnTimer.toFixed(1)}s
                </div>
              </div>
            </div>
          )}

          {/* Winner Banner (FFA) */}
          {hud.winner && (
            <div className="self-center pointer-events-auto">
              <div
                className="rounded-xl p-6 border border-[#f59e0b]/60 text-center min-w-[280px] shadow-2xl"
                style={{ backgroundColor: 'rgba(12, 16, 22, 0.95)' }}
              >
                <div className="text-xs font-semibold text-[#f59e0b] mb-1">Match Complete</div>
                <div className="font-display text-3xl font-bold text-white mb-4">
                  {hud.winner} Wins
                </div>
                <button
                  type="button"
                  onClick={() => engineRef.current?.restartMatch()}
                  className="font-display font-bold text-sm py-2 px-5 rounded-lg bg-[#f59e0b] hover:bg-[#fbbf24] text-[#11151b] cursor-pointer"
                >
                  Play Again
                </button>
              </div>
            </div>
          )}

          {/* BOTTOM ROW */}
          <div className="flex items-end justify-between gap-4">
            {/* Bottom-Left: Shield, Health & Upgrades */}
            <div
              className="pointer-events-auto rounded-lg p-3.5 border border-white/12 w-[248px]"
              style={{ backgroundColor: 'rgba(13, 17, 23, 0.84)' }}
            >
              {/* Shield Bar */}
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-[#7dd3fc] font-medium">Shield</span>
                <span className="font-mono-num text-[#e0f2fe]">
                  {hud.shield}/{hud.maxShield}
                </span>
              </div>
              <div className="h-1.5 rounded-sm bg-black/55 overflow-hidden mb-2">
                <div
                  className="h-full bg-[#38bdf8] transition-all duration-150"
                  style={{ width: `${Math.min(100, (hud.shield / Math.max(1, hud.maxShield)) * 100)}%` }}
                />
              </div>

              {/* Armor Plating Bar (Damage Mitigation) */}
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-[#fbbf24] font-medium">
                  Armor {hud.armorDR > 0 ? `· ${hud.armorDR}% DR` : '· Broken'}
                </span>
                <span className="font-mono-num text-[#fef3c7]">
                  {hud.armor}/{hud.maxArmor}
                </span>
              </div>
              <div className="h-1.5 rounded-sm bg-black/55 overflow-hidden mb-2">
                <div
                  className="h-full transition-all duration-150"
                  style={{
                    width: `${Math.min(100, (hud.armor / Math.max(1, hud.maxArmor)) * 100)}%`,
                    backgroundColor: hud.armor > 0 ? '#f59e0b' : '#475569',
                  }}
                />
              </div>

              {/* Health Bar */}
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-[#f4f1ea] font-medium">Health</span>
                <span className="font-mono-num text-white">
                  {hud.hp}/{hud.maxHp}
                </span>
              </div>
              <div className="h-2.5 rounded-sm bg-black/55 overflow-hidden">
                <div
                  className="h-full transition-all duration-150"
                  style={{
                    width: `${Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100)}%`,
                    backgroundColor: hud.hp > 35 ? '#22c55e' : '#ef4444',
                  }}
                />
              </div>

              {/* Active Upgrade Mods */}
              {upgradeEntries.length > 0 && (
                <div className="mt-2.5 pt-2 border-t border-white/10 max-h-20 overflow-y-auto pr-1 flex flex-wrap gap-x-2.5 gap-y-1 text-[11px]">
                  {upgradeEntries.map(([id, stacks]) => (
                    <span key={id} className="text-[#fbbf24] font-medium whitespace-nowrap">
                      {UPGRADE_DEFS[id].name.split(' ')[0]} ×{stacks}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Bottom-Center: Collapsible Quick Emote Dock */}
            <div className="pointer-events-auto flex flex-col items-center">
              <button
                type="button"
                onClick={() => setEmotesExpanded((e) => !e)}
                className="mb-1 px-3 py-0.5 rounded-t-md border border-b-0 border-white/12 text-[11px] font-medium text-[#cbd5e1] hover:text-white flex items-center gap-1 cursor-pointer"
                style={{ backgroundColor: 'rgba(13, 17, 23, 0.84)' }}
              >
                <Smile className="w-3 h-3 text-[#f59e0b]" />
                <span>Emotes</span>
                {emotesExpanded ? (
                  <ChevronDown className="w-3 h-3" />
                ) : (
                  <ChevronUp className="w-3 h-3" />
                )}
              </button>

              {emotesExpanded && (
                <div
                  className="rounded-lg p-1.5 border border-white/12 flex items-center gap-1"
                  style={{ backgroundColor: 'rgba(13, 17, 23, 0.86)' }}
                >
                  {EMOTE_LIST.map((em) => {
                    const active = hud.activeEmote === em.id;
                    return (
                      <button
                        key={em.id}
                        type="button"
                        onClick={() => engineRef.current?.triggerEmote(em.id)}
                        className={`px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-white/18 text-white'
                            : 'text-[#cbd5e1] hover:bg-white/10 hover:text-white'
                        }`}
                        style={active ? { outline: `1px solid ${em.color}` } : undefined}
                      >
                        <span className="font-mono-num text-[10px] text-[#9aa3ae]">{em.key}</span>
                        <span style={{ color: em.color }}>{EMOTE_ICONS[em.id]}</span>
                        <span className="hidden lg:inline">{em.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Bottom-Right: Equipped Weapon & Inventory Slots */}
            <div
              className="pointer-events-auto rounded-lg p-3.5 border border-white/12 w-[262px]"
              style={{
                backgroundColor: 'rgba(13, 17, 23, 0.84)',
                borderColor: `${activeRarity.hex}66`,
              }}
            >
              <div className="flex items-start justify-between gap-2 mb-1">
                <div className="min-w-0">
                  <div
                    className="text-[11px] font-semibold tracking-wide flex items-center gap-1.5"
                    style={{ color: activeRarity.hex }}
                  >
                    <span>{activeRarity.label}</span>
                    {activeWeaponDef.category === 'movement' && (
                      <span className="text-cyan-300">· Movement</span>
                    )}
                  </div>
                  <div className="font-display font-bold text-base text-white truncate">
                    {activeWeaponDef.name}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono-num text-2xl font-bold leading-none text-white">
                    {hud.weapon.ammo}
                    <span className="text-sm text-[#9aa3ae] font-medium">
                      /{hud.weapon.magSize}
                    </span>
                  </div>
                </div>
              </div>

              {hud.reloading ? (
                <div className="h-1.5 rounded-sm bg-black/55 overflow-hidden mt-2">
                  <div
                    className="h-full bg-[#f59e0b]"
                    style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }}
                  />
                </div>
              ) : (
                <div className="flex items-center justify-between text-[11px] text-[#9aa3ae] mt-1">
                  <span className="truncate pr-2">{activeWeaponDef.shortDesc}</span>
                  <span className="font-mono-num shrink-0">R</span>
                </div>
              )}

              {/* Inventory Slots (up to 5 weapons & movement items from chests) */}
              {hud.inventory.length > 1 && (
                <div className="mt-2.5 pt-2 border-t border-white/10 flex items-center gap-1">
                  {hud.inventory.map((w, idx) => (
                    <button
                      key={`${w.id}_${idx}`}
                      type="button"
                      onClick={() => engineRef.current?.switchSlot(idx)}
                      className={`flex-1 min-w-0 py-1 px-1 rounded text-[10px] font-medium truncate cursor-pointer border transition-colors ${
                        idx === hud.activeSlot
                          ? 'bg-white/14 text-white'
                          : 'bg-black/30 text-[#9aa3ae] border-transparent hover:text-white'
                      }`}
                      style={
                        idx === hud.activeSlot
                          ? { borderColor: RARITY_CONFIG[w.rarity].hex }
                          : undefined
                      }
                    >
                      {WEAPON_DEFS[w.id].name.split(' ')[0]}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
