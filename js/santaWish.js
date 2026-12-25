/* Santa's North Pole Wish — Cinematic 4-Scene Video-Like Christmas Greeting
 * Features:
 * - Smooth 60 FPS Canvas movie with letterbox bars, Ken Burns zoom & crossfades
 * - Scene 1: Far North Pole Aurora Night opening title
 * - Scene 2: Santa & Rudolph swooping across the moonlit mountains toward camera
 * - Scene 3: Arrival at the glowing cabin + descending magical gift + Santa voice wish (Web Speech API)
 * - Scene 4: Interactive Gift Box pop-open -> luxury gold-foiled personalized Christmas Wish Card!
 */
window.SantaWish = (() => {
  'use strict';

  let canvas = null, ctx = null, raf = null;
  let running = false, width = 800, height = 500, lastTs = 0;
  let sceneTime = 0, scene = 'intro'; // 'intro' | 'fly' | 'arrive' | 'reveal'
  let cfg = { to: 'Friend', from: 'Santa Claus', msg: '' };
  let onRevealCb = null, spokeArrive = false;
  let playedIntroWind = false, playedJingle = false, playedFlyby = false, playedLanding = false, lastBellAt = 0;

  const skyImg = new Image(); let skyReady = false;
  skyImg.onload = () => { skyReady = true; }; skyImg.src = './assets/sleigh_bg.jpg';

  const cabinImg = new Image(); let cabinReady = false;
  cabinImg.onload = () => { cabinReady = true; }; cabinImg.src = './assets/quiz_bg.jpg';

  const santaImg = new Image(); let santaReady = false;
  santaImg.onload = () => { santaReady = true; }; santaImg.src = './assets/santa_avatar.jpg';

  let snow = [], trail = [], sparks = [];

  function initParticles() {
    snow = Array.from({ length: 85 }, (_, i) => ({
      x: Math.random() * width, y: Math.random() * height,
      r: (i % 3 === 0) ? 2.8 : (1.1 + Math.random() * 1.4),
      spd: 22 + Math.random() * 48,
      drift: Math.random() * 6.28
    }));
    trail = []; sparks = [];
  }

  function resize() {
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth; height = window.innerHeight;
    canvas.width = Math.floor(width * dpr); canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`; canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function speakWish(text) {
    try {
      if (window.PartyAudio.isMuted() || !('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 0.88;
      u.pitch = 0.78;
      u.volume = 0.92;
      const voices = window.speechSynthesis.getVoices();
      const preferred = voices.find(v => /en-(US|GB)/i.test(v.lang) && /(male|david|daniel|mark|george|fred|google uk english male)/i.test(v.name))
        || voices.find(v => /^en/i.test(v.lang));
      if (preferred) u.voice = preferred;
      window.speechSynthesis.speak(u);
    } catch {}
  }

  function stopSpeech() {
    try { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); } catch {}
  }

  function drawCover(img, zoom = 1, panX = 0, panY = 0, alpha = 1) {
    if (!img || alpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    const base = Math.max(width / img.width, height / img.height) * zoom;
    const dw = img.width * base, dh = img.height * base;
    ctx.drawImage(img, (width - dw) / 2 + panX, (height - dh) / 2 + panY, dw, dh);
    ctx.restore();
  }

  function drawCinematicSleigh(x, y, scale, tilt, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.rotate(tilt);

    // Warm golden halo + headlight beam
    const beam = ctx.createLinearGradient(25, -4, 210, -4);
    beam.addColorStop(0, 'rgba(255, 232, 148, 0.36)');
    beam.addColorStop(1, 'rgba(255, 232, 148, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath(); ctx.moveTo(18, -6); ctx.lineTo(210, -52); ctx.lineTo(210, 48); ctx.closePath(); ctx.fill();

    // Articulated Rudolph
    const stride = Math.sin(t * 11);
    ctx.save(); ctx.translate(68, 2);
    const leg = (hx, hy, kx, ky, fx, fy, col) => {
      ctx.strokeStyle = col; ctx.lineWidth = 4.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy); ctx.stroke();
    };
    leg(-13, 6, -22 - stride * 7, 14, -30 - stride * 11, 18, '#5e381f');
    leg(12, 5, 21 + stride * 7, 13, 28 + stride * 12, 17, '#5e381f');
    ctx.fillStyle = '#9d5f30';
    ctx.beginPath();
    ctx.moveTo(-22, -2); ctx.bezierCurveTo(-20, -13, -4, -11, 8, -9);
    ctx.bezierCurveTo(14, -18, 17, -25, 22, -24); ctx.lineTo(26, -11);
    ctx.bezierCurveTo(22, 4, 14, 11, 2, 10); ctx.bezierCurveTo(-10, 10, -20, 9, -22, -2); ctx.fill();
    leg(-11, 7, -18 + stride * 7, 15, -26 + stride * 11, 21, '#b87642');
    leg(13, 6, 22 - stride * 7, 13, 31 - stride * 10, 14, '#b87642');
    ctx.strokeStyle = '#e62e49'; ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.moveTo(10, -4); ctx.quadraticCurveTo(-8, -8 + Math.sin(t * 13) * 5, -26, -4); ctx.stroke();
    ctx.strokeStyle = '#f2dfc0'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(20, -25); ctx.lineTo(13, -40); ctx.moveTo(17, -33); ctx.lineTo(24, -39); ctx.stroke();
    ctx.fillStyle = '#c4834b'; ctx.beginPath(); ctx.ellipse(27, -20, 10, 7, 0.12, 0, Math.PI * 2); ctx.fill();
    const ng = ctx.createRadialGradient(38, -20, 1, 38, -20, 14);
    ng.addColorStop(0, '#ff3358'); ng.addColorStop(1, 'rgba(255,51,88,0)');
    ctx.fillStyle = ng; ctx.beginPath(); ctx.arc(38, -20, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff4d6d'; ctx.beginPath(); ctx.arc(37, -20, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // Reins
    ctx.strokeStyle = '#ffd966'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(16, -8); ctx.quadraticCurveTo(42, 6, 78, -2); ctx.stroke();

    // Sleigh runners & body
    ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-40, 20); ctx.quadraticCurveTo(-4, 24, 28, 18); ctx.quadraticCurveTo(38, 14, 32, 4); ctx.stroke();
    ctx.fillStyle = '#8b572a'; ctx.beginPath(); ctx.ellipse(-24, -9, 13, 11, -0.2, 0, Math.PI * 2); ctx.fill();
    const redG = ctx.createLinearGradient(-32, -10, 26, 16);
    redG.addColorStop(0, '#ff4f67'); redG.addColorStop(1, '#850e20');
    ctx.fillStyle = redG;
    ctx.beginPath(); ctx.moveTo(-36, -6); ctx.bezierCurveTo(-40, 8, -32, 16, -20, 16); ctx.lineTo(20, 16);
    ctx.bezierCurveTo(32, 15, 34, 4, 28, -8); ctx.bezierCurveTo(22, -10, 10, -2, -18, -14); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffd966'; ctx.lineWidth = 2.4; ctx.stroke();

    // Waving Santa
    ctx.fillStyle = '#d61c36'; ctx.beginPath(); ctx.ellipse(-5, -9, 11, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.translate(-2, -13); ctx.rotate(-0.6 + Math.sin(t * 9) * 0.35);
    ctx.fillStyle = '#d61c36'; ctx.fillRect(-3, -12, 6, 12);
    ctx.fillStyle = '#fff'; ctx.fillRect(-4, -14, 8, 3.2);
    ctx.fillStyle = '#b3122a'; ctx.beginPath(); ctx.arc(0, -16, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffe0c4'; ctx.beginPath(); ctx.arc(-2, -20, 7.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-1, -14, 5.8, 0, Math.PI); ctx.fill();
    ctx.fillStyle = '#c81932'; ctx.beginPath(); ctx.moveTo(-9, -24); ctx.quadraticCurveTo(-4, -36, -15, -34); ctx.lineTo(5, -24); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(-10, -26, 16, 4); ctx.beginPath(); ctx.arc(-15, -34, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function addSpark(x, y, col = '#ffe278') {
    sparks.push({
      x, y, vx: (Math.random() - 0.5) * 90, vy: (Math.random() - 0.5) * 90 - 20,
      life: 0.7 + Math.random() * 0.6, maxLife: 1.3, size: 2 + Math.random() * 3.5, col
    });
  }

  // Lush animated volumetric Aurora Borealis curtains ('screen' blend!)
  function drawLiveAurora(t, alpha = 0.85) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const bands = [
      { y: 0.17, amp: 28, freq: 0.0042, spd: 0.55, h: 120, c1: 'rgba(56, 255, 190, 0.48)', c2: 'rgba(130, 82, 255, 0.24)' },
      { y: 0.26, amp: 34, freq: 0.0034, spd: -0.42, h: 135, c1: 'rgba(62, 218, 255, 0.42)', c2: 'rgba(255, 92, 168, 0.22)' },
      { y: 0.12, amp: 22, freq: 0.0052, spd: 0.72, h: 95,  c1: 'rgba(148, 255, 180, 0.36)', c2: 'rgba(84, 215, 255, 0.18)' }
    ];
    for (const b of bands) {
      const baseY = height * b.y;
      const g = ctx.createLinearGradient(0, baseY - b.h * 0.7, 0, baseY + b.h * 0.6);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.35, b.c2);
      g.addColorStop(0.7, b.c1);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = alpha;
      ctx.fillStyle = g;
      ctx.beginPath();
      const step = 28;
      ctx.moveTo(0, baseY - b.h * 0.5);
      for (let x = 0; x <= width + step; x += step) {
        const wy = baseY + Math.sin(x * b.freq + t * b.spd) * b.amp + Math.cos(x * b.freq * 1.9 - t * b.spd * 0.7) * 14;
        ctx.lineTo(x, wy - b.h * 0.55);
      }
      for (let x = width + step; x >= 0; x -= step) {
        const wy = baseY + Math.sin(x * b.freq + t * b.spd) * b.amp + Math.cos(x * b.freq * 1.9 - t * b.spd * 0.7) * 14;
        ctx.lineTo(x, wy + b.h * 0.45);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function renderSubtitle(text, alpha, yOff = 0) {
    if (alpha <= 0.02) return;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.textAlign = 'center';
    const fs = Math.max(18, Math.min(34, width * 0.052));
    ctx.font = `700 ${fs}px "Space Grotesk", "Outfit", sans-serif`;
    ctx.shadowColor = 'rgba(0,0,0,0.85)'; ctx.shadowBlur = 16;
    ctx.fillStyle = '#fff6d6';
    ctx.fillText(text, width / 2, height * 0.8 + yOff);
    ctx.restore();
  }

  function render(dt) {
    sceneTime += dt;
    ctx.clearRect(0, 0, width, height);

    const t = sceneTime;

    // Scene 1: 0 -> 4.2s  (North Pole Aurora Opening)
    // Scene 2: 4.2 -> 10.0s (Santa Sleigh swoops across moonlit mountains)
    // Scene 3: 10.0 -> 15.2s (Cabin arrival + Santa portrait + Voice Wish!)
    // Scene 4: 15.2s+ (Interactive Gift Card reveal)
    if (t < 4.2) {
      scene = 'intro';
      if (!playedIntroWind && t > 0.1) {
        playedIntroWind = true;
        window.PartyAudio.sfx('wind');
        window.PartyAudio.sfx('harpGliss');
      }
      const p = t / 4.2;
      if (skyReady) drawCover(skyImg, 1.04 + p * 0.1, -p * 18, 0, 1);
      else { ctx.fillStyle = '#081224'; ctx.fillRect(0, 0, width, height); }
      drawLiveAurora(t, 0.92);
      const fade = Math.min(1, t * 1.1) * (t > 3.4 ? (4.2 - t) / 0.8 : 1);
      renderSubtitle('From the Snowy North Pole...', fade);
    } else if (t < 10.0) {
      scene = 'fly';
      const p = (t - 4.2) / 5.8;
      // Play iconic "Jingle Bells" melody the EXACT moment Santa enters from the left!
      if (!playedJingle) {
        playedJingle = true;
        window.PartyAudio.stopMusic(); // let Jingle Bells ring clear & loud!
        window.PartyAudio.sfx('jingleBells');
      }
      // Subtle rhythmic sleigh-bell shimmer synced to hooves
      const proximity = Math.sin(p * Math.PI);
      if (t - lastBellAt >= 0.42) {
        lastBellAt = t;
        window.PartyAudio.sfx('sleighBell', 0.4 + proximity * 0.9);
      }
      if (!playedFlyby && p > 0.38) {
        playedFlyby = true;
        window.PartyAudio.sfx('flyby');
      }
      if (skyReady) drawCover(skyImg, 1.14 - p * 0.06, -18 + p * 30, 0, 1);
      drawLiveAurora(t, 0.95);
      // Curved heroic arc from top-left distant peaks toward foreground right-center!
      const sx = -120 + p * (width + 240);
      const sy = height * 0.24 + Math.sin(p * Math.PI * 1.15) * (height * 0.18);
      const sc = (width < 520 ? 0.56 : 0.78) + Math.sin(p * Math.PI) * (width < 520 ? 0.42 : 0.65);
      const tilt = Math.cos(p * Math.PI * 1.15) * 0.14;

      trail.push({ x: sx - 32 * sc, y: sy + 8 * sc, life: 0.65, maxLife: 0.65 });
      if (Math.random() < 0.65) addSpark(sx - 20 * sc, sy + 10 * sc);

      for (let i = 1; i < trail.length; i++) {
        const a = trail[i - 1], b = trail[i];
        const f = Math.max(0, b.life / b.maxLife);
        ctx.strokeStyle = `rgba(255, 224, 118, ${f * 0.48})`; ctx.lineWidth = f * 18; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        ctx.strokeStyle = `rgba(255, 250, 225, ${f * 0.85})`; ctx.lineWidth = f * 5.5;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
      drawCinematicSleigh(sx, sy, sc, tilt, t);
      const subA = Math.min(1, (t - 4.5) * 1.4) * (t > 9.1 ? (10.0 - t) / 0.9 : 1);
      renderSubtitle(`Santa is on the way for ${cfg.to}!`, subA);
    } else {
      const p = Math.min(1, (t - 10.0) / 5.2);
      // Crossfade into cozy glowing cabin!
      if (skyReady && p < 0.35) drawCover(skyImg, 1.08, 12, 0, 1 - p / 0.35);
      if (cabinReady) drawCover(cabinImg, 1.02 + Math.min(0.08, (t - 10) * 0.008), 0, 0, Math.min(1, p * 2.5));

      // Warm golden cinema glow
      const glow = ctx.createRadialGradient(width / 2, height * 0.44, 12, width / 2, height * 0.44, Math.max(width, height) * 0.48);
      glow.addColorStop(0, 'rgba(255, 214, 102, 0.32)'); glow.addColorStop(1, 'rgba(6, 12, 26, 0.56)');
      ctx.fillStyle = glow; ctx.fillRect(0, 0, width, height);

      if (!playedLanding && t >= 10.05) {
        playedLanding = true;
        window.PartyAudio.sfx('landing');
        window.PartyAudio.sfx('fanfare');
      }
      if (t >= 10.35 && !spokeArrive) {
        spokeArrive = true;
        speakWish(`Ho Ho Ho! Merry Christmas, ${cfg.to}! Santa flew all the way from the North Pole to bring you magic, joy, and a special gift!`);
      }

      // Soft rising Santa portrait inside golden ring during Scene 3
      if (t < 15.2) {
        scene = 'arrive';
        const enter = Math.min(1, (t - 10.2) / 1.0);
        const ease = 1 - Math.pow(1 - enter, 3);
        const rad = Math.min(92, width * 0.21);
        const cy = height * 0.40 + (1 - ease) * 40;
        if (santaReady) {
          ctx.save();
          ctx.globalAlpha = ease;
          // Halo
          const h = ctx.createRadialGradient(width / 2, cy, rad * 0.6, width / 2, cy, rad * 1.65);
          h.addColorStop(0, 'rgba(255,214,88,0.6)'); h.addColorStop(1, 'rgba(255,214,88,0)');
          ctx.fillStyle = h; ctx.beginPath(); ctx.arc(width / 2, cy, rad * 1.65, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(width / 2, cy, rad, 0, Math.PI * 2); ctx.clip();
          ctx.drawImage(santaImg, width / 2 - rad, cy - rad, rad * 2, rad * 2);
          ctx.restore();
          ctx.save(); ctx.globalAlpha = ease; ctx.strokeStyle = '#ffd452'; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(width / 2, cy, rad + 2, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
        }
        if (Math.random() < 0.35) addSpark(width / 2 + (Math.random() - 0.5) * rad * 2.2, cy + (Math.random() - 0.5) * rad * 1.8);
        renderSubtitle(`Ho Ho Ho! Merry Christmas, ${cfg.to}!`, ease);
      } else if (scene !== 'reveal') {
        scene = 'reveal';
        if (onRevealCb) onRevealCb();
      }
    }

    // Snow & golden magic sparks
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    for (const s of snow) {
      s.y += s.spd * dt; s.x += Math.sin(t + s.drift) * 18 * dt;
      if (s.y > height + 8) { s.y = -8; s.x = Math.random() * width; }
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = trail.length - 1; i >= 0; i--) { trail[i].life -= dt; if (trail[i].life <= 0) trail.splice(i, 1); }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const k = sparks[i]; k.x += k.vx * dt; k.y += k.vy * dt; k.life -= dt;
      if (k.life <= 0) { sparks.splice(i, 1); continue; }
      ctx.save(); ctx.globalAlpha = Math.max(0, k.life / k.maxLife);
      ctx.fillStyle = k.col; ctx.translate(k.x, k.y); ctx.rotate(Math.PI / 4);
      ctx.fillRect(-k.size / 2, -k.size / 2, k.size, k.size); ctx.restore();
    }

    // Cinematic movie letterbox bars (top & bottom!)
    const barH = Math.min(48, height * 0.065);
    ctx.fillStyle = 'rgba(4, 8, 18, 0.72)';
    ctx.fillRect(0, 0, width, barH);
    ctx.fillRect(0, height - barH, width, barH);
  }

  function loop(ts) {
    if (!running) return;
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    render(dt);
    raf = requestAnimationFrame(loop);
  }

  return {
    play(canvasEl, options, onReveal) {
      canvas = canvasEl; ctx = canvas.getContext('2d');
      cfg = {
        to: String(options?.to || 'Friend').trim().slice(0, 24) || 'Friend',
        from: String(options?.from || 'Santa Claus').trim().slice(0, 24) || 'Santa Claus',
        msg: String(options?.msg || '').trim().slice(0, 180)
      };
      onRevealCb = onReveal;
      spokeArrive = false; playedIntroWind = false; playedJingle = false; playedFlyby = false; playedLanding = false; lastBellAt = 0;
      sceneTime = 0; scene = 'intro';
      resize(); initParticles();
      window.addEventListener('resize', resize);
      window.PartyAudio.unlock();
      // Prime speechSynthesis voices inside the user's click gesture so Chrome/Safari allow Scene 3 voice!
      try { if ('speechSynthesis' in window) window.speechSynthesis.getVoices(); } catch {}
      window.PartyAudio.sfx('harpGliss');
      window.PartyAudio.startMusic('lobby');
      running = true; lastTs = 0;
      raf = requestAnimationFrame(loop);
    },
    skipToReveal() {
      sceneTime = 15.25;
      scene = 'reveal';
      if (onRevealCb) onRevealCb();
    },
    stop() {
      running = false;
      stopSpeech();
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    }
  };
})();
