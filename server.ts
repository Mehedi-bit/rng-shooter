import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import {
  ARENA_HALF_SIZE,
  EMOTE_MAP,
  MAX_PLAYERS_PER_ROOM,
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
} from './src/shared/protocol.ts';
import {
  getMapDef,
  groundHeightAtBoxes,
  raycastBoxes,
  type MapId,
} from './src/shared/maps.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const TICK_MS = 50; // 20 Hz authoritative simulation
const CHEST_RESPAWN_MS = 22000;
const FFA_TARGET_SCORE = 25;
const FFA_DURATION_SEC = 240;

interface ServerPlayer extends NetPlayer {
  ws: WebSocket;
  lastDamagedAt: number;
  lastShotAt: number;
  respawnAt: number;
  emoteUntilMs: number;
}

interface ServerBot extends NetBot {
  vx: number;
  vz: number;
  baseY: number;
  lastShotAt: number;
  respawnAt: number;
  hoverPhase: number;
}

interface ServerChest extends NetChest {
  respawnAtMs: number;
}

interface Room {
  code: string;
  mode: GameMode;
  mapId: MapId;
  wave: number;
  waveKills: number;
  waveTarget: number;
  timeRemaining: number;
  winner: string | null;
  players: Map<string, ServerPlayer>;
  bots: ServerBot[];
  chests: ServerChest[];
  feed: KillFeedItem[];
  botCounter: number;
  feedCounter: number;
  createdAt: number;
}

const rooms = new Map<string, Room>();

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
  return clean || `Ranger`;
}

function createChestList(wave: number, mapId: MapId): ServerChest[] {
  const mapDef = getMapDef(mapId);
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

function findClearBotSpawn(
  boxes: ReturnType<typeof getMapDef>['boxes'],
  preferredDistMin = 24,
  preferredDistMax = 38,
): { x: number; z: number } {
  for (let attempt = 0; attempt < 16; attempt++) {
    const angle = Math.random() * Math.PI * 2;
    const dist = preferredDistMin + Math.random() * (preferredDistMax - preferredDistMin);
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

function spawnBotForRoom(room: Room, forceKind?: 'drone' | 'raider'): ServerBot {
  room.botCounter += 1;
  const boxes = getMapDef(room.mapId).boxes;
  const isDrone = forceKind ? forceKind === 'drone' : Math.random() < 0.45;
  const { x, z } = findClearBotSpawn(boxes);
  const baseY = isDrone ? 2.6 + Math.random() * 1.4 : groundHeightAtBoxes(boxes, x, z);
  const waveScale = 1 + (room.wave - 1) * 0.22;
  const maxHp = Math.round((isDrone ? 65 : 95) * waveScale);
  return {
    id: `bot_${room.botCounter}`,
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

function getOrCreateRoom(rawCode: string, mode: GameMode = 'coop', mapId: MapId = 'iron_mesa'): Room {
  const code = sanitizeRoomCode(rawCode);
  const existing = rooms.get(code);
  if (existing) return existing;
  const validMapId = getMapDef(mapId).id;
  const room: Room = {
    code,
    mode,
    mapId: validMapId,
    wave: 1,
    waveKills: 0,
    waveTarget: 10,
    timeRemaining: FFA_DURATION_SEC,
    winner: null,
    players: new Map(),
    bots: [],
    chests: createChestList(1, validMapId),
    feed: [],
    botCounter: 0,
    feedCounter: 0,
    createdAt: Date.now(),
  };
  const desiredBots = mode === 'coop' ? 6 : 4;
  for (let i = 0; i < desiredBots; i++) {
    room.bots.push(spawnBotForRoom(room, i % 2 === 0 ? 'raider' : 'drone'));
  }
  rooms.set(code, room);
  return room;
}

function pushFeed(room: Room, killer: string, victim: string, weapon: string, colorHex: string) {
  room.feedCounter += 1;
  room.feed.unshift({
    id: `f_${room.feedCounter}`,
    killer,
    victim,
    weapon,
    colorHex,
    ts: Date.now(),
  });
  if (room.feed.length > 5) {
    room.feed.length = 5;
  }
}

function serializeRoom(room: Room, now: number): RoomSnapshot {
  const players: NetPlayer[] = [];
  for (const p of room.players.values()) {
    players.push({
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
      upgrades: p.upgrades,
    });
  }
  const bots: NetBot[] = room.bots.map((b) => ({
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
  }));
  const chests: NetChest[] = room.chests.map((c) => ({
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
  }));
  return {
    type: 'state',
    roomCode: room.code,
    mode: room.mode,
    mapId: room.mapId,
    wave: room.wave,
    timeRemaining: Math.max(0, Math.round(room.timeRemaining)),
    serverTime: now,
    winner: room.winner,
    players,
    bots,
    chests,
    feed: room.feed,
  };
}

function sendJson(ws: WebSocket, msg: ServerMessage) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function broadcast(room: Room, msg: ServerMessage, exceptId?: string) {
  const payload = JSON.stringify(msg);
  for (const p of room.players.values()) {
    if (exceptId && p.id === exceptId) continue;
    if (p.ws.readyState === WebSocket.OPEN) {
      p.ws.send(payload);
    }
  }
}

function applyDamageToPlayer(
  room: Room,
  target: ServerPlayer,
  amount: number,
  fromX: number,
  fromZ: number,
  attacker?: ServerPlayer,
  weaponName?: string,
): boolean {
  if (!target.alive || amount <= 0) return false;
  const now = Date.now();
  target.lastDamagedAt = now;

  // Evasion dodge chance (max 40%)
  const evasionChance = Math.min(0.4, (target.upgrades.evasion || 0) * 0.08);
  if (evasionChance > 0 && Math.random() < evasionChance) {
    return false;
  }

  // Bot damage resistance (Flak Vest, max 45%)
  let adjusted = amount;
  if (!attacker) {
    const botRes = Math.min(0.45, (target.upgrades.blast_resist || 0) * 0.1);
    adjusted = Math.max(1, adjusted * (1 - botRes));
  }

  // Armor mitigates incoming damage by 35%-65% while plating durability lasts!
  const dr = computeArmorMitigation(target.armor, target.upgrades.fortify || 0);
  const mitigatedDmg = dr > 0 ? Math.max(1, adjusted * (1 - dr)) : adjusted;
  if (target.armor > 0) {
    // Wear down armor durability proportionally to damage blocked
    const wear = Math.max(1, adjusted * 0.42);
    target.armor = Math.max(0, target.armor - wear);
  }

  // Reactive Spikes (thorns) reflect damage to attacking player
  const thornsStacks = target.upgrades.thorns || 0;
  if (thornsStacks > 0 && attacker && attacker.id !== target.id && attacker.alive) {
    const reflect = Math.max(1, Math.round(amount * 0.25 * thornsStacks));
    attacker.hp = Math.max(1, attacker.hp - reflect);
  }

  let rem = mitigatedDmg;
  if (target.shield > 0) {
    const absorbed = Math.min(target.shield, rem);
    target.shield -= absorbed;
    rem -= absorbed;
  }
  if (rem > 0) {
    target.hp = Math.max(0, target.hp - rem);
  }

  sendJson(target.ws, {
    type: 'damaged',
    amount: Math.round(mitigatedDmg),
    fromX,
    fromZ,
    killerName: target.hp <= 0 ? attacker?.name || 'Raider Bot' : undefined,
  });

  if (target.hp <= 0) {
    target.alive = false;
    target.deaths += 1;
    const swStacks = target.upgrades.second_wind || 0;
    const respawnMs = Math.max(1200, 3200 - swStacks * 600);
    target.respawnAt = now + respawnMs;
    if (attacker && attacker.id !== target.id) {
      attacker.kills += 1;
      const scoreMult = 1 + (attacker.upgrades.score_boost || 0) * 0.25;
      attacker.score += Math.round(100 * scoreMult);
      const vampStacks = attacker.upgrades.vamp || 0;
      if (vampStacks > 0) {
        attacker.hp = Math.min(attacker.maxHp, attacker.hp + vampStacks * 14);
      }
      const scavStacks = attacker.upgrades.scavenger || 0;
      if (scavStacks > 0) {
        attacker.armor = Math.min(attacker.maxArmor, attacker.armor + scavStacks * 8);
      }
      const ksStacks = attacker.upgrades.kill_shield || 0;
      if (ksStacks > 0) {
        attacker.shield = Math.min(attacker.maxShield, attacker.shield + ksStacks * 18);
      }
      pushFeed(room, attacker.name, target.name, weaponName || 'Carbine', attacker.colorHex);
      if (room.mode === 'ffa' && attacker.kills >= FFA_TARGET_SCORE && !room.winner) {
        room.winner = attacker.name;
      }
    } else {
      pushFeed(room, 'Raider Unit', target.name, 'Plasma', '#ef4444');
    }
    return true;
  }
  return false;
}

function applyDamageToBot(
  room: Room,
  bot: ServerBot,
  amount: number,
  attacker: ServerPlayer,
  weaponName: string,
): boolean {
  if (!bot.alive || amount <= 0) return false;
  bot.hp = Math.max(0, bot.hp - amount);
  if (bot.hp <= 0) {
    bot.alive = false;
    bot.respawnAt = Date.now() + (room.mode === 'coop' ? 3500 : 6500);
    attacker.kills += 1;
    const scoreMult = 1 + (attacker.upgrades.score_boost || 0) * 0.25;
    attacker.score += Math.round((bot.kind === 'drone' ? 60 : 80) * scoreMult);
    const vampStacks = attacker.upgrades.vamp || 0;
    if (vampStacks > 0) {
      attacker.hp = Math.min(attacker.maxHp, attacker.hp + vampStacks * 14);
    }
    const scavStacks = attacker.upgrades.scavenger || 0;
    if (scavStacks > 0) {
      attacker.armor = Math.min(attacker.maxArmor, attacker.armor + scavStacks * 8);
    }
    const ksStacks = attacker.upgrades.kill_shield || 0;
    if (ksStacks > 0) {
      attacker.shield = Math.min(attacker.maxShield, attacker.shield + ksStacks * 18);
    }
    pushFeed(
      room,
      attacker.name,
      bot.kind === 'drone' ? 'Sentinel Drone' : 'Raider Bot',
      weaponName,
      attacker.colorHex,
    );

    if (room.mode === 'coop') {
      room.waveKills += 1;
      if (room.waveKills >= room.waveTarget) {
        room.wave += 1;
        room.waveKills = 0;
        room.waveTarget = 8 + room.wave * 3;
        // Refresh chests & repair squad armor on wave clear!
        for (const c of room.chests) {
          c.ready = true;
          c.respawnAtMs = 0;
          c.previewRarity = rollRarity(Math.min(1.4, room.wave * 0.2));
        }
        for (const pl of room.players.values()) {
          if (pl.alive) {
            pl.armor = Math.min(pl.maxArmor, pl.armor + 35);
          }
        }
        // Add up to 10 bots as waves climb
        const maxBots = Math.min(10, 5 + room.wave);
        while (room.bots.length < maxBots) {
          room.bots.push(spawnBotForRoom(room));
        }
      }
    }
    return true;
  }
  return false;
}

function resetRoom(room: Room) {
  room.wave = 1;
  room.waveKills = 0;
  room.waveTarget = 10;
  room.timeRemaining = FFA_DURATION_SEC;
  room.winner = null;
  room.feed = [];
  const mapBoxes = getMapDef(room.mapId).boxes;
  room.chests = createChestList(1, room.mapId);
  room.bots = [];
  const desiredBots = room.mode === 'coop' ? 6 : 4;
  for (let i = 0; i < desiredBots; i++) {
    room.bots.push(spawnBotForRoom(room, i % 2 === 0 ? 'raider' : 'drone'));
  }
  for (const p of room.players.values()) {
    const sp = PLAYER_SPAWNS[p.slot % PLAYER_SPAWNS.length];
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
}

// 20 Hz Simulation Tick
setInterval(() => {
  const now = Date.now();
  const dt = TICK_MS / 1000;

  for (const [code, room] of rooms.entries()) {
    if (room.players.size === 0) {
      if (now - room.createdAt > 60000) {
        rooms.delete(code);
      }
      continue;
    }

    if (room.mode === 'ffa' && !room.winner) {
      room.timeRemaining = Math.max(0, room.timeRemaining - dt);
      if (room.timeRemaining <= 0) {
        let best: ServerPlayer | null = null;
        for (const p of room.players.values()) {
          if (!best || p.kills > best.kills) best = p;
        }
        room.winner = best ? best.name : 'Draw';
      }
    }

    // Chest respawn
    for (const c of room.chests) {
      if (!c.ready && now >= c.respawnAtMs) {
        c.ready = true;
        c.previewRarity = rollRarity(Math.min(1.4, room.wave * 0.18));
      }
    }

    // Player respawn, shield regen & passive HP/Armor regen
    const roomBoxes = getMapDef(room.mapId).boxes;
    for (const p of room.players.values()) {
      if (!p.alive && now >= p.respawnAt) {
        const sp = PLAYER_SPAWNS[(p.slot + Math.floor(Math.random() * 4)) % PLAYER_SPAWNS.length];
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
    }

    // AI Bots update
    const alivePlayers = Array.from(room.players.values()).filter((p) => p.alive);
    for (const bot of room.bots) {
      if (!bot.alive) {
        if (now >= bot.respawnAt) {
          const replacement = spawnBotForRoom(room, bot.kind);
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

      if (alivePlayers.length === 0) continue;
      const botEyeY = bot.kind === 'drone' ? bot.y : bot.y + 1.4;
      let target = alivePlayers[0];
      let targetVisible = false;
      let bestScore = Infinity;
      for (const p of alivePlayers) {
        const dx = p.x - bot.x;
        const dz = p.z - bot.z;
        const d2 = dx * dx + dz * dz;
        const visible = !raycastBoxes(roomBoxes, bot.x, botEyeY, bot.z, p.x, p.y + 1.25, p.z).hit;
        // Strongly prefer players with clear line of sight over ones behind cover
        const score = visible ? d2 : d2 + 2500;
        if (score < bestScore) {
          bestScore = score;
          target = p;
          targetVisible = visible;
        }
      }
      bot.targetId = target.id;
      const dx = target.x - bot.x;
      const dz = target.z - bot.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      bot.yaw = Math.atan2(dx, dz);

      const preferredDist = bot.kind === 'drone' ? 14 : 10;
      const moveSpeed = (bot.kind === 'drone' ? 5.6 : 4.2) + Math.min(2.2, (room.wave - 1) * 0.25);

      let mx = 0;
      let mz = 0;
      if (dist > preferredDist + 2) {
        mx += (dx / dist) * moveSpeed;
        mz += (dz / dist) * moveSpeed;
      } else if (dist < preferredDist - 3) {
        mx -= (dx / dist) * moveSpeed * 0.7;
        mz -= (dz / dist) * moveSpeed * 0.7;
      }
      // Subtle strafe
      const strafeDir = Math.sin(now * 0.0008 + bot.hoverPhase) > 0 ? 1 : -1;
      mx += (-dz / dist) * moveSpeed * 0.45 * strafeDir;
      mz += (dx / dist) * moveSpeed * 0.45 * strafeDir;

      // Soft separation from other bots
      for (const other of room.bots) {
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

      // Keep bots out of solid walls/crates/bunkers so they never shoot from inside cover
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

      // Bot shooting (only with clear line of sight — never through walls!)
      const finalOy = bot.kind === 'drone' ? bot.y : bot.y + 1.4;
      const canSeeNow =
        targetVisible &&
        dist < 32 &&
        !raycastBoxes(roomBoxes, bot.x, finalOy, bot.z, target.x, target.y + 1.25, target.z).hit;
      if (canSeeNow && now >= bot.lastShotAt && !room.winner) {
        const cooldown = Math.max(1050, (bot.kind === 'drone' ? 1700 : 1500) - room.wave * 50);
        bot.lastShotAt = now + cooldown + Math.random() * 550;
        const hitChance = bot.kind === 'drone' ? 0.42 : 0.38;
        const willHit = Math.random() < hitChance;
        const oy = finalOy;
        const spread = willHit ? 0.35 : 2.1;
        let hx = target.x + (Math.random() - 0.5) * spread;
        let hy = target.y + 1.2 + (Math.random() - 0.5) * 0.5;
        let hz = target.z + (Math.random() - 0.5) * spread;

        // Verify the actual shot ray doesn't clip a wall/crate corner
        const wallCheck = raycastBoxes(roomBoxes, bot.x, oy, bot.z, hx, hy, hz);
        if (wallCheck.hit) {
          hx = wallCheck.x;
          hy = wallCheck.y;
          hz = wallCheck.z;
        }

        const sdx = hx - bot.x;
        const sdy = hy - oy;
        const sdz = hz - bot.z;
        const slen = Math.hypot(sdx, sdy, sdz) || 1;
        broadcast(room, {
          type: 'shot',
          shooterId: bot.id,
          weaponId: 'smg',
          rarity: 'common',
          ox: bot.x,
          oy,
          oz: bot.z,
          dx: sdx / slen,
          dy: sdy / slen,
          dz: sdz / slen,
          hitX: hx,
          hitY: hy,
          hitZ: hz,
        });
        if (willHit && !wallCheck.hit) {
          const waveBonus = Math.min(5, Math.floor((room.wave - 1) * 0.7));
          const dmg = (bot.kind === 'drone' ? 4 : 6) + waveBonus;
          applyDamageToPlayer(room, target, dmg, bot.x, bot.z);
          // Reactive Spikes reflect damage back onto attacking bot!
          const thornsStacks = target.upgrades.thorns || 0;
          if (thornsStacks > 0 && bot.alive) {
            const reflect = Math.max(1, Math.round(dmg * 0.6 * thornsStacks));
            applyDamageToBot(room, bot, reflect, target, 'Reactive Spikes');
          }
        }
      }
    }

    // Broadcast authoritative snapshot
    broadcast(room, serializeRoom(room, now));
  }
}, TICK_MS);

async function bootstrap() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  app.get('/api/rooms', (_req, res) => {
    const list = [];
    for (const r of rooms.values()) {
      if (r.players.size > 0) {
        list.push({
          code: r.code,
          mode: r.mode,
          mapId: r.mapId,
          players: r.players.size,
          maxPlayers: MAX_PLAYERS_PER_ROOM,
          wave: r.wave,
        });
      }
    }
    res.json({ rooms: list });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws: WebSocket) => {
    let activeRoom: Room | null = null;
    let activePlayer: ServerPlayer | null = null;

    ws.on('message', (raw) => {
      let msg: ClientMessage;
      try {
        msg = JSON.parse(String(raw)) as ClientMessage;
      } catch {
        return;
      }

      if (msg.type === 'join') {
        const room = getOrCreateRoom(msg.roomCode, msg.mode || 'coop', msg.mapId || 'iron_mesa');
        if (room.players.size >= MAX_PLAYERS_PER_ROOM) {
          sendJson(ws, {
            type: 'error',
            message: `Room ${room.code} is full (${MAX_PLAYERS_PER_ROOM}/${MAX_PLAYERS_PER_ROOM} players).`,
          });
          return;
        }
        // Pick first open slot 0..MAX_PLAYERS_PER_ROOM-1
        const usedSlots = new Set<number>();
        for (const p of room.players.values()) usedSlots.add(p.slot);
        let slot = 0;
        while (usedSlots.has(slot) && slot < MAX_PLAYERS_PER_ROOM) slot++;

        const color = PLAYER_COLORS[slot % PLAYER_COLORS.length];
        const spawn = PLAYER_SPAWNS[slot % PLAYER_SPAWNS.length];
        const roomBoxes = getMapDef(room.mapId).boxes;
        const playerId = `p_${Math.random().toString(36).slice(2, 10)}`;
        const player: ServerPlayer = {
          id: playerId,
          slot,
          name: sanitizeName(msg.name) || `Ranger ${slot + 1}`,
          colorHex: color.hex,
          x: spawn.x,
          y: groundHeightAtBoxes(roomBoxes, spawn.x, spawn.z),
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
          ws,
          lastDamagedAt: 0,
          lastShotAt: 0,
          respawnAt: 0,
        };
        room.players.set(playerId, player);
        activeRoom = room;
        activePlayer = player;
        sendJson(ws, {
          type: 'welcome',
          playerId,
          roomCode: room.code,
          mode: room.mode,
          mapId: room.mapId,
          slot,
          snapshot: serializeRoom(room, Date.now()),
        });
        return;
      }

      if (!activeRoom || !activePlayer) return;
      const room = activeRoom;
      const player = activePlayer;

      if (msg.type === 'move') {
        if (!player.alive) return;
        player.x = Math.max(-ARENA_HALF_SIZE, Math.min(ARENA_HALF_SIZE, Number(msg.x) || 0));
        player.z = Math.max(-ARENA_HALF_SIZE, Math.min(ARENA_HALF_SIZE, Number(msg.z) || 0));
        player.y = Math.max(0, Math.min(18, Number(msg.y) || 0));
        player.yaw = Number(msg.yaw) || 0;
        player.pitch = Math.max(-1.45, Math.min(1.45, Number(msg.pitch) || 0));
        player.vx = Number(msg.vx) || 0;
        player.vz = Number(msg.vz) || 0;
        if (WEAPON_DEFS[msg.weaponId]) player.weaponId = msg.weaponId;
        if (RARITY_CONFIG[msg.weaponRarity]) player.weaponRarity = msg.weaponRarity;
        return;
      }

      if (msg.type === 'shoot') {
        if (!player.alive || room.winner) return;
        const wDef = WEAPON_DEFS[msg.weaponId];
        if (!wDef) return;
        const now = Date.now();
        // Broadcast tracer to everyone else
        broadcast(
          room,
          {
            type: 'shot',
            shooterId: player.id,
            weaponId: msg.weaponId,
            rarity: player.weaponRarity,
            ox: msg.ox,
            oy: msg.oy,
            oz: msg.oz,
            dx: msg.dx,
            dy: msg.dy,
            dz: msg.dz,
            hitX: msg.hitX,
            hitY: msg.hitY,
            hitZ: msg.hitZ,
          },
          player.id,
        );

        const maxAllowedDmg = Math.round(wDef.baseDamage * 3.8 * 3.5 * 3.2) * (wDef.pellets > 1 ? 1.5 : 1);
        const dmg = Math.max(1, Math.min(maxAllowedDmg, Number(msg.damage) || wDef.baseDamage));

        if (msg.hitTargetId && msg.hitKind === 'bot') {
          const bot = room.bots.find((b) => b.id === msg.hitTargetId && b.alive);
          if (bot) {
            const killed = applyDamageToBot(room, bot, dmg, player, wDef.name);
            sendJson(player.ws, {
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
        } else if (msg.hitTargetId && msg.hitKind === 'player' && room.mode === 'ffa') {
          const target = room.players.get(msg.hitTargetId);
          if (target && target.id !== player.id && target.alive) {
            const killed = applyDamageToPlayer(
              room,
              target,
              dmg,
              player.x,
              player.z,
              player,
              wDef.name,
            );
            sendJson(player.ws, {
              type: 'hit_confirm',
              targetId: target.id,
              damage: Math.round(dmg),
              killed,
              headshot: Boolean(msg.headshot),
              x: msg.hitX,
              y: msg.hitY,
              z: msg.hitZ,
            });
          }
        }

        // Splash damage (launcher / explosive upgrade)
        const splash = Math.min(8.5, Number(msg.splashRadius) || 0);
        if (splash > 0.5 && now - player.lastShotAt >= 30) {
          for (const bot of room.bots) {
            if (!bot.alive || bot.id === msg.hitTargetId) continue;
            const d = Math.hypot(bot.x - msg.hitX, bot.y + 0.8 - msg.hitY, bot.z - msg.hitZ);
            if (d <= splash) {
              const sDmg = Math.round(dmg * (1 - d / (splash * 1.25)));
              const killed = applyDamageToBot(room, bot, sDmg, player, wDef.name);
              sendJson(player.ws, {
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
          if (room.mode === 'ffa') {
            for (const other of room.players.values()) {
              if (!other.alive || other.id === player.id || other.id === msg.hitTargetId) continue;
              const d = Math.hypot(other.x - msg.hitX, other.y + 1.0 - msg.hitY, other.z - msg.hitZ);
              if (d <= splash) {
                const sDmg = Math.round(dmg * 0.75 * (1 - d / (splash * 1.25)));
                const killed = applyDamageToPlayer(
                  room,
                  other,
                  sDmg,
                  msg.hitX,
                  msg.hitZ,
                  player,
                  wDef.name,
                );
                sendJson(player.ws, {
                  type: 'hit_confirm',
                  targetId: other.id,
                  damage: sDmg,
                  killed,
                  headshot: false,
                  x: other.x,
                  y: other.y + 1.4,
                  z: other.z,
                });
              }
            }
          }
        }
        player.lastShotAt = now;
        return;
      }

      if (msg.type === 'open_chest') {
        if (!player.alive) return;
        const chest = room.chests.find((c) => c.id === msg.chestId);
        if (!chest || !chest.ready) return;
        const dist = Math.hypot(player.x - chest.x, player.z - chest.z);
        const maxReach = 6.5 + (player.upgrades.magnet || 0) * 2.2;
        if (dist > maxReach) return;

        // Idempotent chest open
        const now = Date.now();
        chest.ready = false;
        chest.respawnAtMs = now + CHEST_RESPAWN_MS;
        chest.lastOpenedBy = player.name;
        chest.lastOpenedAt = now;

        const loot = rollChestLoot(room.wave, player.upgrades.luck || 0);
        // Apply preview rarity bias for visual honesty
        loot.rarity = chest.previewRarity;
        if (loot.kind === 'weapon' && loot.weaponId) {
          loot.title = `${RARITY_CONFIG[loot.rarity].label} ${WEAPON_DEFS[loot.weaponId].name}`;
          player.weaponId = loot.weaponId;
          player.weaponRarity = loot.rarity;
        } else if (loot.kind === 'armor') {
          const amount = loot.armorAmount || 50;
          loot.title = `${RARITY_CONFIG[loot.rarity].label} Armor Kit`;
          loot.subtitle = `+${amount} Armor & +20 HP`;
          player.armor = Math.min(player.maxArmor, player.armor + amount);
          player.hp = Math.min(player.maxHp, player.hp + 20);
        } else if (loot.kind === 'upgrade' && loot.upgradeId) {
          const uDef = UPGRADE_DEFS[loot.upgradeId];
          loot.subtitle = `${uDef.shortStat} · ${RARITY_CONFIG[loot.rarity].label} Mod`;
          const cur = player.upgrades[loot.upgradeId] || 0;
          player.upgrades[loot.upgradeId] = Math.min(uDef.maxStacks, cur + 1);
          if (loot.upgradeId === 'armor') {
            player.maxShield += 35;
            player.shield = player.maxShield;
            player.hp = Math.min(player.maxHp, player.hp + 25);
          } else if (loot.upgradeId === 'plating') {
            player.maxArmor += 40;
            player.armor = player.maxArmor;
          } else if (loot.upgradeId === 'fortify') {
            player.armor = Math.min(player.maxArmor, player.armor + 25);
          } else if (loot.upgradeId === 'vitality') {
            player.maxHp += 30;
            player.hp = Math.min(player.maxHp, player.hp + 45);
          } else if (loot.upgradeId === 'heavy_plate') {
            player.maxArmor += 25;
            player.armor = Math.min(player.maxArmor, player.armor + 25);
            player.maxHp += 20;
            player.hp = Math.min(player.maxHp, player.hp + 20);
          } else if (loot.upgradeId === 'titan_core') {
            player.maxHp += 20;
            player.hp = Math.min(player.maxHp, player.hp + 20);
            player.maxShield += 20;
            player.shield = Math.min(player.maxShield, player.shield + 20);
            player.maxArmor += 20;
            player.armor = Math.min(player.maxArmor, player.armor + 20);
          }
        }
        player.score += 35;

        broadcast(room, {
          type: 'chest_opened',
          chestId: chest.id,
          playerId: player.id,
          playerName: player.name,
          loot,
        });
        return;
      }

      if (msg.type === 'emote') {
        const def = EMOTE_MAP[msg.emoteId as EmoteId];
        if (!def) return;
        const until = Date.now() + def.duration * 1000;
        player.activeEmote = msg.emoteId;
        player.emoteUntilMs = until;
        broadcast(room, {
          type: 'emote',
          playerId: player.id,
          emoteId: msg.emoteId,
          until,
        });
        return;
      }

      if (msg.type === 'restart') {
        resetRoom(room);
        return;
      }
    });

    ws.on('close', () => {
      if (activeRoom && activePlayer) {
        activeRoom.players.delete(activePlayer.id);
      }
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Iron Mesa server listening on http://0.0.0.0:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
