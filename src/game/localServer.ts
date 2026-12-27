import {
  ARENA_HALF_SIZE,
  EMOTE_MAP,
  PLAYER_COLORS,
  PLAYER_SPAWNS,
  RARITY_CONFIG,
  UPGRADE_DEFS,
  WEAPON_DEFS,
  computeArmorMitigation,
  rollChestLoot,
  rollRarity,
  type ClientMessage,
  type EmoteId,
  type GameMode,
  type KillFeedItem,
  type NetBot,
  type NetChest,
  type NetPlayer,
  type RoomSnapshot,
  type ServerMessage,
} from '../shared/protocol';
import {
  getMapDef,
  groundHeightAtBoxes,
  raycastBoxes,
  type ArenaBox,
  type MapId,
} from '../shared/maps';

const TICK_MS = 50; // 20 Hz simulation matching server.ts
const CHEST_RESPAWN_MS = 22000;
const FFA_TARGET_SCORE = 25;
const FFA_DURATION_SEC = 240;

interface LocalBot extends NetBot {
  vx: number;
  vz: number;
  baseY: number;
  lastShotAt: number;
  respawnAt: number;
  hoverPhase: number;
}

interface LocalChest extends NetChest {
  respawnAtMs: number;
}

interface LocalPlayer extends NetPlayer {
  lastDamagedAt: number;
  lastShotAt: number;
  respawnAt: number;
  emoteUntilMs: number;
}

function sanitizeRoomCode(raw?: string): string {
  const clean = String(raw || 'MESA')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
  return clean || 'MESA';
}

function sanitizeName(raw?: string): string {
  const clean = String(raw || '')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .slice(0, 16);
  return clean || 'Ranger';
}

/**
 * Client-side authoritative room simulator used automatically when no WebSocket
 * backend is reachable (e.g. static deployments such as Netlify). Mirrors the
 * exact protocol and gameplay logic of server.ts.
 */
export class LocalRoomSim {
  private emit: (msg: ServerMessage) => void;
  private timerId: number | null = null;
  private running = false;

  private roomCode: string;
  private mode: GameMode;
  private mapId: MapId;
  private wave = 1;
  private waveKills = 0;
  private waveTarget = 10;
  private timeRemaining = FFA_DURATION_SEC;
  private winner: string | null = null;
  private player: LocalPlayer;
  private bots: LocalBot[] = [];
  private chests: LocalChest[] = [];
  private feed: KillFeedItem[] = [];
  private botCounter = 0;
  private feedCounter = 0;

  constructor(
    name: string,
    roomCode: string,
    mode: GameMode,
    mapId: MapId,
    emit: (msg: ServerMessage) => void,
  ) {
    this.emit = emit;
    this.roomCode = sanitizeRoomCode(roomCode);
    this.mode = mode;
    this.mapId = getMapDef(mapId).id;

    const mapBoxes = getMapDef(this.mapId).boxes;
    const color = PLAYER_COLORS[0];
    const spawn = PLAYER_SPAWNS[0];
    this.player = {
      id: 'local_p0',
      slot: 0,
      name: sanitizeName(name),
      colorHex: color.hex,
      x: spawn.x,
      y: groundHeightAtBoxes(mapBoxes, spawn.x, spawn.z),
      z: spawn.z,
      yaw: spawn.yaw,
      pitch: 0,
      vx: 0,
      vz: 0,
      hp: 100,
      maxHp: 100,
      shield: 50,
      maxShield: 50,
      armor: 50,
      maxArmor: 100,
      armorDR: Math.round(computeArmorMitigation(50, 0) * 100),
      alive: true,
      respawnTimer: 0,
      kills: 0,
      deaths: 0,
      score: 0,
      weaponId: 'carbine',
      weaponRarity: 'common',
      activeEmote: null,
      emoteUntil: 0,
      emoteUntilMs: 0,
      upgrades: {},
      lastDamagedAt: 0,
      lastShotAt: 0,
      respawnAt: 0,
    };

    this.chests = this.createChestList(1);
    const desiredBots = this.mode === 'coop' ? 6 : 4;
    for (let i = 0; i < desiredBots; i++) {
      this.bots.push(this.spawnBot(i % 2 === 0 ? 'raider' : 'drone'));
    }
  }

  public start() {
    if (this.running) return;
    this.running = true;
    const now = Date.now();
    this.emit({
      type: 'welcome',
      playerId: this.player.id,
      roomCode: this.roomCode,
      mode: this.mode,
      mapId: this.mapId,
      slot: this.player.slot,
      snapshot: this.serialize(now),
    });
    this.timerId = window.setInterval(() => this.tick(), TICK_MS);
  }

  public stop() {
    this.running = false;
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  private createChestList(wave: number): LocalChest[] {
    const mapDef = getMapDef(this.mapId);
    return mapDef.chests.map((c) => ({
      id: c.id,
      x: c.x,
      y: c.y,
      z: c.z,
      rotY: c.rotY,
      ready: true,
      respawnIn: 0,
      previewRarity: rollRarity(Math.min(1.0, wave * 0.12)),
      lastOpenedBy: null,
      lastOpenedAt: 0,
      respawnAtMs: 0,
    }));
  }

  private findClearBotSpawn(boxes: ArenaBox[], distMin = 24, distMax = 38): { x: number; z: number } {
    for (let attempt = 0; attempt < 16; attempt++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = distMin + Math.random() * (distMax - distMin);
      const x = Math.max(-ARENA_HALF_SIZE + 6, Math.min(ARENA_HALF_SIZE - 6, Math.cos(angle) * dist));
      const z = Math.max(-ARENA_HALF_SIZE + 6, Math.min(ARENA_HALF_SIZE - 6, Math.sin(angle) * dist));
      let blocked = false;
      for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i];
        if (b.kind === 'platform') continue;
        if (Math.abs(x - b.x) < b.w * 0.5 + 1.0 && Math.abs(z - b.z) < b.d * 0.5 + 1.0) {
          blocked = true;
          break;
        }
      }
      if (!blocked) return { x, z };
    }
    return { x: 0, z: 32 };
  }

  private spawnBot(forceKind?: 'drone' | 'raider'): LocalBot {
    this.botCounter += 1;
    const boxes = getMapDef(this.mapId).boxes;
    const isDrone = forceKind ? forceKind === 'drone' : Math.random() < 0.45;
    const { x, z } = this.findClearBotSpawn(boxes);
    const baseY = isDrone ? 2.6 + Math.random() * 1.4 : groundHeightAtBoxes(boxes, x, z);
    const waveScale = 1 + (this.wave - 1) * 0.22;
    const maxHp = Math.round((isDrone ? 65 : 95) * waveScale);
    return {
      id: `bot_${this.botCounter}`,
      kind: isDrone ? 'drone' : 'raider',
      x,
      y: baseY,
      z,
      yaw: 0,
      hp: maxHp,
      maxHp,
      alive: true,
      targetId: null,
      vx: 0,
      vz: 0,
      baseY,
      lastShotAt: Date.now() + 900 + Math.random() * 900,
      respawnAt: 0,
      hoverPhase: Math.random() * Math.PI * 2,
    };
  }

  private pushFeed(killer: string, victim: string, weapon: string, colorHex: string) {
    this.feedCounter += 1;
    this.feed.unshift({
      id: `f_${this.feedCounter}`,
      killer,
      victim,
      weapon,
      colorHex,
      ts: Date.now(),
    });
    if (this.feed.length > 5) {
      this.feed.length = 5;
    }
  }

  private applyDamageToPlayer(amount: number, fromX: number, fromZ: number) {
    const p = this.player;
    if (!p.alive || amount <= 0) return;
    const now = Date.now();
    p.lastDamagedAt = now;

    const evasionChance = Math.min(0.4, (p.upgrades.evasion || 0) * 0.08);
    if (evasionChance > 0 && Math.random() < evasionChance) {
      return;
    }

    const botRes = Math.min(0.45, (p.upgrades.blast_resist || 0) * 0.1);
    const adjusted = Math.max(1, amount * (1 - botRes));

    const dr = computeArmorMitigation(p.armor, p.upgrades.fortify || 0);
    const mitigatedDmg = dr > 0 ? Math.max(1, adjusted * (1 - dr)) : adjusted;
    if (p.armor > 0) {
      const wear = Math.max(1, adjusted * 0.42);
      p.armor = Math.max(0, p.armor - wear);
    }

    let rem = mitigatedDmg;
    if (p.shield > 0) {
      const absorbed = Math.min(p.shield, rem);
      p.shield -= absorbed;
      rem -= absorbed;
    }
    if (rem > 0) {
      p.hp = Math.max(0, p.hp - rem);
    }

    this.emit({
      type: 'damaged',
      amount: Math.round(mitigatedDmg),
      fromX,
      fromZ,
      killerName: p.hp <= 0 ? 'Raider Bot' : undefined,
    });

    if (p.hp <= 0) {
      p.alive = false;
      p.deaths += 1;
      const swStacks = p.upgrades.second_wind || 0;
      const respawnMs = Math.max(1200, 3200 - swStacks * 600);
      p.respawnAt = now + respawnMs;
      this.pushFeed('Raider Unit', p.name, 'Plasma', '#ef4444');
    }
  }

  private applyDamageToBot(bot: LocalBot, amount: number, weaponName: string): boolean {
    if (!bot.alive || amount <= 0) return false;
    const p = this.player;
    bot.hp = Math.max(0, bot.hp - amount);
    if (bot.hp <= 0) {
      bot.alive = false;
      bot.respawnAt = Date.now() + (this.mode === 'coop' ? 3500 : 6500);
      p.kills += 1;
      const scoreMult = 1 + (p.upgrades.score_boost || 0) * 0.25;
      p.score += Math.round((bot.kind === 'drone' ? 60 : 80) * scoreMult);
      const vampStacks = p.upgrades.vamp || 0;
      if (vampStacks > 0) p.hp = Math.min(p.maxHp, p.hp + vampStacks * 14);
      const scavStacks = p.upgrades.scavenger || 0;
      if (scavStacks > 0) p.armor = Math.min(p.maxArmor, p.armor + scavStacks * 8);
      const ksStacks = p.upgrades.kill_shield || 0;
      if (ksStacks > 0) p.shield = Math.min(p.maxShield, p.shield + ksStacks * 18);

      this.pushFeed(
        p.name,
        bot.kind === 'drone' ? 'Sentinel Drone' : 'Raider Bot',
        weaponName,
        p.colorHex,
      );

      if (this.mode === 'coop') {
        this.waveKills += 1;
        if (this.waveKills >= this.waveTarget) {
          this.wave += 1;
          this.waveKills = 0;
          this.waveTarget = 8 + this.wave * 3;
          for (const c of this.chests) {
            c.ready = true;
            c.respawnAtMs = 0;
            c.previewRarity = rollRarity(Math.min(1.4, this.wave * 0.2));
          }
          if (p.alive) {
            p.armor = Math.min(p.maxArmor, p.armor + 35);
          }
          const maxBots = Math.min(10, 5 + this.wave);
          while (this.bots.length < maxBots) {
            this.bots.push(this.spawnBot());
          }
        }
      } else if (p.kills >= FFA_TARGET_SCORE && !this.winner) {
        this.winner = p.name;
      }
      return true;
    }
    return false;
  }

  private reset() {
    this.wave = 1;
    this.waveKills = 0;
    this.waveTarget = 10;
    this.timeRemaining = FFA_DURATION_SEC;
    this.winner = null;
    this.feed = [];
    const mapBoxes = getMapDef(this.mapId).boxes;
    this.chests = this.createChestList(1);
    this.bots = [];
    const desiredBots = this.mode === 'coop' ? 6 : 4;
    for (let i = 0; i < desiredBots; i++) {
      this.bots.push(this.spawnBot(i % 2 === 0 ? 'raider' : 'drone'));
    }
    const sp = PLAYER_SPAWNS[0];
    const p = this.player;
    p.x = sp.x;
    p.z = sp.z;
    p.y = groundHeightAtBoxes(mapBoxes, sp.x, sp.z);
    p.yaw = sp.yaw;
    p.pitch = 0;
    p.maxHp = 100;
    p.hp = 100;
    p.maxShield = 50;
    p.shield = 50;
    p.maxArmor = 100;
    p.armor = 50;
    p.armorDR = Math.round(computeArmorMitigation(50, 0) * 100);
    p.alive = true;
    p.kills = 0;
    p.deaths = 0;
    p.score = 0;
    p.weaponId = 'carbine';
    p.weaponRarity = 'common';
    p.upgrades = {};
    p.activeEmote = null;
    p.emoteUntilMs = 0;
  }

  public send(msg: ClientMessage) {
    if (!this.running) return;
    const p = this.player;

    if (msg.type === 'move') {
      if (!p.alive) return;
      p.x = Math.max(-ARENA_HALF_SIZE, Math.min(ARENA_HALF_SIZE, Number(msg.x) || 0));
      p.z = Math.max(-ARENA_HALF_SIZE, Math.min(ARENA_HALF_SIZE, Number(msg.z) || 0));
      p.y = Math.max(0, Math.min(18, Number(msg.y) || 0));
      p.yaw = Number(msg.yaw) || 0;
      p.pitch = Math.max(-1.45, Math.min(1.45, Number(msg.pitch) || 0));
      p.vx = Number(msg.vx) || 0;
      p.vz = Number(msg.vz) || 0;
      if (WEAPON_DEFS[msg.weaponId]) p.weaponId = msg.weaponId;
      if (RARITY_CONFIG[msg.weaponRarity]) p.weaponRarity = msg.weaponRarity;
      return;
    }

    if (msg.type === 'shoot') {
      if (!p.alive || this.winner) return;
      const wDef = WEAPON_DEFS[msg.weaponId];
      if (!wDef) return;
      const now = Date.now();
      const maxAllowedDmg =
        Math.round(wDef.baseDamage * 3.8 * 3.5 * 3.2) * (wDef.pellets > 1 ? 1.5 : 1);
      const dmg = Math.max(1, Math.min(maxAllowedDmg, Number(msg.damage) || wDef.baseDamage));

      if (msg.hitTargetId && msg.hitKind === 'bot') {
        const bot = this.bots.find((b) => b.id === msg.hitTargetId && b.alive);
        if (bot) {
          const killed = this.applyDamageToBot(bot, dmg, wDef.name);
          this.emit({
            type: 'hit_confirm',
            targetId: bot.id,
            damage: Math.round(dmg),
            killed,
            headshot: Boolean(msg.headshot),
            x: msg.hitX,
            y: msg.hitY,
            z: msg.hitZ,
          });
        }
      }

      const splash = Math.min(8.5, Number(msg.splashRadius) || 0);
      if (splash > 0.5 && now - p.lastShotAt >= 30) {
        for (const bot of this.bots) {
          if (!bot.alive || bot.id === msg.hitTargetId) continue;
          const d = Math.hypot(bot.x - msg.hitX, bot.y + 0.8 - msg.hitY, bot.z - msg.hitZ);
          if (d <= splash) {
            const sDmg = Math.round(dmg * (1 - d / (splash * 1.25)));
            const killed = this.applyDamageToBot(bot, sDmg, wDef.name);
            this.emit({
              type: 'hit_confirm',
              targetId: bot.id,
              damage: sDmg,
              killed,
              headshot: false,
              x: bot.x,
              y: bot.y + 1.2,
              z: bot.z,
            });
          }
        }
      }
      p.lastShotAt = now;
      return;
    }

    if (msg.type === 'open_chest') {
      if (!p.alive) return;
      const chest = this.chests.find((c) => c.id === msg.chestId);
      if (!chest || !chest.ready) return;
      const dist = Math.hypot(p.x - chest.x, p.z - chest.z);
      const maxReach = 6.5 + (p.upgrades.magnet || 0) * 2.2;
      if (dist > maxReach) return;

      const now = Date.now();
      chest.ready = false;
      chest.respawnAtMs = now + CHEST_RESPAWN_MS;
      chest.lastOpenedBy = p.name;
      chest.lastOpenedAt = now;

      const loot = rollChestLoot(this.wave, p.upgrades.luck || 0, chest.previewRarity);
      if (loot.kind === 'weapon' && loot.weaponId) {
        p.weaponId = loot.weaponId;
        p.weaponRarity = loot.rarity;
      } else if (loot.kind === 'armor') {
        const amount = loot.armorAmount || 40;
        p.armor = Math.min(p.maxArmor, p.armor + amount);
        p.hp = Math.min(p.maxHp, p.hp + 20);
      } else if (loot.kind === 'upgrade' && loot.upgradeId) {
        const uDef = UPGRADE_DEFS[loot.upgradeId];
        const cur = p.upgrades[loot.upgradeId] || 0;
        p.upgrades[loot.upgradeId] = Math.min(uDef.maxStacks, cur + 1);
        if (loot.upgradeId === 'armor') {
          p.maxShield += 35;
          p.shield = p.maxShield;
          p.hp = Math.min(p.maxHp, p.hp + 25);
        } else if (loot.upgradeId === 'plating') {
          p.maxArmor += 40;
          p.armor = p.maxArmor;
        } else if (loot.upgradeId === 'fortify') {
          p.armor = Math.min(p.maxArmor, p.armor + 25);
        } else if (loot.upgradeId === 'vitality') {
          p.maxHp += 30;
          p.hp = Math.min(p.maxHp, p.hp + 45);
        } else if (loot.upgradeId === 'heavy_plate') {
          p.maxArmor += 25;
          p.armor = Math.min(p.maxArmor, p.armor + 25);
          p.maxHp += 20;
          p.hp = Math.min(p.maxHp, p.hp + 20);
        } else if (loot.upgradeId === 'titan_core') {
          p.maxHp += 20;
          p.hp = Math.min(p.maxHp, p.hp + 20);
          p.maxShield += 20;
          p.shield = Math.min(p.maxShield, p.shield + 20);
          p.maxArmor += 20;
          p.armor = Math.min(p.maxArmor, p.armor + 20);
        }
      }
      p.score += 35;

      this.emit({
        type: 'chest_opened',
        chestId: chest.id,
        playerId: p.id,
        playerName: p.name,
        loot,
      });
      return;
    }

    if (msg.type === 'emote') {
      const def = EMOTE_MAP[msg.emoteId as EmoteId];
      if (!def) return;
      const until = Date.now() + def.duration * 1000;
      p.activeEmote = msg.emoteId;
      p.emoteUntilMs = until;
      this.emit({
        type: 'emote',
        playerId: p.id,
        emoteId: msg.emoteId,
        until,
      });
      return;
    }

    if (msg.type === 'restart') {
      this.reset();
    }
  }

  private tick() {
    if (!this.running) return;
    const now = Date.now();
    const dt = TICK_MS / 1000;
    const p = this.player;
    const roomBoxes = getMapDef(this.mapId).boxes;

    if (this.mode === 'ffa' && !this.winner) {
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      if (this.timeRemaining <= 0) {
        this.winner = p.name;
      }
    }

    for (const c of this.chests) {
      if (!c.ready && now >= c.respawnAtMs) {
        c.ready = true;
        c.previewRarity = rollRarity(Math.min(1.4, this.wave * 0.18));
      }
    }

    if (!p.alive && now >= p.respawnAt) {
      const sp = PLAYER_SPAWNS[Math.floor(Math.random() * 4) % PLAYER_SPAWNS.length];
      p.x = sp.x;
      p.z = sp.z;
      p.y = groundHeightAtBoxes(roomBoxes, sp.x, sp.z);
      p.hp = p.maxHp;
      p.shield = p.maxShield;
      const swBonus = (p.upgrades.second_wind || 0) * 25;
      p.armor = Math.min(p.maxArmor, Math.max(p.armor, Math.round(p.maxArmor * 0.5) + swBonus));
      p.alive = true;
    } else if (p.alive) {
      const delayMs = Math.max(1500, 4200 - (p.upgrades.shield_delay || 0) * 600);
      if (p.shield < p.maxShield && now - p.lastDamagedAt > delayMs) {
        const regenRate = 16 * (1 + (p.upgrades.shield_regen || 0) * 0.35);
        p.shield = Math.min(p.maxShield, p.shield + regenRate * dt);
      }
      const hpRegen = (p.upgrades.hp_regen || 0) * 3;
      if (hpRegen > 0 && p.hp < p.maxHp) {
        p.hp = Math.min(p.maxHp, p.hp + hpRegen * dt);
      }
      const armRegen = (p.upgrades.armor_regen || 0) * 2;
      if (armRegen > 0 && p.armor < p.maxArmor) {
        p.armor = Math.min(p.maxArmor, p.armor + armRegen * dt);
      }
    }
    if (p.activeEmote && now >= p.emoteUntilMs) {
      p.activeEmote = null;
    }

    // Bots update
    for (const bot of this.bots) {
      if (!bot.alive) {
        if (now >= bot.respawnAt) {
          const replacement = this.spawnBot(bot.kind);
          bot.x = replacement.x;
          bot.y = replacement.y;
          bot.z = replacement.z;
          bot.baseY = replacement.baseY;
          bot.maxHp = replacement.maxHp;
          bot.hp = replacement.maxHp;
          bot.alive = true;
          bot.lastShotAt = now + 900;
        }
        continue;
      }

      if (!p.alive) continue;
      const botEyeY = bot.kind === 'drone' ? bot.y : bot.y + 1.4;
      const targetVisible = !raycastBoxes(
        roomBoxes,
        bot.x,
        botEyeY,
        bot.z,
        p.x,
        p.y + 1.25,
        p.z,
      ).hit;
      bot.targetId = p.id;
      const dx = p.x - bot.x;
      const dz = p.z - bot.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      bot.yaw = Math.atan2(dx, dz);

      const preferredDist = bot.kind === 'drone' ? 14 : 10;
      const moveSpeed = (bot.kind === 'drone' ? 5.6 : 4.2) + Math.min(2.2, (this.wave - 1) * 0.25);

      let mx = 0;
      let mz = 0;
      if (dist > preferredDist + 2) {
        mx += (dx / dist) * moveSpeed;
        mz += (dz / dist) * moveSpeed;
      } else if (dist < preferredDist - 3) {
        mx -= (dx / dist) * moveSpeed * 0.7;
        mz -= (dz / dist) * moveSpeed * 0.7;
      }
      const strafeDir = Math.sin(now * 0.0008 + bot.hoverPhase) > 0 ? 1 : -1;
      mx += (-dz / dist) * moveSpeed * 0.45 * strafeDir;
      mz += (dx / dist) * moveSpeed * 0.45 * strafeDir;

      for (const other of this.bots) {
        if (other.id === bot.id || !other.alive) continue;
        const sdx = bot.x - other.x;
        const sdz = bot.z - other.z;
        const sd2 = sdx * sdx + sdz * sdz;
        if (sd2 > 0.001 && sd2 < 9) {
          const sd = Math.sqrt(sd2);
          mx += (sdx / sd) * 3.5;
          mz += (sdz / sd) * 3.5;
        }
      }

      bot.x = Math.max(-ARENA_HALF_SIZE + 4, Math.min(ARENA_HALF_SIZE - 4, bot.x + mx * dt));
      bot.z = Math.max(-ARENA_HALF_SIZE + 4, Math.min(ARENA_HALF_SIZE - 4, bot.z + mz * dt));

      const botRadius = bot.kind === 'drone' ? 0.9 : 0.65;
      for (let bi = 0; bi < roomBoxes.length; bi++) {
        const b = roomBoxes[bi];
        if (b.kind === 'platform') continue;
        if (bot.y >= b.y + b.h - 0.1) continue;
        const halfW = b.w * 0.5;
        const halfD = b.d * 0.5;
        const cx = Math.max(b.x - halfW, Math.min(bot.x, b.x + halfW));
        const cz = Math.max(b.z - halfD, Math.min(bot.z, b.z + halfD));
        const pdx = bot.x - cx;
        const pdz = bot.z - cz;
        const pd2 = pdx * pdx + pdz * pdz;
        if (pd2 < botRadius * botRadius) {
          if (pd2 > 1e-5) {
            const pd = Math.sqrt(pd2);
            const push = botRadius - pd;
            bot.x += (pdx / pd) * push;
            bot.z += (pdz / pd) * push;
          } else {
            const penX = halfW + botRadius - Math.abs(bot.x - b.x);
            const penZ = halfD + botRadius - Math.abs(bot.z - b.z);
            if (penX < penZ) bot.x += bot.x < b.x ? -penX : penX;
            else bot.z += bot.z < b.z ? -penZ : penZ;
          }
        }
      }

      if (bot.kind === 'drone') {
        bot.y = bot.baseY + Math.sin(now * 0.0028 + bot.hoverPhase) * 0.45;
      } else {
        bot.y = groundHeightAtBoxes(roomBoxes, bot.x, bot.z);
      }

      const finalOy = bot.kind === 'drone' ? bot.y : bot.y + 1.4;
      const canSeeNow =
        targetVisible &&
        dist < 32 &&
        !raycastBoxes(roomBoxes, bot.x, finalOy, bot.z, p.x, p.y + 1.25, p.z).hit;
      if (canSeeNow && now >= bot.lastShotAt && !this.winner) {
        const cooldown = Math.max(1050, (bot.kind === 'drone' ? 1700 : 1500) - this.wave * 50);
        bot.lastShotAt = now + cooldown + Math.random() * 550;
        const hitChance = bot.kind === 'drone' ? 0.42 : 0.38;
        const willHit = Math.random() < hitChance;
        const spread = willHit ? 0.35 : 2.1;
        let hx = p.x + (Math.random() - 0.5) * spread;
        let hy = p.y + 1.2 + (Math.random() - 0.5) * 0.5;
        let hz = p.z + (Math.random() - 0.5) * spread;

        const wallCheck = raycastBoxes(roomBoxes, bot.x, finalOy, bot.z, hx, hy, hz);
        if (wallCheck.hit) {
          hx = wallCheck.x;
          hy = wallCheck.y;
          hz = wallCheck.z;
        }

        const sdx = hx - bot.x;
        const sdy = hy - finalOy;
        const sdz = hz - bot.z;
        const slen = Math.hypot(sdx, sdy, sdz) || 1;
        this.emit({
          type: 'shot',
          shooterId: bot.id,
          weaponId: 'smg',
          rarity: 'common',
          ox: bot.x,
          oy: finalOy,
          oz: bot.z,
          dx: sdx / slen,
          dy: sdy / slen,
          dz: sdz / slen,
          hitX: hx,
          hitY: hy,
          hitZ: hz,
        });
        if (willHit && !wallCheck.hit) {
          const waveBonus = Math.min(5, Math.floor((this.wave - 1) * 0.7));
          const dmg = (bot.kind === 'drone' ? 4 : 6) + waveBonus;
          this.applyDamageToPlayer(dmg, bot.x, bot.z);
          const thornsStacks = p.upgrades.thorns || 0;
          if (thornsStacks > 0 && bot.alive) {
            const reflect = Math.max(1, Math.round(dmg * 0.6 * thornsStacks));
            this.applyDamageToBot(bot, reflect, 'Reactive Spikes');
          }
        }
      }
    }

    this.emit(this.serialize(now));
  }

  private serialize(now: number): RoomSnapshot {
    const p = this.player;
    return {
      type: 'state',
      roomCode: this.roomCode,
      mode: this.mode,
      mapId: this.mapId,
      wave: this.wave,
      timeRemaining: Math.max(0, Math.round(this.timeRemaining)),
      serverTime: now,
      winner: this.winner,
      players: [
        {
          id: p.id,
          slot: p.slot,
          name: p.name,
          colorHex: p.colorHex,
          x: p.x,
          y: p.y,
          z: p.z,
          yaw: p.yaw,
          pitch: p.pitch,
          vx: p.vx,
          vz: p.vz,
          hp: Math.round(p.hp),
          maxHp: p.maxHp,
          shield: Math.round(p.shield),
          maxShield: p.maxShield,
          armor: Math.round(p.armor),
          maxArmor: p.maxArmor,
          armorDR: Math.round(computeArmorMitigation(p.armor, p.upgrades.fortify || 0) * 100),
          alive: p.alive,
          respawnTimer: p.alive ? 0 : Math.max(0, (p.respawnAt - now) / 1000),
          kills: p.kills,
          deaths: p.deaths,
          score: p.score,
          weaponId: p.weaponId,
          weaponRarity: p.weaponRarity,
          activeEmote: now < p.emoteUntilMs ? p.activeEmote : null,
          emoteUntil: p.emoteUntilMs,
          upgrades: { ...p.upgrades },
        },
      ],
      bots: this.bots.map((b) => ({
        id: b.id,
        kind: b.kind,
        x: b.x,
        y: b.y,
        z: b.z,
        yaw: b.yaw,
        hp: Math.round(b.hp),
        maxHp: b.maxHp,
        alive: b.alive,
        targetId: b.targetId,
      })),
      chests: this.chests.map((c) => ({
        id: c.id,
        x: c.x,
        y: c.y,
        z: c.z,
        rotY: c.rotY,
        ready: c.ready,
        respawnIn: c.ready ? 0 : Math.max(0, (c.respawnAtMs - now) / 1000),
        previewRarity: c.previewRarity,
        lastOpenedBy: c.lastOpenedBy,
        lastOpenedAt: c.lastOpenedAt,
      })),
      feed: this.feed,
    };
  }
}
