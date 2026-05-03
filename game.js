'use strict';

// ---- Web Audio helpers ----
let audioCtx = null;

function initAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
}

function playSound(type) {
  if (!audioCtx) return;
  const ctx = audioCtx;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(ctx.destination);

  if (type === 'LASER') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(500, now);
    osc.frequency.exponentialRampToValueAtTime(1600, now + 0.18);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.start(now); osc.stop(now + 0.22);
  } else if (type === 'MOUSE') {
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.setValueAtTime(720, now + 0.04);
    osc.frequency.setValueAtTime(480, now + 0.09);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.start(now); osc.stop(now + 0.18);
  } else if (type === 'FISH') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(380, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.4);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    osc.start(now); osc.stop(now + 0.4);
  } else if (type === 'COMBO') {
    osc.type = 'triangle';
    const freqs = [440, 550, 660, 880];
    freqs.forEach((f, i) => osc.frequency.setValueAtTime(f, now + i * 0.07));
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.start(now); osc.stop(now + 0.45);
  } else if (type === 'LEVELUP') {
    osc.type = 'triangle';
    [523, 659, 784, 1047].forEach((f, i) => osc.frequency.setValueAtTime(f, now + i * 0.1));
    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    osc.start(now); osc.stop(now + 0.55);
  }
}

function vibrate(ms) {
  if (navigator.vibrate) navigator.vibrate(ms);
}

// ---- Particle ----
class Particle {
  constructor(x, y, color) {
    this.x = x; this.y = y;
    this.vx = (Math.random() - 0.5) * 12;
    this.vy = (Math.random() - 0.5) * 12 - 1;
    this.life = 1;
    this.decay = 0.035 + Math.random() * 0.045;
    this.color = color;
    this.r = 2.5 + Math.random() * 5;
    this.gravity = 0.25;
  }

  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.vx *= 0.92;
    this.vy = this.vy * 0.92 + this.gravity;
    this.life -= this.decay;
  }

  draw(ctx) {
    if (this.life <= 0) return;
    ctx.globalAlpha = this.life;
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.r * Math.max(0.1, this.life), 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

// ---- Ripple (miss effect) ----
class Ripple {
  constructor(x, y) {
    this.x = x; this.y = y;
    this.r = 8;
    this.life = 1;
  }
  update() {
    this.r += 4;
    this.life -= 0.07;
  }
  draw(ctx) {
    if (this.life <= 0) return;
    ctx.globalAlpha = this.life * 0.35;
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

// ---- Score Popup ----
class ScorePopup {
  constructor(x, y, text, color) {
    this.x = x; this.y = y;
    this.text = text; this.color = color;
    this.life = 1; this.vy = -2.8;
    this.scale = 1.6;
  }
  update() {
    this.y += this.vy;
    this.vy *= 0.90;
    this.life -= 0.022;
    this.scale = Math.max(1, this.scale - 0.06);
  }
  draw(ctx) {
    if (this.life <= 0) return;
    ctx.globalAlpha = Math.min(1, this.life * 1.5);
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.scale(this.scale, this.scale);
    ctx.font = 'bold 22px -apple-system, Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 4;
    ctx.strokeText(this.text, 0, 0);
    ctx.fillStyle = this.color;
    ctx.fillText(this.text, 0, 0);
    ctx.restore();
    ctx.globalAlpha = 1;
  }
}

// ---- Target ----
const CFG = {
  LASER: { size: 14, baseSpeed: 4.8, points: 10, hitR: 38, emoji: null },
  MOUSE: { size: 22, baseSpeed: 2.8, points: 20, hitR: 42, emoji: '🐭' },
  FISH:  { size: 26, baseSpeed: 2.3, points: 30, hitR: 46, emoji: '🐟' },
};

class Target {
  constructor(type, W, H) {
    this.type = type;
    this.W = W; this.H = H;
    this.cfg = CFG[type];
    this.caught = false;
    this.catchP = 0;
    this.tick = Math.random() * 200;
    this._spawn();
  }

  _spawn() {
    const m = 80;
    this.x = m + Math.random() * (this.W - m * 2);
    this.y = m + Math.random() * (this.H - m * 2);
    this._newVel(1);
    this.changeTimer = 0;
    this.changeInterval = this._nextInterval();
  }

  _nextInterval() {
    if (this.type === 'LASER') return 12 + Math.random() * 22;
    if (this.type === 'MOUSE') return 55 + Math.random() * 90;
    return 140 + Math.random() * 110;
  }

  _newVel(spd) {
    if (this.type === 'MOUSE' && Math.random() < 0.28) {
      this.vx = 0; this.vy = 0;
      this.changeInterval = 22 + Math.random() * 32;
      return;
    }
    const angle = Math.random() * Math.PI * 2;
    const mag = this.cfg.baseSpeed * spd * (0.55 + Math.random() * 0.9);
    this.vx = Math.cos(angle) * mag;
    this.vy = Math.sin(angle) * mag;
  }

  update(spd) {
    this.tick++;

    if (this.caught) {
      this.catchP += 0.09;
      return this.catchP < 1;
    }

    this.changeTimer++;
    if (this.changeTimer >= this.changeInterval) {
      this.changeTimer = 0;
      this.changeInterval = this._nextInterval();
      this._newVel(spd);
    }

    if (this.type === 'FISH') {
      this.x += this.vx * spd + Math.sin(this.tick * 0.055) * 1.6;
      this.y += this.vy * spd + Math.cos(this.tick * 0.04) * 0.9;
    } else if (this.type === 'LASER') {
      // Occasional sudden burst
      const burst = (this.changeTimer < 4) ? 1.8 : 1;
      this.x += this.vx * spd * burst;
      this.y += this.vy * spd * burst;
    } else {
      this.x += this.vx * spd;
      this.y += this.vy * spd;
    }

    const m = this.cfg.size;
    if (this.x < m)          { this.x = m;          this.vx =  Math.abs(this.vx); }
    if (this.x > this.W - m) { this.x = this.W - m; this.vx = -Math.abs(this.vx); }
    if (this.y < m)          { this.y = m;          this.vy =  Math.abs(this.vy); }
    if (this.y > this.H - m) { this.y = this.H - m; this.vy = -Math.abs(this.vy); }

    return true;
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);

    if (this.caught) {
      ctx.scale(1 + this.catchP * 2.5, 1 + this.catchP * 2.5);
      ctx.globalAlpha = Math.max(0, 1 - this.catchP);
    }

    if (this.type === 'LASER') {
      this._drawLaser(ctx);
    } else {
      if (this.type === 'FISH' && this.vx > 0) ctx.scale(-1, 1);
      ctx.font = `${this.cfg.size * 2}px serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.cfg.emoji, 0, 2);
    }

    ctx.restore();
    ctx.globalAlpha = 1;
  }

  _drawLaser(ctx) {
    const pulse = 1 + Math.sin(this.tick * 0.09) * 0.28;
    const s = this.cfg.size;

    // Outer corona
    const grd = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 4 * pulse);
    grd.addColorStop(0,   'rgba(255, 230, 180, 1)');
    grd.addColorStop(0.12,'rgba(255,  70,   0, 0.9)');
    grd.addColorStop(0.35,'rgba(255,   0,   0, 0.4)');
    grd.addColorStop(1,   'rgba(255,   0,   0, 0)');
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.arc(0, 0, s * 4 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Core white dot
    ctx.fillStyle = 'white';
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.38, 0, Math.PI * 2);
    ctx.fill();
  }

  isHit(tx, ty) {
    return Math.hypot(tx - this.x, ty - this.y) < this.cfg.hitR;
  }

  catch() {
    this.caught = true;
    this.catchP = 0;
  }
}

// ---- Main Game ----
class MeowGame {
  constructor() {
    this.canvas = document.getElementById('gameCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.W = window.innerWidth;
    this.H = window.innerHeight;

    this.targets = [];
    this.particles = [];
    this.ripples = [];
    this.popups = [];
    this.stars = [];

    this.score = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.catches = 0;
    this.level = 1;
    this.running = false;
    this.raf = null;
    this.lastT = 0;

    this._resize();
    this._buildStars();

    window.addEventListener('resize', () => { this._resize(); this._buildStars(); });
    this.canvas.addEventListener('touchstart', e => this._onInput(e), { passive: false });
    this.canvas.addEventListener('mousedown',  e => this._onInput(e));
  }

  _resize() {
    this.W = window.innerWidth;
    this.H = window.innerHeight;
    this.canvas.width  = this.W;
    this.canvas.height = this.H;
    this.targets.forEach(t => { t.W = this.W; t.H = this.H; });
  }

  _buildStars() {
    this.stars = Array.from({ length: 70 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.4 + Math.random() * 1.6,
      a: 0.15 + Math.random() * 0.45,
    }));
  }

  start() {
    this.score = 0; this.combo = 0; this.catches = 0; this.level = 1;
    this.targets = []; this.particles = []; this.ripples = []; this.popups = [];
    this.running = true;

    const initModes = getActiveModes();
    initModes.forEach(mode => this._spawn(mode));

    document.getElementById('startScreen').style.display = 'none';
    document.getElementById('ui').style.display = 'flex';
    this._refreshScore();
    this._refreshLevel();

    if (this.raf) cancelAnimationFrame(this.raf);
    this.lastT = performance.now();
    this.raf = requestAnimationFrame(t => this._loop(t));
  }

  _spawn(type) {
    this.targets.push(new Target(type, this.W, this.H));
  }

  _onInput(e) {
    if (!this.running) return;
    e.preventDefault();
    const rect = this.canvas.getBoundingClientRect();
    const sx = this.W / rect.width;
    const sy = this.H / rect.height;
    const pts = e.touches
      ? Array.from(e.touches)
      : [{ clientX: e.clientX, clientY: e.clientY }];

    pts.forEach(({ clientX, clientY }) => {
      const x = (clientX - rect.left) * sx;
      const y = (clientY - rect.top)  * sy;
      let hit = false;

      for (const t of this.targets) {
        if (!t.caught && t.isHit(x, y)) {
          t.catch();
          this._onCatch(t, x, y);
          hit = true;
          break;
        }
      }

      if (!hit) {
        this.ripples.push(new Ripple(x, y));
        for (let i = 0; i < 4; i++) {
          const p = new Particle(x, y, 'rgba(255,255,255,0.45)');
          p.vx *= 0.4; p.vy *= 0.4;
          this.particles.push(p);
        }
      }
    });
  }

  _onCatch(target, x, y) {
    this.catches++;
    this.combo++;
    this.comboTimer = 135;

    const mul = Math.min(this.combo, 8);
    const pts = target.cfg.points * mul;
    this.score += pts;

    const colors = { LASER: '#ff5533', MOUSE: '#ffcc44', FISH: '#44bbff' };
    const col = colors[target.type];

    for (let i = 0; i < 20; i++) this.particles.push(new Particle(x, y, col));

    const label = this.combo > 1 ? `+${pts}  x${this.combo}🔥` : `+${pts}`;
    this.popups.push(new ScorePopup(x, y - 20, label, col));

    playSound(target.type);
    if (this.combo >= 3) playSound('COMBO');

    if      (this.combo >= 5) vibrate([40, 20, 40, 20, 60]);
    else if (this.combo >= 3) vibrate([30, 15, 30]);
    else                      vibrate(25);

    this._refreshScore();

    if (this.combo > 1) {
      const el = document.getElementById('combo');
      el.textContent = `${this.combo}x COMBO! 🔥`;
      el.style.opacity = '1';
    }

    if (this.catches % 10 === 0) this._levelUp();
  }

  _levelUp() {
    this.level++;
    this._refreshLevel();

    const W2 = this.W / 2;
    const H2 = this.H / 2;
    this.popups.push(new ScorePopup(W2, H2, `⬆ LEVEL ${this.level}`, '#ffd93d'));

    const extra = getActiveModes();
    if (this.targets.length < 6) {
      this._spawn(extra[Math.floor(Math.random() * extra.length)]);
    }

    playSound('LEVELUP');
    vibrate([50, 25, 50, 25, 100]);

    const el = document.getElementById('levelDisplay');
    el.classList.add('levelup');
    setTimeout(() => el.classList.remove('levelup'), 1200);
  }

  _refreshScore() {
    document.getElementById('score').textContent = this.score.toLocaleString();
  }

  _refreshLevel() {
    document.getElementById('levelDisplay').textContent = `Lv.${this.level}`;
  }

  _loop(t) {
    if (!this.running) return;
    const dt = Math.min((t - this.lastT) / 16.67, 3);
    this.lastT = t;
    this._update(dt);
    this._render();
    this.raf = requestAnimationFrame(ts => this._loop(ts));
  }

  _update(dt) {
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 0;
        document.getElementById('combo').style.opacity = '0';
      }
    }

    const spd = 1 + (this.level - 1) * 0.18;
    const respawn = [];

    const activeModes = getActiveModes();
    this.targets = this.targets.filter(t => {
      const alive = t.update(spd);
      if (!alive) respawn.push(activeModes[Math.floor(Math.random() * activeModes.length)]);
      return alive;
    });
    respawn.forEach(type => this._spawn(type));

    this.particles = this.particles.filter(p => { p.update(); return p.life > 0; });
    this.ripples   = this.ripples.filter(r => { r.update(); return r.life > 0; });
    this.popups    = this.popups.filter(p => { p.update(); return p.life > 0; });
  }

  _render() {
    const { ctx, W, H, stars } = this;

    ctx.fillStyle = '#0a0a1a';
    ctx.fillRect(0, 0, W, H);

    // Star field (high contrast for cat vision)
    stars.forEach(s => {
      ctx.globalAlpha = s.a;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    this.ripples.forEach(r => r.draw(ctx));
    this.particles.forEach(p => p.draw(ctx));
    this.targets.forEach(t => t.draw(ctx));
    this.popups.forEach(p => p.draw(ctx));
  }
}

// ---- Bootstrap ----
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}

function getActiveModes() {
  return Array.from(document.querySelectorAll('.mode-toggle.active'))
    .map(el => el.dataset.mode);
}

const game = new MeowGame();

document.querySelectorAll('.mode-toggle').forEach(btn => {
  btn.addEventListener('pointerdown', () => {
    const isActive = btn.classList.contains('active');
    if (isActive && getActiveModes().length === 1) return;
    btn.classList.toggle('active');
  });
});

document.getElementById('startBtn').addEventListener('pointerdown', () => {
  initAudio();
  const el = document.documentElement;
  const rfs = el.requestFullscreen || el.webkitRequestFullscreen || el.mozRequestFullScreen;
  if (rfs) rfs.call(el).catch(() => {});
  game.start();
});
