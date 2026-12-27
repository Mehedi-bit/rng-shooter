import type { Rarity, WeaponId } from '../shared/protocol';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  public muted = false;

  public unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.buildNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private buildNoiseBuffer() {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 0.6;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  private playNoise(duration: number, filterFreq: number, q: number, gainPeak: number) {
    if (!this.ctx || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(q, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(now);
    src.stop(now + duration);
  }

  private playTone(
    type: OscillatorType,
    freqStart: number,
    freqEnd: number,
    duration: number,
    gainPeak: number,
    delay = 0,
  ) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public shoot(weaponId: WeaponId) {
    if (!this.ctx || this.muted) return;
    switch (weaponId) {
      case 'carbine':
        this.playNoise(0.09, 1400, 0.9, 0.16);
        this.playTone('triangle', 220, 62, 0.09, 0.14);
        break;
      case 'shotgun':
        this.playNoise(0.22, 620, 0.55, 0.28);
        this.playTone('sawtooth', 150, 38, 0.22, 0.2);
        break;
      case 'smg':
        this.playNoise(0.06, 2100, 1.1, 0.11);
        this.playTone('square', 290, 95, 0.055, 0.07);
        break;
      case 'railgun':
        this.playNoise(0.18, 2800, 1.4, 0.16);
        this.playTone('sawtooth', 920, 110, 0.24, 0.16);
        this.playTone('sine', 1800, 260, 0.18, 0.09);
        break;
      case 'launcher':
        this.playNoise(0.16, 420, 0.8, 0.22);
        this.playTone('sine', 190, 48, 0.24, 0.24);
        break;
      case 'pistol':
        this.playNoise(0.08, 1700, 1.0, 0.17);
        this.playTone('triangle', 320, 78, 0.09, 0.16);
        break;
      case 'burst':
        this.playNoise(0.07, 1650, 1.1, 0.14);
        this.playNoise(0.07, 1750, 1.1, 0.12);
        this.playTone('triangle', 260, 72, 0.07, 0.13);
        this.playTone('triangle', 275, 75, 0.07, 0.11, 0.055);
        this.playTone('triangle', 290, 78, 0.07, 0.11, 0.11);
        break;
      case 'lmg':
        this.playNoise(0.1, 980, 0.75, 0.19);
        this.playTone('sawtooth', 165, 52, 0.1, 0.14);
        break;
      case 'sniper':
        this.playNoise(0.24, 1950, 0.85, 0.26);
        this.playTone('sawtooth', 420, 44, 0.28, 0.22);
        break;
      case 'auto_shotgun':
        this.playNoise(0.18, 720, 0.6, 0.24);
        this.playTone('sawtooth', 140, 42, 0.18, 0.18);
        break;
      case 'plasma':
        this.playTone('sine', 740, 180, 0.16, 0.15);
        this.playTone('triangle', 1200, 320, 0.12, 0.08);
        break;
      case 'minigun':
        this.playNoise(0.045, 1850, 0.9, 0.1);
        this.playTone('square', 210, 82, 0.045, 0.07);
        break;
      case 'crossbow':
        this.playNoise(0.06, 2600, 2.2, 0.09);
        this.playTone('sine', 640, 190, 0.14, 0.14);
        break;
      case 'flak':
        this.playNoise(0.2, 520, 0.55, 0.24);
        this.playTone('triangle', 220, 56, 0.22, 0.2);
        break;
      // 6 Movement Items
      case 'grapple':
        this.playNoise(0.12, 2400, 1.8, 0.14);
        this.playTone('triangle', 520, 1180, 0.14, 0.14);
        break;
      case 'shock_bow':
      case 'bounce_pad':
      case 'repulsor':
        this.playNoise(0.18, 860, 0.7, 0.2);
        this.playTone('sine', 480, 95, 0.24, 0.22);
        this.playTone('triangle', 220, 740, 0.16, 0.1, 0.03);
        break;
      case 'jet_pack':
        this.playNoise(0.22, 720, 0.45, 0.2);
        this.playTone('sawtooth', 120, 260, 0.18, 0.12);
        break;
      case 'blink_blade':
        this.playNoise(0.08, 3200, 1.8, 0.14);
        this.playTone('sine', 1320, 320, 0.16, 0.15);
        break;
      // New ballistic / shotgun / sniper / energy / launcher voices
      case 'deagle':
      case 'revolver':
        this.playNoise(0.14, 1250, 0.85, 0.24);
        this.playTone('sawtooth', 260, 54, 0.16, 0.2);
        break;
      case 'dual_smg':
        this.playNoise(0.05, 2250, 1.0, 0.11);
        this.playTone('square', 340, 110, 0.05, 0.07);
        break;
      case 'silenced_smg':
        this.playNoise(0.055, 2800, 1.9, 0.08);
        this.playTone('sine', 240, 95, 0.055, 0.08);
        break;
      case 'bullpup':
      case 'battle_rifle':
      case 'ak_rifle':
      case 'marksman':
        this.playNoise(0.1, weaponId === 'battle_rifle' ? 1050 : 1380, 0.85, 0.18);
        this.playTone('triangle', weaponId === 'ak_rifle' ? 185 : 240, 58, 0.1, 0.16);
        break;
      case 'double_barrel':
      case 'sawed_off':
      case 'flechette':
        this.playNoise(0.24, 540, 0.5, 0.3);
        this.playTone('sawtooth', 135, 34, 0.24, 0.22);
        break;
      case 'heavy_sniper':
      case 'bolt_sniper':
        this.playNoise(0.28, 1750, 0.75, 0.3);
        this.playTone('sawtooth', 390, 36, 0.32, 0.26);
        break;
      case 'laser_rifle':
      case 'gatling_laser':
      case 'cryo_rifle':
        this.playTone('sine', weaponId === 'cryo_rifle' ? 1150 : 980, 290, 0.1, 0.11);
        this.playTone('triangle', 1600, 420, 0.08, 0.06);
        break;
      case 'ion_cannon':
      case 'tesla':
      case 'plasma_pistol':
      case 'acid_sprayer':
        this.playNoise(0.11, 1400, 1.2, 0.11);
        this.playTone('sawtooth', weaponId === 'ion_cannon' ? 420 : 680, 110, 0.18, 0.14);
        break;
      case 'rpg':
      case 'cluster_launcher':
      case 'grenade_pistol':
        this.playNoise(0.2, 360, 0.7, 0.26);
        this.playTone('sine', 165, 38, 0.28, 0.26);
        break;
      case 'harpoon':
        this.playNoise(0.09, 2100, 1.9, 0.12);
        this.playTone('triangle', 480, 120, 0.16, 0.18);
        break;
    }
  }

  public explosion() {
    if (!this.ctx || this.muted) return;
    this.playNoise(0.45, 280, 0.4, 0.3);
    this.playTone('sawtooth', 95, 28, 0.4, 0.22);
  }

  public hit(headshot = false, killed = false) {
    if (!this.ctx || this.muted) return;
    this.playTone('triangle', headshot ? 1550 : 980, headshot ? 1120 : 640, 0.06, 0.12);
    if (killed) {
      this.playTone('sine', 520, 880, 0.14, 0.13, 0.03);
      this.playTone('sine', 780, 1180, 0.16, 0.09, 0.07);
    }
  }

  public reload() {
    if (!this.ctx || this.muted) return;
    this.playTone('square', 320, 210, 0.05, 0.06);
    this.playTone('square', 480, 620, 0.06, 0.06, 0.16);
  }

  public chestOpen(rarity: Rarity) {
    if (!this.ctx || this.muted) return;
    this.playNoise(0.12, 900, 1.0, 0.09);
    const notes =
      rarity === 'mythic'
        ? [523, 659, 784, 1046, 1318]
        : rarity === 'legendary'
          ? [523, 659, 784, 1046]
          : rarity === 'epic'
            ? [440, 554, 659, 880]
            : rarity === 'rare'
              ? [392, 494, 587]
              : [330, 440];
    notes.forEach((n, idx) => {
      this.playTone('triangle', n, n * 1.01, 0.26, 0.11, idx * 0.065);
    });
  }

  public emote() {
    if (!this.ctx || this.muted) return;
    this.playTone('sine', 494, 740, 0.14, 0.09);
    this.playTone('sine', 659, 988, 0.18, 0.08, 0.07);
  }

  public damaged() {
    if (!this.ctx || this.muted) return;
    this.playNoise(0.11, 320, 0.7, 0.16);
    this.playTone('sine', 120, 55, 0.14, 0.15);
  }
}

export const soundEngine = new SoundEngine();
