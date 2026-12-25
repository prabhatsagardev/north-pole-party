/* Sleigh Turbo Rush — Cinematic Storybook Christmas Flight Arcade
 * Includes:
 * - Fixed drawSleighAndReindeer call signature (no more top-left glitch!)
 * - Seamless mirrored parallax aurora sky + evolving sky mood color grading
 * - Soft twinkling stars + multi-layer parallax bokeh snow + horizon mist
 * - Lush curved-bough snowy evergreens + glowing vintage streetlamps
 * - Storybook alpine cottages with pitched roofs, icicles, fairy lights,
 *   arched doors, wreaths, warm window bloom, ground spill & chimney smoke
 * - 3D depth-split candy-cane boost rings (sleigh flies THROUGH!)
 * - Catchable Shooting Stars (+150) & Frost Shield Bubble power-up!
 * - Heroic shaded Santa sleigh + articulated galloping Rudolph + headlight beam
 * - Silky tapered comet ribbon trail + swirling Blizzard Vortex orbs
 */
window.SleighGame = (() => {
  'use strict';

  let canvas = null, ctx = null, raf = null;
  let running = false, gameOver = false, started = false;
  let lastTs = 0, width = 800, height = 500;
  let bgImg = new Image(), bgReady = false;
  bgImg.onload = () => { bgReady = true; };
  bgImg.src = './assets/sleigh_bg.jpg';

  let state = null;
  let onScoreCb = null, onEndCb = null;
  let pressing = false;

  const GRAVITY = 900;
  const BOOST = -1620;
  const MAX_UP = -410;
  const MAX_DOWN = 480;
  const isPhone = () => width < 600;
  const heroScale = () => (width < 430 ? 0.72 : width < 640 ? 0.88 : 1.18);
  const speedScale = () => (width < 520 ? 0.78 : width < 760 ? 0.9 : 1.0);

  function reset(bestScore = 0) {
    const ss = speedScale();
    state = {
      time: 0,
      scrollX: 0,
      speed: 250 * ss,
      baseSpeed: 250 * ss,
      score: 0,
      best: bestScore,
      combo: 1,
      comboTimer: 0,
      giftsDelivered: 0,
      ringsHit: 0,
      starsCaught: 0,
      shield: false,
      turboTimer: 0,
      invulnTimer: 0,
      shake: 0,
      flash: 0,
      player: {
        x: isPhone() ? Math.max(66, width * 0.22) : Math.max(120, Math.min(280, width * 0.24)),
        y: height * 0.44,
        vy: 0,
        tilt: 0,
        bob: 0,
        r: isPhone() ? 17 : 22
      },
      houses: [],
      pines: [],
      rings: [],
      storms: [],
      stars: [],
      shields: [],
      gifts: [],
      particles: [],
      smoke: [],
      floaters: [],
      trail: [],
      skyStars: Array.from({ length: 42 }, () => ({
        x: Math.random() * width,
        y: Math.random() * (height * 0.56),
        r: 0.8 + Math.random() * 1.9,
        phase: Math.random() * 6.28
      })),
      snow: Array.from({ length: 90 }, (_, i) => ({
        x: Math.random() * width,
        y: Math.random() * height,
        layer: i % 3,
        r: (i % 3 === 2) ? (2.6 + Math.random() * 2.6) : (i % 3 === 1 ? (1.4 + Math.random() * 1.3) : 0.9),
        spd: (i % 3 === 2) ? (72 + Math.random() * 44) : (26 + Math.random() * 38)
      })),
      nextHouseX: width * 0.44,
      nextPineX: 20,
      nextRingX: width * 0.65,
      nextStormX: width * 1.08,
      nextStarX: width * 0.82,
      nextShieldX: width * 1.8,
      ceilingCampTimer: 0
    };
    while (state.nextPineX < width + 260) spawnPine();
    started = false;
    gameOver = false;
    pressing = false;
    if (onScoreCb) onScoreCb(state.score, state.combo, state.turboTimer, state.shield);
  }

  function resize() {
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (state) {
      state.player.x = isPhone() ? Math.max(66, width * 0.22) : Math.max(108, Math.min(275, width * 0.22));
      state.player.r = isPhone() ? 17 : 22;
    }
  }

  function burst(x, y, colors, count = 24, speed = 240, shape = 'diamond') {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * speed;
      state.particles.push({
        x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 45,
        life: 0.45 + Math.random() * 0.58, maxLife: 1.05,
        size: 2.2 + Math.random() * 4.4,
        color: colors[i % colors.length], grav: 230, shape
      });
    }
  }

  function floater(x, y, text, color = '#ffe066', big = false) {
    state.floaters.push({ x, y, text, color, life: 1.05, maxLife: 1.05, big });
  }

  function spawnPine() {
    state.pines.push({
      x: state.nextPineX,
      h: 72 + Math.random() * 72,
      w: 38 + Math.random() * 26,
      hue: 196 + Math.random() * 18,
      lamp: Math.random() < 0.28
    });
    state.nextPineX += 76 + Math.random() * 110;
  }

  function spawnHouse() {
    const w = 116 + Math.random() * 76;
    const h = 86 + Math.random() * Math.min(82, height * 0.15);
    const roofH = 40 + Math.random() * 16;
    const chimX = w * (0.24 + Math.random() * 0.5);
    const palette = [
      { wall: '#3e2d34', wallHi: '#5f434a', roof: '#8b2f3f' },
      { wall: '#28384d', wallHi: '#425878', roof: '#3c506d' },
      { wall: '#3a302c', wallHi: '#59483e', roof: '#712e3b' },
      { wall: '#2b3348', wallHi: '#445275', roof: '#513e6e' }
    ];
    state.houses.push({
      x: state.nextHouseX, w, h, roofH, chimX,
      delivered: false,
      pal: palette[Math.floor(Math.random() * palette.length)],
      winCols: Math.max(2, Math.floor((w - 28) / 38)),
      smokeTimer: Math.random() * 0.3,
      icicles: Array.from({ length: Math.floor(w / 14) }, () => 5 + Math.random() * 11),
      lightsPhase: Math.random() * 6.28
    });
    state.nextHouseX += w + 150 + Math.random() * 170;
  }

  function spawnRing() {
    const minY = Math.max(118, height * 0.19);
    const maxY = height - 205;
    state.rings.push({
      x: state.nextRingX,
      y: minY + Math.random() * Math.max(95, maxY - minY),
      rx: 22, ry: 52, hit: false, phase: Math.random() * 6.28
    });
    state.nextRingX += 380 + Math.random() * 240;
  }

  function spawnStorm(forcedY = null) {
    const minY = Math.max(72, height * 0.11);
    const maxY = height - 220;
    const y = forcedY !== null ? forcedY : (minY + Math.random() * Math.max(85, maxY - minY));
    state.storms.push({
      x: forcedY !== null ? width + 48 : state.nextStormX,
      y,
      r: 28 + Math.random() * 9, spin: Math.random() * 6.28
    });
    if (forcedY === null) {
      const gap = Math.max(255, 440 - state.score * 0.04);
      state.nextStormX += gap + Math.random() * 210;
    }
  }

  function spawnStar() {
    const minY = Math.max(100, height * 0.15);
    const maxY = height - 240;
    state.stars.push({
      x: state.nextStarX,
      y: minY + Math.random() * Math.max(90, maxY - minY),
      phase: Math.random() * 6.28, caught: false
    });
    state.nextStarX += 320 + Math.random() * 220;
  }

  function spawnShield() {
    const minY = Math.max(120, height * 0.2);
    const maxY = height - 220;
    state.shields.push({
      x: state.nextShieldX,
      y: minY + Math.random() * Math.max(80, maxY - minY),
      phase: Math.random() * 6.28
    });
    state.nextShieldX += 980 + Math.random() * 520;
  }

  function absorbHit() {
    if (state.shield) {
      state.shield = false;
      state.invulnTimer = 1.6;
      state.shake = 12;
      state.flash = 0.32;
      burst(state.player.x, state.player.y, ['#74dcff', '#ffffff', '#3ef0a5'], 32, 290);
      floater(state.player.x, state.player.y - 38, 'SHIELD SAVED! 🛡️', '#74dcff', true);
      window.PartyAudio.sfx('ring', 1.5);
      return true;
    }
    return false;
  }

  function update(dt) {
    if (!state) return;
    state.time += dt;
    state.shake = Math.max(0, state.shake - dt * 24);
    state.flash = Math.max(0, state.flash - dt * 2.8);
    if (state.invulnTimer > 0) state.invulnTimer = Math.max(0, state.invulnTimer - dt);

    for (const s of state.snow) {
      const mul = s.layer === 2 ? 0.9 : s.layer === 1 ? 0.5 : 0.22;
      s.x -= (started && !gameOver ? state.speed * mul : 28 * mul) * dt;
      s.y += s.spd * dt;
      if (s.x < -12) { s.x = width + 12; s.y = Math.random() * height; }
      if (s.y > height + 12) { s.y = -12; s.x = Math.random() * width; }
    }

    if (!started || gameOver) {
      state.player.bob = Math.sin(state.time * 3.1) * 9;
      updateParticles(dt);
      return;
    }

    const ss = speedScale();
    state.baseSpeed = Math.min(500 * ss, (250 + state.time * 6.5) * ss);
    if (state.turboTimer > 0) state.turboTimer = Math.max(0, state.turboTimer - dt);
    state.speed = state.baseSpeed * (state.turboTimer > 0 ? 1.38 : 1.0);
    state.scrollX += state.speed * dt;

    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 1;
    }

    const p = state.player;
    p.vy = Math.max(MAX_UP, Math.min(MAX_DOWN, p.vy + (pressing ? BOOST : GRAVITY) * dt));
    p.y += p.vy * dt;
    p.tilt = Math.max(-0.34, Math.min(0.38, p.vy / 800));
    if (p.y < 68) { p.y = 68; p.vy = Math.max(0, p.vy * 0.2); }
    // Anti-ceiling cheese: hugging the top spawns frost storms in the ceiling lane!
    if (p.y < Math.max(115, height * 0.18)) {
      state.ceilingCampTimer += dt;
      if (state.ceilingCampTimer >= 1.35) {
        state.ceilingCampTimer = 0;
        spawnStorm(Math.max(76, p.y + (Math.random() - 0.5) * 18));
        floater(p.x + 70, Math.max(96, p.y + 34), 'TOO HIGH! STORM! ❄', '#9aefff', false);
        window.PartyAudio.sfx('tick');
      }
    } else {
      state.ceilingCampTimer = Math.max(0, state.ceilingCampTimer - dt * 1.5);
    }
    if (p.y > height - 46) {
      if (state.invulnTimer <= 0 && !absorbHit()) { triggerCrash(); return; }
      p.y = height - 80; p.vy = -260;
    }

    // Silky comet ribbon trail
    state.trail.push({ x: p.x - 42, y: p.y + 10, life: 0.44, maxLife: 0.44, turbo: state.turboTimer > 0 });
    for (let i = state.trail.length - 1; i >= 0; i--) {
      state.trail[i].x -= state.speed * dt;
      state.trail[i].life -= dt;
      if (state.trail[i].life <= 0) state.trail.splice(i, 1);
    }
    if (Math.random() < (state.turboTimer > 0 ? 0.92 : 0.48)) {
      state.particles.push({
        x: p.x - 38 + (Math.random() - 0.5) * 14,
        y: p.y + 12 + (Math.random() - 0.5) * 8,
        vx: -state.speed * 0.35 + (Math.random() - 0.5) * 40,
        vy: (Math.random() - 0.5) * 35,
        life: 0.4 + Math.random() * 0.25, maxLife: 0.65,
        size: 2 + Math.random() * 2.5,
        color: state.turboTimer > 0 ? '#7effd4' : '#ffe680',
        grav: 0, shape: 'diamond'
      });
    }

    state.nextPineX -= state.speed * dt * 0.65;
    state.nextHouseX -= state.speed * dt;
    state.nextRingX -= state.speed * dt;
    state.nextStormX -= state.speed * dt;
    state.nextStarX -= state.speed * dt;
    state.nextShieldX -= state.speed * dt;
    if (state.nextPineX < width + 220) spawnPine();
    if (state.nextHouseX < width + 220) spawnHouse();
    if (state.nextRingX < width + 220) spawnRing();
    if (state.nextStormX < width + 220) spawnStorm();
    if (state.nextStarX < width + 220) spawnStar();
    if (state.nextShieldX < width + 220 && !state.shield) spawnShield();

    for (let i = state.pines.length - 1; i >= 0; i--) {
      state.pines[i].x -= state.speed * dt * 0.65;
      if (state.pines[i].x < -120) state.pines.splice(i, 1);
    }

    for (let i = state.houses.length - 1; i >= 0; i--) {
      const h = state.houses[i];
      h.x -= state.speed * dt;
      h.smokeTimer -= dt;
      if (h.smokeTimer <= 0) {
        h.smokeTimer = 0.22;
        state.smoke.push({
          x: h.x + h.chimX + (Math.random() - 0.5) * 6,
          y: height - h.h - h.roofH - 12,
          r: 6 + Math.random() * 5,
          vx: -state.speed * 0.22 - 18, vy: -28 - Math.random() * 18,
          life: 1.35, maxLife: 1.35
        });
      }
      const chimWorldX = h.x + h.chimX;
      // Risk-reward: swoop lower over the village to actually drop gifts into chimneys!
      const lowEnoughToDrop = p.y > height * 0.24;
      if (!h.delivered && lowEnoughToDrop && chimWorldX < p.x + 115 && chimWorldX > p.x - 24) {
        h.delivered = true;
        state.gifts.push({
          x: p.x - 16, y: p.y + 8, targetHouse: h, t: 0,
          startX: p.x - 16, startY: p.y + 8,
          color: ['#ff5468', '#ffd452', '#3ef0a5', '#60d8ff'][Math.floor(Math.random() * 4)]
        });
      }
      if (state.invulnTimer <= 0 && p.x + 16 > h.x + 10 && p.x - 16 < h.x + h.w - 10 && p.y + 20 > height - h.h + 8) {
        if (!absorbHit()) { triggerCrash(); return; }
        p.vy = -290;
      }
      if (h.x + h.w < -160) state.houses.splice(i, 1);
    }

    // Arcing gifts + chimney firework burst
    for (let i = state.gifts.length - 1; i >= 0; i--) {
      const g = state.gifts[i];
      g.t += dt * 3.0;
      const tx = g.targetHouse.x + g.targetHouse.chimX;
      const ty = height - g.targetHouse.h - g.targetHouse.roofH - 10;
      const u = Math.min(1, g.t);
      g.x = g.startX + (tx - g.startX) * u;
      g.y = g.startY + (ty - g.startY) * u - Math.sin(u * Math.PI) * 58;
      if (u >= 1) {
        state.giftsDelivered++;
        state.combo = Math.min(10, state.combo + 1);
        state.comboTimer = 3.8;
        const pts = 25 * state.combo;
        state.score += pts;
        burst(tx, ty, ['#ffd452', '#ff647c', '#4cf5b2', '#70dcff'], 22, 195);
        floater(tx, ty - 26, `+${pts} 🎁`, '#ffe88a', state.combo >= 4);
        window.PartyAudio.sfx('chimney', state.combo);
        state.gifts.splice(i, 1);
      }
    }

    // Shooting Stars collectible (+150 bonus!)
    for (let i = state.stars.length - 1; i >= 0; i--) {
      const st = state.stars[i];
      st.x -= state.speed * dt * 1.12;
      if (!st.caught && Math.hypot(p.x + 12 - st.x, p.y - st.y) < 42) {
        st.caught = true;
        state.starsCaught++;
        state.score += 150;
        burst(st.x, st.y, ['#fff3a6', '#ffd452', '#ffffff'], 18, 200);
        floater(st.x, st.y - 24, 'STAR +150 ⭐', '#fff08a', true);
        window.PartyAudio.sfx('correct', 1.4);
      }
      if (st.caught || st.x < -80) state.stars.splice(i, 1);
    }

    // Frost Shield Bubble power-up
    for (let i = state.shields.length - 1; i >= 0; i--) {
      const sh = state.shields[i];
      sh.x -= state.speed * dt;
      if (Math.hypot(p.x + 12 - sh.x, p.y - sh.y) < 44) {
        state.shield = true;
        burst(sh.x, sh.y, ['#74dcff', '#c8f6ff', '#ffffff'], 22, 210);
        floater(sh.x, sh.y - 28, 'FROST SHIELD! 🛡️', '#8ae5ff', true);
        window.PartyAudio.sfx('match');
        state.shields.splice(i, 1);
        continue;
      }
      if (sh.x < -80) state.shields.splice(i, 1);
    }

    // Candy-cane boost rings
    for (let i = state.rings.length - 1; i >= 0; i--) {
      const r = state.rings[i];
      r.x -= state.speed * dt;
      if (!r.hit && Math.hypot(p.x - r.x, p.y - r.y) < r.ry + 18) {
        r.hit = true;
        state.ringsHit++;
        state.combo = Math.min(10, state.combo + 1);
        state.comboTimer = 4.2;
        state.turboTimer = 2.8;
        const pts = 50 * state.combo;
        state.score += pts;
        state.flash = 0.2;
        state.shake = 5;
        burst(r.x, r.y, ['#4df7b4', '#ffe478', '#ffffff'], 28, 250);
        floater(r.x, r.y - 38, `TURBO x${state.combo}! +${pts}`, '#6bffca', true);
        window.PartyAudio.sfx('ring', state.combo);
      }
      if (r.x < -120) state.rings.splice(i, 1);
    }

    // Blizzard vortex orbs
    for (let i = state.storms.length - 1; i >= 0; i--) {
      const s = state.storms[i];
      s.x -= state.speed * dt;
      s.spin += dt * 3.6;
      if (Math.hypot(p.x - s.x, p.y - s.y) < s.r + p.r - 8) {
        if (state.turboTimer > 0) {
          state.score += 100; state.shake = 9;
          burst(s.x, s.y, ['#9aefff', '#ffffff', '#ffe066'], 28, 270);
          floater(s.x, s.y - 22, 'SHATTER +100! ❄', '#9aefff', true);
          window.PartyAudio.sfx('ring', 1.6);
          state.storms.splice(i, 1);
          continue;
        } else if (state.invulnTimer <= 0 && !absorbHit()) {
          triggerCrash(); return;
        } else {
          state.storms.splice(i, 1);
          continue;
        }
      }
      if (s.x < -100) state.storms.splice(i, 1);
    }

    state.score += Math.round(dt * 6 * (state.turboTimer > 0 ? 1.4 : 1));
    if (onScoreCb) onScoreCb(state.score, state.combo, state.turboTimer, state.shield);
    updateParticles(dt);
  }

  function updateParticles(dt) {
    for (let i = state.smoke.length - 1; i >= 0; i--) {
      const m = state.smoke[i];
      m.x += m.vx * dt; m.y += m.vy * dt; m.r += dt * 11; m.life -= dt;
      if (m.life <= 0) state.smoke.splice(i, 1);
    }
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += (pt.grav || 0) * dt; pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.floaters.length - 1; i >= 0; i--) {
      state.floaters[i].y -= 42 * dt; state.floaters[i].life -= dt;
      if (state.floaters[i].life <= 0) state.floaters.splice(i, 1);
    }
  }

  function triggerCrash() {
    gameOver = true; state.shake = 18; state.flash = 0.52;
    burst(state.player.x, state.player.y, ['#ff5c72', '#ffe066', '#ffffff'], 40, 320);
    window.PartyAudio.sfx('crash');
    if (state.score > state.best) state.best = state.score;
    if (onEndCb) onEndCb({ score: state.score, best: state.best, gifts: state.giftsDelivered, rings: state.ringsHit });
  }

  // Seamless mirrored parallax + dynamic evolving sky tint!
  function drawSeamlessBg() {
    if (!bgReady) {
      const g = ctx.createLinearGradient(0, 0, 0, height);
      g.addColorStop(0, '#0a1632'); g.addColorStop(0.55, '#19355c'); g.addColorStop(1, '#261f47');
      ctx.fillStyle = g; ctx.fillRect(0, 0, width, height);
      return;
    }
    const scale = Math.max(width / bgImg.width, height / bgImg.height);
    const dw = bgImg.width * scale, dh = bgImg.height * scale;
    const dy = (height - dh) * 0.48;
    const period = dw * 2;
    const base = -((state.scrollX * 0.11) % period);

    for (let k = -1; k <= 2; k++) {
      const tx = base + k * period;
      if (tx < width + dw && tx + dw > -dw) {
        ctx.drawImage(bgImg, tx, dy, dw + 1, dh);
        ctx.save();
        ctx.translate(tx + dw * 2, dy);
        ctx.scale(-1, 1);
        ctx.drawImage(bgImg, 0, 0, dw + 1, dh);
        ctx.restore();
      }
    }

    // Evolving atmospheric mood tint as score climbs!
    const mood = Math.min(1, (state.score % 3600) / 3600);
    if (mood > 0.35) {
      ctx.fillStyle = mood < 0.7
        ? `rgba(110, 42, 145, ${(mood - 0.35) * 0.38})`
        : `rgba(215, 110, 68, ${(mood - 0.7) * 0.4})`;
      ctx.fillRect(0, 0, width, height);
    }

    // Vivid real-time animated Aurora Borealis curtains ('screen' blend!)
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const bands = [
      { y: 0.16, amp: 24, freq: 0.0044, spd: 0.55, h: 112, c1: 'rgba(56, 255, 190, 0.42)', c2: 'rgba(130, 82, 255, 0.22)' },
      { y: 0.25, amp: 30, freq: 0.0033, spd: -0.44, h: 122, c1: 'rgba(62, 218, 255, 0.36)', c2: 'rgba(255, 92, 168, 0.20)' }
    ];
    for (const b of bands) {
      const baseY = height * b.y;
      const ag = ctx.createLinearGradient(0, baseY - b.h * 0.7, 0, baseY + b.h * 0.6);
      ag.addColorStop(0, 'rgba(0,0,0,0)'); ag.addColorStop(0.35, b.c2); ag.addColorStop(0.7, b.c1); ag.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ag;
      ctx.beginPath();
      const step = 32;
      ctx.moveTo(0, baseY - b.h * 0.5);
      for (let x = 0; x <= width + step; x += step) {
        const wy = baseY + Math.sin(x * b.freq + state.time * b.spd) * b.amp;
        ctx.lineTo(x, wy - b.h * 0.52);
      }
      for (let x = width + step; x >= 0; x -= step) {
        const wy = baseY + Math.sin(x * b.freq + state.time * b.spd) * b.amp;
        ctx.lineTo(x, wy + b.h * 0.44);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Twinkling high-sky stars
    for (const s of state.skyStars) {
      const a = 0.28 + Math.abs(Math.sin(state.time * 2.2 + s.phase)) * 0.65;
      ctx.fillStyle = `rgba(255, 250, 224, ${a})`;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }

    // Soft atmospheric bottom mist blending village into mountains
    const mist = ctx.createLinearGradient(0, height * 0.56, 0, height);
    mist.addColorStop(0, 'rgba(16, 36, 68, 0)');
    mist.addColorStop(0.7, 'rgba(18, 40, 74, 0.36)');
    mist.addColorStop(1, 'rgba(12, 28, 54, 0.62)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, height * 0.56, width, height * 0.44);
  }

  // Soft curved-bough evergreens (not sharp flat triangles!)
  function drawPine(p) {
    const baseY = height - 38;
    ctx.save();
    ctx.translate(p.x, baseY);
    if (p.lamp) {
      ctx.fillStyle = '#182230';
      ctx.fillRect(p.w * 0.58, -56, 4.5, 56);
      ctx.fillRect(p.w * 0.58 - 4, -56, 12, 3);
      const lg = ctx.createRadialGradient(p.w * 0.58 + 2, -59, 2, p.w * 0.58 + 2, -59, 54);
      lg.addColorStop(0, 'rgba(255, 228, 140, 0.9)');
      lg.addColorStop(0.35, 'rgba(255, 185, 90, 0.28)');
      lg.addColorStop(1, 'rgba(255, 185, 90, 0)');
      ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(p.w * 0.58 + 2, -59, 54, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff5c2'; ctx.beginPath(); ctx.arc(p.w * 0.58 + 2, -59, 4.8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#2d211b';
    ctx.fillRect(-4, -14, 8, 16);
    for (let t = 0; t < 4; t++) {
      const ty = -p.h * (0.18 + t * 0.21);
      const tw = p.w * (1 - t * 0.19);
      const th = p.h * 0.36;
      const g = ctx.createLinearGradient(0, ty - th, 0, ty + 8);
      g.addColorStop(0, `hsl(${p.hue}, 38%, ${24 + t * 3}%)`);
      g.addColorStop(1, `hsl(${p.hue}, 36%, ${12 + t * 2}%)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, ty - th);
      ctx.quadraticCurveTo(tw * 0.28, ty - th * 0.22, tw * 0.62, ty + 4);
      ctx.quadraticCurveTo(0, ty + 14, -tw * 0.62, ty + 4);
      ctx.quadraticCurveTo(-tw * 0.28, ty - th * 0.22, 0, ty - th);
      ctx.fill();
      // Soft moonlight snow pillow on branch tips
      ctx.fillStyle = 'rgba(222, 240, 255, 0.72)';
      ctx.beginPath();
      ctx.moveTo(0, ty - th);
      ctx.quadraticCurveTo(tw * 0.22, ty - th * 0.45, tw * 0.34, ty - th * 0.34);
      ctx.quadraticCurveTo(0, ty - th * 0.48, -tw * 0.34, ty - th * 0.34);
      ctx.quadraticCurveTo(-tw * 0.22, ty - th * 0.45, 0, ty - th);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawCottage(h) {
    const topY = height - h.h;
    const cx = h.x + h.w / 2;

    const spill = ctx.createRadialGradient(cx, height - 30, 12, cx, height - 30, h.w * 0.8);
    spill.addColorStop(0, 'rgba(255, 198, 108, 0.28)');
    spill.addColorStop(1, 'rgba(255, 198, 108, 0)');
    ctx.fillStyle = spill; ctx.beginPath(); ctx.ellipse(cx, height - 28, h.w * 0.8, 24, 0, 0, Math.PI * 2); ctx.fill();

    // Stone chimney
    const chX = h.x + h.chimX - 12;
    ctx.fillStyle = h.delivered ? '#2e7d69' : '#6c3944';
    ctx.fillRect(chX, topY - h.roofH - 14, 24, h.roofH + 18);
    ctx.fillStyle = '#e8f4ff'; ctx.fillRect(chX - 3, topY - h.roofH - 17, 30, 6);
    if (!h.delivered) {
      const cg = ctx.createRadialGradient(h.x + h.chimX, topY - h.roofH - 18, 2, h.x + h.chimX, topY - h.roofH - 18, 40);
      cg.addColorStop(0, 'rgba(255, 224, 118, 0.78)'); cg.addColorStop(1, 'rgba(255, 224, 118, 0)');
      ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(h.x + h.chimX, topY - h.roofH - 18, 40, 0, Math.PI * 2); ctx.fill();
    }

    const wg = ctx.createLinearGradient(h.x, topY, h.x + h.w, topY);
    wg.addColorStop(0, h.pal.wallHi); wg.addColorStop(1, h.pal.wall);
    ctx.fillStyle = wg; ctx.fillRect(h.x, topY, h.w, h.h);

    ctx.fillStyle = 'rgba(20, 14, 16, 0.42)';
    ctx.fillRect(h.x, topY, 6, h.h); ctx.fillRect(h.x + h.w - 6, topY, 6, h.h); ctx.fillRect(h.x, topY + 2, h.w, 6);

    // Arched door + holiday wreath
    ctx.fillStyle = '#5c3424';
    ctx.beginPath();
    ctx.moveTo(cx - 11, height - 36); ctx.lineTo(cx - 11, height - 58);
    ctx.arc(cx, height - 58, 11, Math.PI, 0); ctx.lineTo(cx + 11, height - 36); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffda7a'; ctx.beginPath(); ctx.arc(cx, height - 56, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#38e59d'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, height - 47, 4.5, 0, Math.PI * 2); ctx.stroke();

    // Glowing mullioned windows
    const gap = h.w / (h.winCols + 1);
    for (let k = 1; k <= h.winCols; k++) {
      const wx = h.x + gap * k - 11, wy = topY + 18;
      const bg = ctx.createRadialGradient(wx + 11, wy + 12, 2, wx + 11, wy + 12, 28);
      bg.addColorStop(0, 'rgba(255, 208, 102, 0.46)'); bg.addColorStop(1, 'rgba(255, 208, 102, 0)');
      ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(wx + 11, wy + 12, 28, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#251a1c'; ctx.fillRect(wx - 2, wy - 2, 26, 28);
      const pg = ctx.createLinearGradient(wx, wy, wx, wy + 24);
      pg.addColorStop(0, '#fff6c6'); pg.addColorStop(1, '#ffa83e');
      ctx.fillStyle = pg; ctx.fillRect(wx, wy, 22, 24);
      ctx.fillStyle = '#2e2022'; ctx.fillRect(wx + 10, wy, 2, 24); ctx.fillRect(wx, wy + 11, 22, 2);
      ctx.fillStyle = '#e8f5ff'; ctx.fillRect(wx - 4, wy + 23, 30, 4);
    }

    // Steep pitched roof + thick snow pillow + twinkling lights + icicles
    ctx.fillStyle = h.pal.roof;
    ctx.beginPath(); ctx.moveTo(h.x - 14, topY + 5); ctx.lineTo(cx, topY - h.roofH); ctx.lineTo(h.x + h.w + 14, topY + 5); ctx.closePath(); ctx.fill();

    const rg = ctx.createLinearGradient(cx, topY - h.roofH, cx, topY + 8);
    rg.addColorStop(0, '#ffffff'); rg.addColorStop(0.65, '#d8ecff'); rg.addColorStop(1, '#98bde0');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(h.x - 16, topY + 4);
    ctx.quadraticCurveTo(h.x + h.w * 0.2, topY - h.roofH * 0.55, cx, topY - h.roofH - 4);
    ctx.quadraticCurveTo(h.x + h.w * 0.8, topY - h.roofH * 0.55, h.x + h.w + 16, topY + 4);
    ctx.quadraticCurveTo(h.x + h.w + 8, topY + 12, h.x + h.w + 2, topY + 6);
    ctx.lineTo(cx, topY - h.roofH + 10);
    ctx.lineTo(h.x - 2, topY + 6);
    ctx.quadraticCurveTo(h.x - 8, topY + 12, h.x - 16, topY + 4);
    ctx.closePath(); ctx.fill();

    const bulbs = ['#ff647c', '#ffe270', '#5ef5b3', '#74dcff'];
    for (let i = 0; i <= 6; i++) {
      const bx = h.x - 6 + ((h.w + 12) * i) / 6;
      const by = topY + 8 + Math.sin(i * 1.1) * 2;
      ctx.fillStyle = bulbs[i % 4];
      ctx.globalAlpha = 0.62 + Math.sin(state.time * 4 + h.lightsPhase + i) * 0.38;
      ctx.beginPath(); ctx.arc(bx, by, 2.8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = 'rgba(205, 238, 255, 0.72)';
    for (let i = 0; i < h.icicles.length; i++) {
      const ix = h.x + i * 14 + 4;
      ctx.beginPath(); ctx.moveTo(ix, topY + 6); ctx.lineTo(ix + 4, topY + 6); ctx.lineTo(ix + 2, topY + 6 + h.icicles[i]); ctx.closePath(); ctx.fill();
    }
  }

  function drawRingHalf(r, half) {
    if (r.hit) return;
    const pulse = 1 + Math.sin(state.time * 5.5 + r.phase) * 0.045;
    ctx.save(); ctx.translate(r.x, r.y); ctx.scale(pulse, pulse);
    if (half === 'back') {
      const rg = ctx.createRadialGradient(0, 0, r.ry * 0.45, 0, 0, r.ry + 28);
      rg.addColorStop(0, 'rgba(62,240,165,0)'); rg.addColorStop(0.68, 'rgba(62,240,165,0.38)'); rg.addColorStop(1, 'rgba(62,240,165,0)');
      ctx.fillStyle = rg; ctx.beginPath(); ctx.ellipse(0, 0, r.rx + 28, r.ry + 28, 0, 0, Math.PI * 2); ctx.fill();
    }
    const startA = half === 'back' ? Math.PI * 0.5 : -Math.PI * 0.5;
    const endA = half === 'back' ? Math.PI * 1.5 : Math.PI * 0.5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(130, 18, 42, 0.72)'; ctx.lineWidth = 13;
    ctx.beginPath(); ctx.ellipse(0, 0, r.rx, r.ry, 0, startA, endA); ctx.stroke();
    ctx.strokeStyle = '#ff4060'; ctx.lineWidth = 9.5;
    ctx.beginPath(); ctx.ellipse(0, 0, r.rx, r.ry, 0, startA, endA); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 9.5;
    ctx.setLineDash([11, 13]); ctx.lineDashOffset = -state.time * 42;
    ctx.beginPath(); ctx.ellipse(0, 0, r.rx, r.ry, 0, startA, endA); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(255,255,255,0.52)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(-1.5, -1, r.rx, r.ry - 1, 0, startA, endA); ctx.stroke();
    ctx.restore();
  }

  function drawStar(st) {
    ctx.save(); ctx.translate(st.x, st.y + Math.sin(state.time * 5 + st.phase) * 5);
    const tail = ctx.createLinearGradient(0, 0, 68, -6);
    tail.addColorStop(0, 'rgba(255, 232, 128, 0.75)'); tail.addColorStop(1, 'rgba(255, 232, 128, 0)');
    ctx.fillStyle = tail;
    ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(68, -2); ctx.lineTo(0, 6); ctx.closePath(); ctx.fill();
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
    g.addColorStop(0, '#fff9c4'); g.addColorStop(0.55, 'rgba(255, 212, 82, 0.7)'); g.addColorStop(1, 'rgba(255,212,82,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(state.time * 2);
    ctx.fillStyle = '#ffe866';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 === 0 ? 13 : 5.5, a = (i * Math.PI) / 5 - Math.PI / 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad); else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawShieldPickup(sh) {
    ctx.save(); ctx.translate(sh.x, sh.y + Math.sin(state.time * 4 + sh.phase) * 6);
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 28);
    g.addColorStop(0, 'rgba(210, 248, 255, 0.92)'); g.addColorStop(0.6, 'rgba(76, 201, 255, 0.45)'); g.addColorStop(1, 'rgba(76,201,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 28, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#c8f5ff'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.stroke();
    ctx.font = '18px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('🛡️', 0, 6);
    ctx.restore();
  }

  function drawBlizzardOrb(s) {
    ctx.save(); ctx.translate(s.x, s.y);
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, s.r + 22);
    g.addColorStop(0, 'rgba(235, 252, 255, 0.96)'); g.addColorStop(0.32, 'rgba(105, 215, 255, 0.85)');
    g.addColorStop(0.66, 'rgba(55, 115, 255, 0.42)'); g.addColorStop(1, 'rgba(40, 80, 220, 0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, s.r + 22, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(s.spin);
    ctx.strokeStyle = '#eafaff'; ctx.lineWidth = 2.8; ctx.lineCap = 'round';
    for (let k = 0; k < 6; k++) {
      ctx.save(); ctx.rotate((k * Math.PI) / 3);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -s.r); ctx.stroke();
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, -s.r * 0.55); ctx.lineTo(-7, -s.r * 0.78); ctx.moveTo(0, -s.r * 0.55); ctx.lineTo(7, -s.r * 0.78); ctx.stroke();
      ctx.restore();
    }
    ctx.strokeStyle = 'rgba(180,240,255,0.65)'; ctx.lineWidth = 2; ctx.setLineDash([8, 10]);
    ctx.beginPath(); ctx.arc(0, 0, s.r + 6, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
  }

  function drawCometRibbon() {
    if (state.trail.length < 2) return;
    const isTurbo = state.turboTimer > 0;
    for (let i = 1; i < state.trail.length; i++) {
      const a = state.trail[i - 1], b = state.trail[i];
      const frac = Math.max(0, b.life / b.maxLife);
      ctx.strokeStyle = isTurbo ? `rgba(62, 240, 165, ${frac * 0.45})` : `rgba(255, 210, 90, ${frac * 0.36})`;
      ctx.lineWidth = frac * (isTurbo ? 22 : 14); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.strokeStyle = isTurbo ? `rgba(215, 255, 240, ${frac * 0.85})` : `rgba(255, 248, 205, ${frac * 0.78})`;
      ctx.lineWidth = frac * (isTurbo ? 7 : 4.5);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }

  function drawSleighAndReindeer(x, y, tilt, time, turbo) {
    ctx.save();
    ctx.translate(x, y);
    const hs = heroScale();
    ctx.scale(hs, hs);
    ctx.rotate(tilt);

    if (state.invulnTimer > 0 && Math.floor(time * 14) % 2 === 0) ctx.globalAlpha = 0.55;

    // Warm volumetric lantern beam ahead of sleigh
    const beam = ctx.createLinearGradient(34, 0, 235, 0);
    beam.addColorStop(0, turbo > 0 ? 'rgba(90, 255, 210, 0.34)' : 'rgba(255, 232, 148, 0.32)');
    beam.addColorStop(1, 'rgba(255, 232, 148, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath(); ctx.moveTo(26, -8); ctx.lineTo(232, -56); ctx.lineTo(232, 54); ctx.closePath(); ctx.fill();

    // Ambient rim glow
    const ag = ctx.createRadialGradient(18, 0, 8, 18, 0, 78);
    ag.addColorStop(0, turbo > 0 ? 'rgba(62, 240, 165, 0.4)' : 'rgba(255, 214, 102, 0.24)');
    ag.addColorStop(1, 'rgba(255, 214, 102, 0)');
    ctx.fillStyle = ag; ctx.beginPath(); ctx.arc(18, 0, 78, 0, Math.PI * 2); ctx.fill();

    // ---- ARTICULATED GALLOPING REINDEER (sculpted silhouette, NOT ovals!) ----
    const gPhase = time * 11.5;
    const stride = Math.sin(gPhase);
    const lift = Math.cos(gPhase) * 3.5;

    ctx.save();
    ctx.translate(72, 2 + lift);

    // Helper for bent anatomical leg + cloven hoof
    const drawLeg = (hipX, hipY, kneeX, kneeY, hoofX, hoofY, color) => {
      ctx.strokeStyle = color; ctx.lineWidth = 4.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(hipX, hipY); ctx.lineTo(kneeX, kneeY); ctx.lineTo(hoofX, hoofY); ctx.stroke();
      ctx.fillStyle = '#2b1b12';
      ctx.beginPath(); ctx.ellipse(hoofX + 1.5, hoofY + 1, 3.2, 2.2, 0.25, 0, Math.PI * 2); ctx.fill();
    };

    // Far legs (darker for real 3D depth)
    drawLeg(-14, 6, -24 - stride * 7, 15, -34 - stride * 12, 19, '#5e381f');
    drawLeg(12, 5, 22 + stride * 7, 13, 29 + stride * 13, 18, '#5e381f');

    // Fluffy white tail puff
    ctx.fillStyle = '#fff3e0';
    ctx.beginPath(); ctx.moveTo(-22, -2); ctx.quadraticCurveTo(-30, -9, -24, -12); ctx.quadraticCurveTo(-19, -8, -19, -1); ctx.fill();

    // Flowing crimson & gold winter scarf trailing behind neck
    const w1 = Math.sin(time * 14) * 5, w2 = Math.cos(time * 14) * 6;
    ctx.strokeStyle = '#e62e49'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(10, -4); ctx.bezierCurveTo(-2, -10 + w1, -16, -2 + w2, -28, -8 - w1 * 0.6); ctx.stroke();
    ctx.strokeStyle = '#ffd966'; ctx.lineWidth = 1.4; ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(10, -4); ctx.bezierCurveTo(-2, -10 + w1, -16, -2 + w2, -28, -8 - w1 * 0.6); ctx.stroke();
    ctx.setLineDash([]);

    // Sculpted muscular torso + chest + neck
    const deerGrad = ctx.createLinearGradient(0, -24, 0, 14);
    deerGrad.addColorStop(0, '#c8844c'); deerGrad.addColorStop(0.55, '#9d5f30'); deerGrad.addColorStop(1, '#683b1c');
    ctx.fillStyle = deerGrad;
    ctx.beginPath();
    ctx.moveTo(-22, -2);
    ctx.bezierCurveTo(-20, -13, -4, -11, 8, -9);
    ctx.bezierCurveTo(14, -18, 17, -25, 22, -24);
    ctx.lineTo(26, -11);
    ctx.bezierCurveTo(22, 4, 14, 11, 2, 10);
    ctx.bezierCurveTo(-10, 10, -20, 9, -22, -2);
    ctx.closePath(); ctx.fill();

    // Soft cream chest & belly fur highlight
    ctx.fillStyle = 'rgba(255, 236, 208, 0.72)';
    ctx.beginPath(); ctx.ellipse(15, -1, 7, 10, 0.35, 0, Math.PI * 2); ctx.fill();

    // Near legs (lit warm chestnut)
    drawLeg(-12, 7, -20 + stride * 7, 16, -28 + stride * 12, 22, '#9d5f30');
    drawLeg(14, 6, 24 - stride * 7, 13, 33 - stride * 11, 14, '#9d5f30');

    // Ornate leather harness + jingle bells
    ctx.strokeStyle = '#6d1626'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(10, -9); ctx.quadraticCurveTo(12, 2, 14, 9); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-12, -8); ctx.quadraticCurveTo(-8, 1, -4, 9); ctx.stroke();
    ctx.fillStyle = '#ffe066';
    for (const bx of [12, 6, -2]) { ctx.beginPath(); ctx.arc(bx, 1, 2.3, 0, Math.PI * 2); ctx.fill(); }

    // Detailed head, snout, ear & eye
    ctx.save(); ctx.translate(22, -21);
    // Ear
    ctx.fillStyle = '#8b5126';
    ctx.beginPath(); ctx.ellipse(-4, -5, 5.5, 2.8, -0.7, 0, Math.PI * 2); ctx.fill();
    // Branching realistic antlers (cream ivory)
    ctx.strokeStyle = '#f2dfc0'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-1, -5); ctx.quadraticCurveTo(-6, -15, -12, -22);
    ctx.moveTo(-5, -13); ctx.lineTo(-1, -20);
    ctx.moveTo(-8, -17); ctx.lineTo(-15, -19);
    ctx.moveTo(2, -6); ctx.quadraticCurveTo(0, -17, -2, -25);
    ctx.moveTo(0, -15); ctx.lineTo(6, -21);
    ctx.stroke();
    // Head + tapered muzzle
    const hGrad = ctx.createRadialGradient(3, -2, 2, 4, 0, 12);
    hGrad.addColorStop(0, '#d89a64'); hGrad.addColorStop(1, '#8c5228');
    ctx.fillStyle = hGrad;
    ctx.beginPath();
    ctx.moveTo(-5, -5); ctx.quadraticCurveTo(5, -9, 13, -2);
    ctx.quadraticCurveTo(18, 1, 14, 5); ctx.quadraticCurveTo(6, 7, -4, 5); ctx.closePath(); ctx.fill();
    // Expressive eye + highlight
    ctx.fillStyle = '#1b1412'; ctx.beginPath(); ctx.arc(4, -2.5, 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(4.6, -3.1, 0.7, 0, Math.PI * 2); ctx.fill();
    // Iconic glowing Rudolph nose
    const ng = ctx.createRadialGradient(15.5, 0.5, 0.8, 15.5, 0.5, 13);
    ng.addColorStop(0, 'rgba(255, 48, 86, 0.95)'); ng.addColorStop(0.45, 'rgba(255, 48, 86, 0.35)'); ng.addColorStop(1, 'rgba(255, 48, 86, 0)');
    ctx.fillStyle = ng; ctx.beginPath(); ctx.arc(15.5, 0.5, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff365b'; ctx.beginPath(); ctx.arc(15, 0.5, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,220,225,0.85)'; ctx.beginPath(); ctx.arc(14, -0.8, 1.1, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.restore(); // end reindeer

    // Golden reins curving between sleigh & reindeer harness
    ctx.strokeStyle = '#ffd966'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(16, -8); ctx.quadraticCurveTo(44, 6 + lift * 0.4, 82, -2 + lift); ctx.stroke();

    // ---- ORNATE VICTORIAN SLEIGH ----
    const goldG = ctx.createLinearGradient(-42, 8, 34, 24);
    goldG.addColorStop(0, '#a87014'); goldG.addColorStop(0.35, '#ffe88a'); goldG.addColorStop(0.65, '#f0b83a'); goldG.addColorStop(1, '#fff2b0');

    // Coiled golden sleigh runners + scroll struts
    ctx.strokeStyle = goldG; ctx.lineWidth = 4.2; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-40, 20); ctx.bezierCurveTo(-48, 16, -46, 8, -39, 10);
    ctx.moveTo(-40, 20); ctx.quadraticCurveTo(-4, 24, 28, 18);
    ctx.bezierCurveTo(38, 16, 40, 4, 31, 4);
    ctx.bezierCurveTo(26, 4, 25, 10, 30, 11);
    ctx.stroke();
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(-24, 14); ctx.lineTo(-22, 20); ctx.moveTo(4, 14); ctx.lineTo(4, 20); ctx.moveTo(22, 11); ctx.lineTo(25, 17); ctx.stroke();

    // Overflowing sack + wrapped gift boxes peeking at back
    const sackG = ctx.createRadialGradient(-28, -14, 2, -24, -10, 16);
    sackG.addColorStop(0, '#a66b3a'); sackG.addColorStop(1, '#5d3316');
    ctx.fillStyle = sackG; ctx.beginPath(); ctx.ellipse(-25, -8, 14, 12, -0.22, 0, Math.PI * 2); ctx.fill();
    // Presents stacked out of sack
    const drawMiniGift = (gx, gy, sz, col, rib, rot) => {
      ctx.save(); ctx.translate(gx, gy); ctx.rotate(rot);
      ctx.fillStyle = col; ctx.fillRect(-sz / 2, -sz / 2, sz, sz);
      ctx.fillStyle = rib; ctx.fillRect(-1.5, -sz / 2, 3, sz); ctx.fillRect(-sz / 2, -1.5, sz, 3);
      ctx.restore();
    };
    drawMiniGift(-32, -19, 10, '#ff4d6d', '#ffe066', -0.25);
    drawMiniGift(-21, -21, 9, '#38d9ff', '#ffffff', 0.2);

    // Sculpted glossy red velvet sleigh shell
    const redG = ctx.createLinearGradient(-34, -12, 26, 18);
    redG.addColorStop(0, '#ff546b'); redG.addColorStop(0.45, '#d11732'); redG.addColorStop(1, '#750b1b');
    ctx.fillStyle = redG;
    ctx.beginPath();
    ctx.moveTo(-36, -6);
    ctx.bezierCurveTo(-40, 6, -32, 16, -20, 16);
    ctx.lineTo(20, 16);
    ctx.bezierCurveTo(32, 15, 34, 4, 28, -8);
    ctx.bezierCurveTo(22, -10, 14, -4, 6, -3);
    ctx.bezierCurveTo(-6, -2, -12, -4, -18, -15);
    ctx.bezierCurveTo(-24, -18, -32, -14, -36, -6);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = goldG; ctx.lineWidth = 2.6; ctx.stroke();

    // Decorative gold filigree swirl & specular reflection on hull
    ctx.strokeStyle = 'rgba(255, 224, 130, 0.72)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-22, 8); ctx.bezierCurveTo(-8, 12, 8, 2, 21, 6); ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-24, 2); ctx.quadraticCurveTo(0, -1, 18, 0); ctx.stroke();

    // Glowing brass front lantern hanging off the prow
    const lg = ctx.createRadialGradient(32, -6, 1, 32, -6, 16);
    lg.addColorStop(0, 'rgba(255, 240, 165, 0.95)'); lg.addColorStop(1, 'rgba(255, 210, 90, 0)');
    ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(32, -6, 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff5c2'; ctx.beginPath(); ctx.arc(32, -6, 3.2, 0, Math.PI * 2); ctx.fill();

    // ---- DETAILED JOYFUL SANTA CLAUS ----
    // Velvet coat shoulders + fur collar
    ctx.fillStyle = '#d61c36';
    ctx.beginPath(); ctx.ellipse(-5, -9, 11.5, 9.5, -0.08, 0, Math.PI * 2); ctx.fill();
    // Waving arm with white fur cuff & red mitten!
    const wave = Math.sin(time * 9) * 0.28;
    ctx.save(); ctx.translate(-2, -13); ctx.rotate(-0.55 + wave);
    ctx.fillStyle = '#d61c36'; ctx.fillRect(-3, -12, 6, 12);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(-4, -14, 8, 3.5);
    ctx.fillStyle = '#b3122a'; ctx.beginPath(); ctx.arc(0, -16, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // Warm expressive face, rosy cheeks, eyes & smile
    ctx.fillStyle = '#ffe0c4'; ctx.beginPath(); ctx.arc(-2, -20, 7.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255, 110, 130, 0.55)';
    ctx.beginPath(); ctx.arc(2.8, -18.5, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1d1414';
    ctx.beginPath(); ctx.arc(1.2, -21.5, 1.2, 0, Math.PI * 2); ctx.fill();
    // Fluffy layered beard & curled mustache
    ctx.fillStyle = '#f8fbff';
    ctx.beginPath();
    ctx.moveTo(-9, -18); ctx.bezierCurveTo(-11, -10, -2, -5, 4, -8);
    ctx.bezierCurveTo(8, -10, 7, -15, 4, -17); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(2, -16.5, 4.5, 2, -0.15, 0, Math.PI * 2); ctx.fill();
    // Round little nose & tiny gold glasses rim
    ctx.fillStyle = '#f5a593'; ctx.beginPath(); ctx.arc(3.5, -19.5, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffd452'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(1.2, -21.5, 2.4, 0, Math.PI * 2); ctx.stroke();

    // Flowing fur-trimmed velvet Santa hat with bouncing pom-pom
    ctx.fillStyle = '#c81932';
    ctx.beginPath();
    ctx.moveTo(-9.5, -24.5); ctx.quadraticCurveTo(-4, -36, -15, -35 + Math.sin(time * 8) * 1.6);
    ctx.quadraticCurveTo(-7, -30, 5.5, -24.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.roundRect(-10.5, -26.5, 17, 4.5, 2.2); ctx.fill();
    ctx.beginPath(); ctx.arc(-16, -34.5 + Math.sin(time * 8) * 1.6, 3.6, 0, Math.PI * 2); ctx.fill();

    // Active Frost Shield Bubble
    if (state.shield) {
      const shG = ctx.createRadialGradient(18, 0, 18, 18, 0, 72);
      shG.addColorStop(0, 'rgba(130, 232, 255, 0.05)');
      shG.addColorStop(0.85, 'rgba(116, 220, 255, 0.28)');
      shG.addColorStop(1, 'rgba(215, 250, 255, 0.65)');
      ctx.fillStyle = shG; ctx.beginPath(); ctx.ellipse(18, 0, 72, 42, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(195, 245, 255, 0.8)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(18, 0, 72, 42, 0, 0, Math.PI * 2); ctx.stroke();
    }

    ctx.restore();
  }

  function render() {
    if (!ctx || !state) return;
    ctx.save();
    const sx = state.shake ? (Math.random() - 0.5) * state.shake : 0;
    const sy = state.shake ? (Math.random() - 0.5) * state.shake : 0;
    ctx.translate(sx, sy);

    drawSeamlessBg();

    if (state.turboTimer > 0) {
      ctx.strokeStyle = 'rgba(130, 255, 224, 0.28)'; ctx.lineWidth = 2;
      for (let i = 0; i < 14; i++) {
        const lx = ((i * 211 - state.time * 1050) % (width + 240) + width + 240) % (width + 240) - 120;
        const ly = (i * 83) % (height - 100);
        ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx - 92, ly); ctx.stroke();
      }
    }

    for (const p of state.pines) drawPine(p);

    const groundY = height - 40;
    const gGrad = ctx.createLinearGradient(0, groundY - 22, 0, height);
    gGrad.addColorStop(0, '#eef7ff'); gGrad.addColorStop(0.32, '#b6d4f0'); gGrad.addColorStop(1, '#5878a3');
    ctx.fillStyle = gGrad;
    ctx.beginPath(); ctx.moveTo(0, height);
    for (let x = 0; x <= width + 40; x += 36) ctx.lineTo(x, groundY + Math.sin((x + state.scrollX * 0.85) * 0.015) * 6);
    ctx.lineTo(width, height); ctx.closePath(); ctx.fill();

    for (const h of state.houses) drawCottage(h);
    for (const m of state.smoke) {
      ctx.globalAlpha = Math.max(0, (m.life / m.maxLife) * 0.38);
      ctx.fillStyle = '#dcebff'; ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (const r of state.rings) drawRingHalf(r, 'back');
    for (const st of state.stars) drawStar(st);
    for (const sh of state.shields) drawShieldPickup(sh);
    for (const s of state.storms) drawBlizzardOrb(s);

    drawCometRibbon();

    for (const g of state.gifts) {
      ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(g.t * 5);
      ctx.fillStyle = g.color; ctx.fillRect(-9, -9, 18, 18);
      ctx.fillStyle = '#ffe066'; ctx.fillRect(-2.5, -9, 5, 18); ctx.fillRect(-9, -2.5, 18, 5);
      ctx.restore();
    }

    if (!gameOver) {
      drawSleighAndReindeer(state.player.x, state.player.y + (started ? 0 : state.player.bob), started ? state.player.tilt : Math.sin(state.time * 2) * 0.04, state.time, state.turboTimer);
    }

    for (const r of state.rings) drawRingHalf(r, 'front');

    for (const s of state.snow) {
      ctx.globalAlpha = s.layer === 2 ? 0.68 : (s.layer === 1 ? 0.55 : 0.38);
      ctx.fillStyle = '#f2f9ff'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      if (pt.shape === 'diamond') {
        ctx.save(); ctx.translate(pt.x, pt.y); ctx.rotate(Math.PI / 4);
        ctx.fillRect(-pt.size / 2, -pt.size / 2, pt.size, pt.size); ctx.restore();
      } else { ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.globalAlpha = 1;

    for (const f of state.floaters) {
      ctx.save(); ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.font = `${f.big ? 800 : 700} ${f.big ? 20 : 15}px "Outfit", sans-serif`;
      ctx.textAlign = 'center';
      const safeX = Math.max(88, Math.min(width - 88, f.x));
      ctx.fillStyle = '#070e1c'; ctx.fillText(f.text, safeX + 1.5, f.y + 1.5);
      ctx.fillStyle = f.color; ctx.fillText(f.text, safeX, f.y);
      ctx.restore();
    }

    if (state.flash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${state.flash * 0.4})`;
      ctx.fillRect(0, 0, width, height);
    }
    ctx.restore();
  }

  function loop(ts) {
    if (!running) return;
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    update(dt);
    render();
    raf = requestAnimationFrame(loop);
  }

  function setPressing(val) {
    if (!running || gameOver) return;
    window.PartyAudio.unlock();
    if (val && !started) { started = true; state.player.vy = -210; window.PartyAudio.sfx('boost'); }
    else if (val && !pressing) window.PartyAudio.sfx('boost');
    pressing = val;
  }

  return {
    mount(canvasEl, { bestScore = 0, onScore, onEnd }) {
      canvas = canvasEl; ctx = canvas.getContext('2d');
      onScoreCb = onScore; onEndCb = onEnd;
      resize(); reset(bestScore);
      window.addEventListener('resize', resize);
      running = true; lastTs = 0;
      raf = requestAnimationFrame(loop);
    },
    restart(bestScore) { reset(bestScore); window.PartyAudio.sfx('tap'); },
    setPressing,
    unmount() {
      running = false; pressing = false;
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    }
  };
})();
