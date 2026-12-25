/* North Pole Quiz Party — Mobile-First Friends & Couple Viral Quiz Engine */
(() => {
  'use strict';

  const MINE_KEY = 'npp_my_quizzes_v2';
  const SLEIGH_BEST_KEY = 'npp_sleigh_best_v2';
  const MUTE_KEY = 'npp_muted_v2';

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s || '').replace(/[&<>"']/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
  const norm = (s) => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();
  const vibe = (ms = 14) => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch {} };

  const audio = window.PartyAudio;
  let muted = localStorage.getItem(MUTE_KEY) === '1';
  audio.setMuted(muted);

  let myQuizzes = [];
  try { myQuizzes = JSON.parse(localStorage.getItem(MINE_KEY) || '[]'); } catch {}
  const saveMyQuizzes = () => { try { localStorage.setItem(MINE_KEY, JSON.stringify(myQuizzes.slice(0, 12))); } catch {} };
  let sleighBest = Number(localStorage.getItem(SLEIGH_BEST_KEY) || '0');

  let toastTimer = null;
  function toast(msg) {
    const el = $('toastEl');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2600);
  }

  async function readApiJson(res) {
    const text = await res.text();
    try {
      return JSON.parse(text);
    } catch {
      const hint = text.replace(/\s+/g, ' ').trim().slice(0, 60);
      return { ok: false, error: `Server error (${res.status})${hint ? ': ' + hint : ''}` };
    }
  }

  // =========================================================================
  // ZERO-DB FOREVER-LINK ENCODER / DECODER (UTF-8 Safe Base64URL)
  // Makes every quiz link work on ALL phones forever even without a database!
  // =========================================================================
  function b64uEncode(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function b64uDecode(b64) {
    const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
    const bin = atob(b64.replace(/-/g, '+').replace(/_/g, '/') + pad);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function getDeckPool(type) {
    const base = window.QUIZ_SUGGESTIONS[type === 'couple' ? 'couple' : 'friends'] || [];
    const extras = window.QUIZ_SUGGESTIONS[type === 'couple' ? 'extrasCouple' : 'extrasFriends'] || [];
    return base.concat(extras);
  }

  function encodeQuizForUrl(quizObj, code) {
    const type = quizObj.type === 'couple' ? 'couple' : 'friends';
    const pool = getDeckPool(type);
    const ansArr = [];
    const qs = (quizObj.questions || []).slice(0, 10).map((q) => {
      const ans = Number.isInteger(q.ans) ? Math.max(0, Math.min(1, q.ans)) : 0;
      ansArr.push(ans);
      const o0 = q.opts?.[0] || {};
      const o1 = q.opts?.[1] || {};
      const matchIdx = pool.findIndex(p =>
        p.q === q.q &&
        (p.hint || '') === (q.hint || '') &&
        p.opts[0]?.text === o0.text && (p.opts[0]?.sticker || '') === (o0.sticker || '') &&
        p.opts[1]?.text === o1.text && (p.opts[1]?.sticker || '') === (o1.sticker || '')
      );
      if (matchIdx >= 0) return matchIdx;
      return [
        q.q,
        q.hint || '',
        [o0.text || 'Option 1', o0.sticker || '✨', o0.bg || ''],
        [o1.text || 'Option 2', o1.sticker || '✨', o1.bg || '']
      ];
    });
    const compact = {
      v: 1,
      c: code || '',
      t: type === 'couple' ? 'c' : 'f',
      m: quizObj.subMode === 'selected' ? 's' : (quizObj.subMode === 'knowme' ? 'k' : (type === 'couple' ? 'm' : 'o')),
      cn: (quizObj.creatorName || '').trim().slice(0, 24),
      ca: quizObj.creatorAvatar || '👦',
      tt: (quizObj.title || '').trim().slice(0, 60),
      p: (quizObj.prize || '').trim().slice(0, 80),
      a: ansArr,
      q: qs
    };
    if (type === 'couple' && quizObj.partnerName) compact.pn = quizObj.partnerName.trim().slice(0, 24);
    if (type === 'couple' && quizObj.partnerAvatar) compact.pa = quizObj.partnerAvatar;
    if (type === 'friends' && quizObj.subMode === 'selected' && Array.isArray(quizObj.invitedNames) && quizObj.invitedNames.length) {
      compact.in = quizObj.invitedNames.slice(0, 40);
    }
    return b64uEncode(JSON.stringify(compact));
  }

  function decodeQuizFromUrl(token) {
    if (!token) return null;
    try {
      const d = JSON.parse(b64uDecode(token));
      if (!d || d.v !== 1 || !Array.isArray(d.q) || !Array.isArray(d.a)) return null;
      const type = d.t === 'c' ? 'couple' : 'friends';
      const subMode = type === 'couple'
        ? (d.m === 'k' ? 'knowme' : 'same')
        : (d.m === 's' ? 'selected' : 'open');
      const pool = getDeckPool(type);
      const creatorName = d.cn || (type === 'couple' ? 'Partner 1' : 'Host');
      const partnerName = type === 'couple' ? (d.pn || '') : '';
      const questions = d.q.slice(0, 10).map((entry, idx) => {
        const ans = Number.isInteger(d.a[idx]) ? Math.max(0, Math.min(1, d.a[idx])) : 0;
        if (typeof entry === 'number' && pool[entry]) {
          const p = pool[entry];
          return {
            q: p.q,
            hint: p.hint || '',
            ans,
            opts: p.opts.slice(0, 2).map(o => ({ text: o.text, sticker: o.sticker || '✨', bg: o.bg || '', accent: o.accent || '', img: '' }))
          };
        }
        if (Array.isArray(entry) && entry.length >= 4) {
          const mkOpt = (arr, defBg) => ({
            text: String(arr?.[0] || ''),
            sticker: String(arr?.[1] || '✨'),
            bg: /^linear-gradient\([0-9deg, #a-fA-F()%.]+\)$/.test(String(arr?.[2] || '')) ? arr[2] : defBg,
            accent: '',
            img: ''
          });
          return {
            q: String(entry[0] || `Question ${idx + 1}`),
            hint: String(entry[1] || ''),
            ans,
            opts: [
              mkOpt(entry[2], 'linear-gradient(155deg,#ff5c82,#6b1535)'),
              mkOpt(entry[3], 'linear-gradient(155deg,#38bdf8,#1e3a8a)')
            ]
          };
        }
        return null;
      }).filter(Boolean);
      if (!questions.length) return null;
      return {
        code: String(d.c || 'LOCAL').toUpperCase().slice(0, 8),
        type,
        subMode,
        title: d.tt || (type === 'couple' ? `${creatorName} & ${partnerName || 'You'} 💕` : `${creatorName}'s Squad Quiz 🎉`),
        creatorName,
        creatorAvatar: d.ca || '👦',
        partnerName,
        partnerAvatar: d.pa || '👧',
        invitedNames: Array.isArray(d.in) ? d.in : [],
        prize: d.p || (type === 'couple' ? 'Unlimited Kisses + Movie Date 💋🎬' : 'Squad Crown & Free Coffee ☕👑'),
        allowRetry: true,
        hideLeaderboard: false,
        questions,
        leaderboard: localBuildLeaderboard(String(d.c || 'LOCAL').toUpperCase())
      };
    } catch {
      return null;
    }
  }

  function buildQuizShareUrl(code, token) {
    const base = `${window.location.origin}/?quiz=${encodeURIComponent(code)}`;
    return token ? `${base}&d=${token}` : base;
  }

  function genLocalCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let c = '';
    for (let i = 0; i < 6; i++) c += chars[Math.floor(Math.random() * chars.length)];
    return c;
  }

  function localScoresKey(code) { return `npp_local_scores_${String(code || '').toUpperCase()}`; }
  function loadLocalSubs(code) {
    try { return JSON.parse(localStorage.getItem(localScoresKey(code)) || '[]'); } catch { return []; }
  }
  function saveLocalSubs(code, subs) {
    try { localStorage.setItem(localScoresKey(code), JSON.stringify(subs.slice(-40))); } catch {}
  }
  function localBuildLeaderboard(code) {
    const subs = loadLocalSubs(code);
    const byName = new Map();
    for (const s of subs) {
      const k = norm(s.playerName);
      if (!byName.has(k)) byName.set(k, s);
    }
    return Array.from(byName.values())
      .sort((a, b) => b.score - a.score || a.ts - b.ts)
      .map(s => ({
        playerName: s.playerName,
        playerAvatar: s.playerAvatar || '🧑',
        score: s.score,
        total: s.total,
        pct: s.pct,
        ts: s.ts,
        retries: subs.filter(x => norm(x.playerName) === norm(s.playerName)).length - 1
      }));
  }

  function localValidateJoin(quiz, rawName) {
    const name = String(rawName || '').trim().slice(0, 24);
    if (!name) return { ok: false, error: 'Please enter your name!' };
    const key = norm(name);
    if (quiz.type === 'friends' && quiz.subMode === 'selected') {
      const allowed = (quiz.invitedNames || []).some(n => norm(n) === key);
      if (!allowed) return { ok: false, error: `"${name}" is not on this quiz's invite list! Check your spelling with the creator.` };
    }
    if (quiz.type === 'couple') {
      if (norm(quiz.creatorName) === key) {
        return { ok: false, error: "That matches the creator's name! Please enter the partner's name." };
      }
      if (quiz.partnerName && norm(quiz.partnerName) !== key) {
        return { ok: false, error: "That name doesn't match the invited partner! Please enter the exact partner name 💕" };
      }
    }
    return { ok: true, name };
  }

  function localPickPrizeForScore(quiz, pct) {
    if (quiz.type === 'couple') {
      if (pct >= 80) return { tier: 'legend', badge: '💋 Grand Couple Prize', title: 'Soulmates Unlocked!', reward: quiz.prize };
      if (pct >= 50) return { tier: 'sweet', badge: '🌹 Sweet Match Prize', title: 'Cute Chaos Pair!', reward: 'Warm Hug + Ice Cream Date 🍦🤗' };
      return { tier: 'funny', badge: '☕ Date Homework', title: 'Time for a Coffee Date!', reward: 'One Long Coffee Date & Catch-Up ☕💕' };
    }
    if (pct >= 80) return { tier: 'legend', badge: '👑 Bestie Legend', title: 'Real One Verified!', reward: quiz.prize };
    if (pct >= 50) return { tier: 'sweet', badge: '✨ Good Friend', title: 'Close Enough Crew!', reward: 'Free Snacks & Cold Drink 🥤' };
    return { tier: 'funny', badge: '😂 Fake Friend Alert', title: 'Caught Lackin!', reward: 'First Round of Snacks Is On You 😅🎉' };
  }

  // =========================================================================
  // REALISTIC FALLING ROSE PETALS + SNOW + CONFETTI CANVAS
  // =========================================================================
  const fxCanvas = $('fxCanvas');
  const fxCtx = fxCanvas.getContext('2d');
  let fxTheme = 'friends'; // 'friends' | 'couple' | 'none'
  let petals = [];
  let confetti = [];
  let fxTime = 0, lastFx = 0;

  function seedPetals() {
    petals = Array.from({ length: 28 }, (_, i) => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: 4 + Math.random() * 6,
      spd: 22 + Math.random() * 34,
      sway: Math.random() * 6.28,
      rot: Math.random() * 6.28,
      vrot: (Math.random() - 0.5) * 2.2,
      col: ['#ff4d79', '#ff7aa0', '#d41f4e', '#ffb3c6'][i % 4]
    }));
  }
  function resizeFx() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    fxCanvas.width = Math.floor(window.innerWidth * dpr);
    fxCanvas.height = Math.floor(window.innerHeight * dpr);
    fxCanvas.style.width = `${window.innerWidth}px`;
    fxCanvas.style.height = `${window.innerHeight}px`;
    fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resizeFx);
  resizeFx(); seedPetals();

  function popConfetti(count = 56, rose = false) {
    const pal = rose ? ['#ff4d79', '#ff99b8', '#ffd452', '#fff0f5', '#ff2e63'] : ['#ffd452', '#ff5c82', '#38e59d', '#4cc9ff', '#ffffff'];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 120 + Math.random() * 360;
      confetti.push({
        x: window.innerWidth * (0.3 + Math.random() * 0.4),
        y: window.innerHeight * 0.36,
        vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 160,
        rot: Math.random() * 6.28, vrot: (Math.random() - 0.5) * 14,
        w: 7 + Math.random() * 6, h: 4 + Math.random() * 4,
        col: pal[i % pal.length], life: 1.5 + Math.random() * 0.9
      });
    }
  }

  function fxLoop(ts) {
    if (!lastFx) lastFx = ts;
    const dt = Math.min(0.05, (ts - lastFx) / 1000);
    lastFx = ts; fxTime += dt;
    const W = window.innerWidth, H = window.innerHeight;
    fxCtx.clearRect(0, 0, W, H);

    if (fxTheme === 'couple') {
      // Soft realistic curved velvet rose petals drifting down!
      for (const p of petals) {
        p.y += p.spd * dt;
        p.x += Math.sin(fxTime * 1.4 + p.sway) * 26 * dt;
        p.rot += p.vrot * dt;
        if (p.y > H + 16) { p.y = -16; p.x = Math.random() * W; }
        fxCtx.save();
        fxCtx.translate(p.x, p.y); fxCtx.rotate(p.rot);
        fxCtx.globalAlpha = 0.72;
        fxCtx.fillStyle = p.col;
        fxCtx.beginPath();
        fxCtx.moveTo(0, -p.r);
        fxCtx.bezierCurveTo(p.r * 1.1, -p.r * 0.5, p.r * 0.9, p.r * 0.9, 0, p.r);
        fxCtx.bezierCurveTo(-p.r * 0.9, p.r * 0.9, -p.r * 1.1, -p.r * 0.5, 0, -p.r);
        fxCtx.fill();
        fxCtx.restore();
      }
    } else if (fxTheme === 'friends') {
      fxCtx.fillStyle = 'rgba(255,255,255,0.58)';
      for (const p of petals) {
        p.y += p.spd * 0.75 * dt;
        p.x += Math.sin(fxTime + p.sway) * 14 * dt;
        if (p.y > H + 10) { p.y = -10; p.x = Math.random() * W; }
        fxCtx.beginPath(); fxCtx.arc(p.x, p.y, Math.max(1.2, p.r * 0.28), 0, Math.PI * 2); fxCtx.fill();
      }
    }

    for (let i = confetti.length - 1; i >= 0; i--) {
      const c = confetti[i];
      c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 450 * dt; c.vx *= 0.985; c.rot += c.vrot * dt; c.life -= dt;
      if (c.life <= 0) { confetti.splice(i, 1); continue; }
      fxCtx.save();
      fxCtx.globalAlpha = Math.min(1, c.life * 1.2);
      fxCtx.translate(c.x, c.y); fxCtx.rotate(c.rot);
      fxCtx.fillStyle = c.col; fxCtx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
      fxCtx.restore();
    }
    requestAnimationFrame(fxLoop);
  }
  requestAnimationFrame(fxLoop);

  function setBackdrop(kind) {
    $('bgFriends').classList.toggle('active', kind === 'friends');
    $('bgCouple').classList.toggle('active', kind === 'couple');
    fxTheme = kind === 'none' ? 'none' : kind;
  }

  // =========================================================================
  // SCREEN ROUTING
  // =========================================================================
  const SCREENS = ['homeScreen', 'quizHubScreen', 'createScreen', 'shareScreen', 'playScreen', 'resultsScreen', 'sleighScreen', 'wishSetupScreen', 'wishMovieScreen'];
  let activeScreen = 'homeScreen';

  function show(id) {
    activeScreen = id;
    if (window.SleighGame) window.SleighGame.unmount();
    if (window.SantaWish) window.SantaWish.stop();
    for (const s of SCREENS) $(s).classList.toggle('hidden', s !== id);
    $('btnBackHome').classList.toggle('hidden', id === 'homeScreen');
    $('stickyCreateBar').classList.toggle('hidden', id !== 'createScreen');
    if (id === 'homeScreen') {
      setBackdrop('friends');
      audio.startMusic('lobby');
    } else if (id === 'quizHubScreen') {
      setBackdrop('friends');
      renderMyQuizzes();
      audio.startMusic('quiz');
    } else if (id === 'sleighScreen' || id === 'wishMovieScreen') {
      setBackdrop('none');
      if (id === 'sleighScreen') { audio.startMusic('sleigh'); launchSleigh(); }
    } else if (id === 'wishSetupScreen') {
      setBackdrop('couple');
      audio.startMusic('lobby');
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  $('openQuizHubCard').addEventListener('click', () => { audio.unlock(); audio.sfx('tap'); show('quizHubScreen'); });

  $('btnSound').addEventListener('click', () => {
    muted = !muted;
    localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
    audio.setMuted(muted);
    $('btnSound').textContent = muted ? '🔇' : '🔊';
    if (!muted) audio.sfx('tap');
  });
  $('btnSound').textContent = muted ? '🔇' : '🔊';
  $('btnBackHome').addEventListener('click', () => {
    audio.sfx('tap');
    history.replaceState({}, '', window.location.pathname);
    if (['createScreen', 'shareScreen', 'resultsScreen'].includes(activeScreen)) show('quizHubScreen');
    else show('homeScreen');
  });

  // Render creator's recent quizzes (private — stored ONLY in creator's own browser!)
  function renderMyQuizzes() {
    const box = $('myQuizzesBox');
    if (!myQuizzes.length) { box.classList.add('hidden'); return; }
    box.classList.remove('hidden');
    $('myQuizzesList').innerHTML = `
      <div class="muted" style="font-size:11px;margin-bottom:4px">🔒 Only visible on your device — new visitors cannot see this.</div>
      ${myQuizzes.map((q, i) => `
        <div class="lb-row" style="gap:6px">
          <button data-open-mine="${esc(q.code)}" data-pin="${esc(q.pin)}" style="flex:1;text-align:left;font-weight:700;display:flex;align-items:center;gap:6px;min-width:0">
            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${q.type === 'couple' ? '❤️' : '👥'} ${esc(q.title)}</span>
          </button>
          <button class="chip gold" data-open-mine="${esc(q.code)}" data-pin="${esc(q.pin)}" style="font-size:10.5px;flex-shrink:0">Scores →</button>
          <button class="icon-pill" data-rm-mine="${i}" title="Remove from this device" aria-label="Remove" style="height:26px;min-width:26px;padding:0;font-size:11px;color:#ff8fa3">✕</button>
        </div>
      `).join('')}
    `;
    box.querySelectorAll('[data-open-mine]').forEach(btn => btn.addEventListener('click', () => {
      audio.sfx('tap');
      openResultsDashboard(btn.dataset.openMine, btn.dataset.pin);
    }));
    box.querySelectorAll('[data-rm-mine]').forEach(btn => btn.addEventListener('click', () => {
      myQuizzes.splice(Number(btn.dataset.rmMine), 1);
      saveMyQuizzes();
      audio.sfx('tap');
      renderMyQuizzes();
    }));
  }

  // =========================================================================
  // CLIENT-SIDE PHOTO AUTO-COMPRESSOR (fast mobile uploads!)
  // =========================================================================
  function compressImage(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Image read failed'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Invalid image'));
        img.onload = () => {
          const max = 360;
          const sc = Math.min(1, max / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(img.width * sc));
          c.height = Math.max(1, Math.round(img.height * sc));
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL('image/jpeg', 0.76));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  // =========================================================================
  // QUIZ BUILDER (Create with Friends / Create with Couple)
  // =========================================================================
  // =========================================================================
  // ZERO-SCROLL 10-QUESTION "THIS OR THAT" WIZARD (2 Visual Options, Auto-Next!)
  // =========================================================================
  let draft = null;
  let wizStep = 'setup'; // 'setup' | 0..9
  let wizAdvancing = false;
  let editOpen = false;
  let extraSwapIdx = 0;
  let stickerTarget = null; // { qi, oi }

  function cloneDeck(type) {
    return window.QUIZ_SUGGESTIONS[type].slice(0, 10).map(q => ({
      q: q.q,
      hint: q.hint || '',
      ans: -1,
      opts: q.opts.slice(0, 2).map(o => ({
        text: o.text, sticker: o.sticker || '✨', bg: o.bg || '', accent: o.accent || '', img: ''
      }))
    }));
  }

  const AVATARS = [
    { e: '👦', l: 'Boy' },
    { e: '👧', l: 'Girl' },
    { e: '👨', l: 'Guy' },
    { e: '👩', l: 'Lady' },
    { e: '🧑‍🦱', l: 'Cool' }
  ];

  function startCreate(type) {
    audio.unlock(); audio.sfx('tap');
    const isCouple = type === 'couple';
    draft = {
      type,
      subMode: isCouple ? 'same' : 'open',
      creatorName: '',
      creatorAvatar: '👦',
      partnerName: '',
      partnerAvatar: '👧',
      title: '',
      invitedNames: [],
      prize: isCouple ? window.QUIZ_SUGGESTIONS.couplePrizes[0] : window.QUIZ_SUGGESTIONS.friendsPrizes[0],
      creatorPin: String(Math.floor(1000 + Math.random() * 9000)),
      allowRetry: false,
      questions: cloneDeck(type)
    };
    wizStep = 'setup';
    editOpen = false;
    extraSwapIdx = 0;
    setBackdrop(isCouple ? 'couple' : 'friends');
    renderBuilder();
    show('createScreen');
  }

  $('btnCreateFriends').addEventListener('click', () => startCreate('friends'));
  $('btnCreateCouple').addEventListener('click', () => startCreate('couple'));
  $('btnPlaySleigh').addEventListener('click', () => { audio.unlock(); audio.sfx('tap'); show('sleighScreen'); });

  function renderBuilder() {
    if (wizStep === 'setup') renderSetupStep();
    else renderWizardQuestion(wizStep);
  }

  function renderSetupStep() {
    const isCouple = draft.type === 'couple';
    const dupCouple = isCouple && draft.creatorName.trim() && draft.partnerName.trim() && norm(draft.creatorName) === norm(draft.partnerName);
    const prizes = isCouple ? window.QUIZ_SUGGESTIONS.couplePrizes : window.QUIZ_SUGGESTIONS.friendsPrizes;

    $('stickyCreateBar').classList.add('hidden');
    $('createHeader').innerHTML = `
      <span class="eyebrow ${isCouple ? 'rose' : ''}">${isCouple ? '❤️ Couple Quiz · 10 Questions' : '👥 Friends Quiz · 10 Questions'}</span>
      <h1 style="font-size:25px;margin-top:6px">${isCouple ? 'Create with Couple' : 'Create with Friends'}</h1>
      <p>No typing needed! Just tap your picks across 10 smart visual cards.</p>
    `;

    $('createForm').innerHTML = `
      <div class="card ${isCouple ? 'couple-accent' : ''}">
        <span class="lbl">1 · Choose Mode</span>
        <div class="seg-row">
          ${isCouple ? `
            <button class="seg-btn rose ${draft.subMode === 'same' ? 'active' : ''}" data-sub="same">💕 Same Vibe<small>See how many match</small></button>
            <button class="seg-btn rose ${draft.subMode === 'knowme' ? 'active' : ''}" data-sub="knowme">🧠 Know Me<small>How well do you know me?</small></button>
          ` : `
            <button class="seg-btn ${draft.subMode === 'open' ? 'active' : ''}" data-sub="open">🌍 Anyone Can Play<small>Open link for all friends</small></button>
            <button class="seg-btn ${draft.subMode === 'selected' ? 'active' : ''}" data-sub="selected">🔒 Selected Names<small>Only invited names allowed</small></button>
          `}
        </div>

        <span class="lbl">${isCouple ? '2 · Couple Names &amp; Avatars' : '2 · Your Name, Avatar &amp; Title'}</span>
        ${isCouple ? `
          <div class="inline-row">
            <input class="field ${dupCouple ? 'error' : ''}" id="dCreator" maxlength="20" placeholder="Your name" value="${esc(draft.creatorName)}" />
            <input class="field ${dupCouple ? 'error' : ''}" id="dPartner" maxlength="20" placeholder="Partner's name" value="${esc(draft.partnerName)}" />
          </div>
          <div class="inline-row" style="margin-top:6px">
            <div class="avatar-row" style="margin:0">${['👦','👧','👨','👩'].map(e => `<button class="av-btn rose ${draft.creatorAvatar === e ? 'active' : ''}" data-cav="${e}" style="padding:5px 9px"><span class="emo">${e}</span></button>`).join('')}</div>
            <div class="avatar-row" style="margin:0">${['👧','👦','👩','👨'].map(e => `<button class="av-btn rose ${draft.partnerAvatar === e ? 'active' : ''}" data-pav="${e}" style="padding:5px 9px"><span class="emo">${e}</span></button>`).join('')}</div>
          </div>
          ${dupCouple ? `<div class="warn-banner">⚠️ Both names are identical! Please use slightly different names or a nickname 💕</div>` : ''}
        ` : `
          <div class="inline-row">
            <input class="field" id="dCreator" maxlength="20" placeholder="Your name" value="${esc(draft.creatorName)}" />
            <input class="field" id="dTitle" maxlength="40" placeholder="Quiz title (optional)" value="${esc(draft.title)}" />
          </div>
          <div class="avatar-row">${AVATARS.map(a => `<button class="av-btn ${draft.creatorAvatar === a.e ? 'active' : ''}" data-cav="${a.e}"><span class="emo">${a.e}</span><span>${a.l}</span></button>`).join('')}</div>
        `}

        ${!isCouple && draft.subMode === 'selected' ? `
          <span class="lbl">Invited Friends (${draft.invitedNames.length})</span>
          <div class="flex-row">
            <input class="field" id="inpInvite" maxlength="20" placeholder="Add friend's name..." />
            <button class="btn btn-gold" id="btnAddInvite" style="width:auto;padding:0 16px;flex-shrink:0">+ Add</button>
          </div>
          <div class="chip-list">
            ${draft.invitedNames.map((n, i) => `<span class="chip gold">${esc(n)} <button data-rm-inv="${i}" aria-label="Remove">×</button></span>`).join('') || '<span class="muted">No friends added yet.</span>'}
          </div>
        ` : ''}

        <span class="lbl">🎁 Winning Prize (Unlocks in the Gift Box!)</span>
        <input class="field" id="dPrize" maxlength="80" value="${esc(draft.prize)}" placeholder="e.g. Kiss + Movie Date 💋" />
        <div class="sugg-scroll" style="margin-top:8px">
          ${prizes.map(p => `<button class="sugg-pill ${isCouple ? 'rose' : ''}" data-prize="${esc(p)}">${esc(p)}</button>`).join('')}
        </div>

        <span class="lbl">🔐 4-Digit Creator PIN (For Live Scores)</span>
        <input class="field" id="dPin" maxlength="4" inputmode="numeric" value="${esc(draft.creatorPin)}" style="letter-spacing:0.25em;font-weight:800;text-align:center" />

        <button class="btn ${isCouple ? 'btn-rose' : 'btn-gold'}" id="btnStartWizard" style="margin-top:16px">✨ Start Picking 10 Answers →</button>
      </div>
    `;

    $('createForm').querySelectorAll('[data-sub]').forEach(b => b.addEventListener('click', () => {
      draft.subMode = b.dataset.sub; audio.sfx('tap'); renderSetupStep();
    }));
    $('createForm').querySelectorAll('[data-cav]').forEach(b => b.addEventListener('click', () => {
      draft.creatorAvatar = b.dataset.cav; audio.sfx('tap'); renderSetupStep();
    }));
    $('createForm').querySelectorAll('[data-pav]').forEach(b => b.addEventListener('click', () => {
      draft.partnerAvatar = b.dataset.pav; audio.sfx('tap'); renderSetupStep();
    }));
    const bindInput = (id, fn) => { const el = $(id); if (el) el.addEventListener('input', (e) => fn(e.target.value)); };
    bindInput('dCreator', v => { draft.creatorName = v; if (isCouple && norm(v) === norm(draft.partnerName) && v.trim()) renderBuilderSoon(); });
    bindInput('dPartner', v => { draft.partnerName = v; if (isCouple && norm(v) === norm(draft.creatorName) && v.trim()) renderBuilderSoon(); });
    bindInput('dTitle', v => draft.title = v);
    bindInput('dPrize', v => draft.prize = v);
    bindInput('dPin', v => draft.creatorPin = v.replace(/\D/g, '').slice(0, 4));

    const addInvBtn = $('btnAddInvite');
    if (addInvBtn) {
      const doAdd = () => {
        const val = $('inpInvite').value.trim().slice(0, 20);
        if (!val) return;
        if (draft.invitedNames.some(n => norm(n) === norm(val))) { toast('Already added!'); return; }
        draft.invitedNames.push(val);
        audio.sfx('tap'); renderSetupStep();
      };
      addInvBtn.addEventListener('click', doAdd);
      $('inpInvite').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); doAdd(); } });
    }
    $('createForm').querySelectorAll('[data-rm-inv]').forEach(b => b.addEventListener('click', () => {
      draft.invitedNames.splice(Number(b.dataset.rmInv), 1); renderSetupStep();
    }));
    $('createForm').querySelectorAll('[data-prize]').forEach(b => b.addEventListener('click', () => {
      draft.prize = b.dataset.prize; $('dPrize').value = draft.prize; audio.sfx('tap');
    }));
    $('btnStartWizard').addEventListener('click', () => {
      if (isCouple && draft.creatorName.trim() && draft.partnerName.trim() && norm(draft.creatorName) === norm(draft.partnerName)) {
        return toast('⚠️ Both names are identical! Please change one 💕');
      }
      if (!isCouple && draft.subMode === 'selected' && draft.invitedNames.length < 1) {
        return toast('Add at least 1 friend name first!');
      }
      audio.sfx('tap');
      wizStep = 0; editOpen = false;
      renderWizardQuestion(0);
    });
  }

  function renderWizardQuestion(qi) {
    const isCouple = draft.type === 'couple';
    const q = draft.questions[qi];
    const total = draft.questions.length; // always 10
    const pct = Math.round(((qi) / total) * 100);
    $('stickyCreateBar').classList.add('hidden');
    $('createHeader').innerHTML = '';

    $('createForm').innerHTML = `
      <div class="card ${isCouple ? 'couple-accent' : ''}">
        <div class="wiz-top">
          <button class="wiz-btn" id="btnWizPrev">← ${qi === 0 ? 'Setup' : 'Prev'}</button>
          <span class="wiz-counter ${isCouple ? 'rose' : ''}">Q${qi + 1} / ${total}</span>
          <button class="wiz-btn" id="btnWizSwap">↻ Swap</button>
        </div>
        <div class="prog-bar"><div class="prog-fill" style="width:${pct}%"></div></div>

        <div class="play-q">${esc(q.q)}</div>
        <div class="muted" style="text-align:center;margin-top:6px">
          ${isCouple ? (draft.subMode === 'same' ? 'Tap your choice — auto-advances! 💕' : 'Tap your secret right answer — auto-advances!') : 'Tap your correct answer — auto-advances! ⚡'}
        </div>

        <div class="tot-grid">
          <span class="tot-vs">OR</span>
          ${q.opts.map((o, oi) => `
            <div class="tot-card ${q.ans === oi ? `picked ${isCouple ? 'rose' : ''}` : ''}" data-pick-wiz="${oi}" style="background:${o.bg || (oi === 0 ? 'linear-gradient(155deg,#ff5c82,#6b1535)' : 'linear-gradient(155deg,#38bdf8,#1e3a8a)')}">
              ${q.ans === oi ? `<span class="tot-check">✓</span>` : ''}
              <label class="tot-cam" title="Upload custom photo" data-stop-prop="1">
                📷
                <input type="file" accept="image/*" data-oimg="${qi}:${oi}" style="display:none" />
              </label>
              ${o.img
                ? `<img class="tot-art-photo" src="${o.img}" alt="${esc(o.text)}" />`
                : `<div class="tot-art-ring">${o.sticker || '✨'}</div>`
              }
              <div class="tot-label">${esc(o.text || `Option ${oi + 1}`)}</div>
            </div>
          `).join('')}
        </div>

        <div class="wiz-dots">
          ${draft.questions.map((dq, di) => `<span class="wiz-dot ${di === qi ? `cur ${isCouple ? 'rose' : ''}` : (dq.ans >= 0 ? 'done' : '')}"></span>`).join('')}
        </div>

        <div style="text-align:center;margin-top:12px">
          <button class="wiz-btn" id="btnToggleEdit">${editOpen ? '✕ Close Edit' : '✏️ Edit Text / Sticker'}</button>
        </div>

        ${editOpen ? `
          <div class="edit-drawer">
            <input class="field" id="edQ" maxlength="140" value="${esc(q.q)}" placeholder="Question text" style="min-height:40px;font-size:13.5px" />
            ${q.opts.map((o, oi) => `
              <div class="flex-row">
                <button class="sticker-btn" data-stk="${qi}:${oi}" title="Change sticker">${o.sticker || '✨'}</button>
                <input class="field" data-ed-o="${oi}" maxlength="40" value="${esc(o.text)}" style="min-height:40px;font-size:13px" />
              </div>
            `).join('')}
            <input class="field" id="edHint" maxlength="80" value="${esc(q.hint)}" placeholder="💡 Optional hint" style="min-height:38px;font-size:12.5px" />
          </div>
        ` : ''}
      </div>
    `;

    $('btnWizPrev').addEventListener('click', () => {
      audio.sfx('tap'); editOpen = false;
      wizStep = qi === 0 ? 'setup' : qi - 1;
      renderBuilder();
    });

    $('btnWizSwap').addEventListener('click', () => {
      const extras = window.QUIZ_SUGGESTIONS[isCouple ? 'extrasCouple' : 'extrasFriends'];
      const src = extras[extraSwapIdx % extras.length];
      extraSwapIdx++;
      draft.questions[qi] = {
        q: src.q, hint: src.hint || '', ans: -1,
        opts: src.opts.map(o => ({ ...o, img: '' }))
      };
      audio.sfx('tap'); toast('Swapped! ↻');
      renderWizardQuestion(qi);
    });

    $('btnToggleEdit').addEventListener('click', () => {
      editOpen = !editOpen; renderWizardQuestion(qi);
    });

    // Prevent photo upload click from triggering card selection
    $('createForm').querySelectorAll('[data-stop-prop]').forEach(el => {
      el.addEventListener('click', (e) => e.stopPropagation());
    });
    $('createForm').querySelectorAll('[data-oimg]').forEach(inp => inp.addEventListener('change', async (e) => {
      e.stopPropagation();
      const file = inp.files?.[0]; if (!file) return;
      try {
        const dataUrl = await compressImage(file);
        const [qIdx, oIdx] = inp.dataset.oimg.split(':').map(Number);
        draft.questions[qIdx].opts[oIdx].img = dataUrl;
        toast('Photo added! 📸'); renderWizardQuestion(qi);
      } catch { toast('Could not process photo'); }
    }));

    // Optional text/sticker edit bindings
    if (editOpen) {
      $('edQ').addEventListener('input', (e) => { draft.questions[qi].q = e.target.value; });
      $('edHint').addEventListener('input', (e) => { draft.questions[qi].hint = e.target.value; });
      $('createForm').querySelectorAll('[data-ed-o]').forEach(el => el.addEventListener('input', () => {
        draft.questions[qi].opts[Number(el.dataset.edO)].text = el.value;
      }));
      $('createForm').querySelectorAll('[data-stk]').forEach(b => b.addEventListener('click', () => {
        const [qIdx, oIdx] = b.dataset.stk.split(':').map(Number);
        stickerTarget = { qi: qIdx, oi: oIdx }; openStickerDrawer();
      }));
    }

    // MAIN MAGIC: Tap 1 of the 2 visual cards -> AUTO-ADVANCES (and auto-publishes after Q10!)
    $('createForm').querySelectorAll('[data-pick-wiz]').forEach(card => {
      card.addEventListener('click', () => {
        if (wizAdvancing) return;
        const oi = Number(card.dataset.pickWiz);
        q.ans = oi;
        card.classList.add('picked', ...(isCouple ? ['rose'] : []));
        audio.sfx('tap'); vibe(18);
        wizAdvancing = true;
        setTimeout(() => {
          wizAdvancing = false;
          editOpen = false;
          if (qi + 1 < total) {
            wizStep = qi + 1;
            renderWizardQuestion(wizStep);
          } else {
            publishDraftQuiz();
          }
        }, 300);
      });
    });
  }

  let reTimer = null;
  const renderBuilderSoon = () => { clearTimeout(reTimer); reTimer = setTimeout(() => {
    const f = document.activeElement?.id;
    renderSetupStep();
    if (f && $(f)) { $(f).focus(); const len = $(f).value.length; $(f).setSelectionRange?.(len, len); }
  }, 220); };

  function openStickerDrawer() {
    $('stickerGrid').innerHTML = window.QUIZ_SUGGESTIONS.stickers.map(s => `<button class="sticker-cell" data-pick-stk="${s}">${s}</button>`).join('');
    $('stickerGrid').querySelectorAll('[data-pick-stk]').forEach(b => b.addEventListener('click', () => {
      if (stickerTarget) {
        draft.questions[stickerTarget.qi].opts[stickerTarget.oi].sticker = b.dataset.pickStk;
        audio.sfx('tap');
        $('stickerDrawer').classList.add('hidden');
        renderWizardQuestion(stickerTarget.qi);
      }
    }));
    $('stickerDrawer').classList.remove('hidden');
  }
  $('btnCloseSticker').addEventListener('click', () => $('stickerDrawer').classList.add('hidden'));

  async function publishDraftQuiz() {
    if (!draft) return;
    // Default any unanswered question safely to 0
    draft.questions.forEach(q => { if (q.ans < 0) q.ans = 0; });
    const hasCustomPhotos = draft.questions.some(q => q.opts?.some(o => o.img));

    // Try saving to API first (for bonus server sync), but ALWAYS build a zero-DB forever-link!
    let data = null;
    try {
      const res = await fetch('/api/quizzes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft)
      });
      const parsed = await readApiJson(res);
      if (res.ok && parsed.ok) data = parsed;
    } catch {}

    const code = data?.code || genLocalCode();
    const creatorPin = data?.creatorPin || draft.creatorPin || String(Math.floor(1000 + Math.random() * 9000));
    const urlToken = encodeQuizForUrl(draft, code);
    const localQuizObj = decodeQuizFromUrl(urlToken);

    const sharePayload = {
      ok: true,
      code,
      creatorPin,
      urlToken: data ? '' : urlToken,
      hasCustomPhotos,
      quiz: data?.quiz || localQuizObj,
      embeddedQuiz: data ? null : localQuizObj,
      savedOnline: !!data
    };

    myQuizzes.unshift({
      code,
      pin: creatorPin,
      title: sharePayload.quiz.title,
      type: sharePayload.quiz.type,
      urlToken: sharePayload.urlToken
    });
    saveMyQuizzes();
    audio.sfx('victory'); popConfetti(64, draft.type === 'couple');
    showShareScreen(sharePayload);
  }
  $('btnPublishQuiz').addEventListener('click', publishDraftQuiz);

  // =========================================================================
  // SHARE SCREEN
  // =========================================================================
  function showShareScreen(data) {
    const isCloud = !!data.savedOnline;
    const shareUrl = buildQuizShareUrl(data.code, isCloud ? '' : (data.urlToken || ''));
    const isCouple = data.quiz.type === 'couple';
    $('shareCard').className = `card ${isCouple ? 'couple-accent' : ''}`;
    $('shareCard').innerHTML = `
      <div style="text-align:center">
        <span class="eyebrow ${isCouple ? 'rose' : ''}">${isCloud ? '🎉 Quiz Ready · Saved to Cloud DB!' : '🎉 Quiz Ready · Forever Link!'}</span>
        <h1 style="font-size:26px;margin-top:8px">${esc(data.quiz.title)}</h1>
        <p class="muted" style="margin-top:4px">${isCloud ? `Share this short link! Every ${isCouple ? 'partner' : 'friend'} score syncs live to your dashboard 🔥` : `Send this link to your ${isCouple ? 'partner' : 'friends'}! It opens on any phone & never expires.`}</p>
      </div>
      <div class="share-link-box" style="margin-top:14px">${esc(shareUrl)}</div>
      <div class="muted" style="margin-top:6px;text-align:center;font-size:11.5px">
        ${isCloud
          ? '☁️ Live leaderboard, custom photos &amp; anti-cheat answers active across all phones!'
          : (data.hasCustomPhotos ? '⚠️ Custom photos are not embedded inside offline links — stickers &amp; text will always show!' : '📸 Offline-safe link! Friends can send a screenshot of their final score card.')}
      </div>
      <div class="card" style="margin-top:10px;padding:12px;text-align:center;background:rgba(255,255,255,0.06)">
        <div class="muted">🔐 Creator PIN (Save this to view live scores!)</div>
        <div style="font-family:'Space Grotesk',sans-serif;font-size:28px;font-weight:800;letter-spacing:0.25em;color:var(--gold);margin-top:2px">${esc(data.creatorPin)}</div>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;margin-top:14px">
        <button class="btn ${isCouple ? 'btn-rose' : 'btn-gold'}" id="btnCopyShare">📋 ${isCloud ? 'Copy Quiz Link' : 'Copy Forever Link'}</button>
        <a class="btn btn-mint" id="btnWaShare" target="_blank" rel="noopener" style="text-decoration:none">💬 Share on WhatsApp</a>
        <button class="btn btn-soft" id="btnPreviewPlay">▶ Test Play Quiz</button>
        <button class="btn btn-soft" id="btnOpenDashNow">👑 Live Scoreboard (${esc(data.code)})</button>
      </div>
    `;
    $('btnCopyShare').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(shareUrl); toast(isCloud ? 'Quiz link copied! Share it now 🔥' : 'Forever link copied! Share it now 🔥'); audio.sfx('tap'); }
      catch { toast(shareUrl); }
    });
    const waText = isCouple
      ? `Hey! I made a cute Couple Quiz for us ❤️\nLet's see our match score + unlock the gift prize 💋🎁\n${shareUrl}`
      : `I just made a fun Friends Quiz! Think you know me best? 😂🔥\n${shareUrl}`;
    $('btnWaShare').href = `https://wa.me/?text=${encodeURIComponent(waText)}`;
    $('btnPreviewPlay').addEventListener('click', () => loadQuizToPlay(data.code, data.embeddedQuiz || decodeQuizFromUrl(data.urlToken)));
    $('btnOpenDashNow').addEventListener('click', () => openResultsDashboard(data.code, data.creatorPin, data.urlToken));
    show('shareScreen');
  }

  // =========================================================================
  // PLAY QUIZ FLOW (?quiz=CODE&d=TOKEN)
  // =========================================================================
  let playCtx = null;

  async function loadQuizToPlay(code, embeddedQuiz = null) {
    let q = null;
    let standalone = false;
    try {
      const res = await fetch(`/api/quizzes/${encodeURIComponent(code)}`);
      const data = await readApiJson(res);
      if (res.ok && data.ok) {
        q = data.quiz;
      }
    } catch {}

    if (!q && embeddedQuiz) {
      q = embeddedQuiz;
      standalone = true;
    }

    if (!q) {
      toast('Quiz link is invalid or expired!');
      return show('homeScreen');
    }

    playCtx = {
      quiz: q,
      embeddedQuiz,
      standalone,
      playerName: '',
      idx: 0,
      answers: [],
      hintShown: false
    };
    setBackdrop(q.type === 'couple' ? 'couple' : 'friends');
    renderPlayGate();
    show('playScreen');
    audio.startMusic('quiz');
  }

  function renderPlayGate() {
    const q = playCtx.quiz;
    const isCouple = q.type === 'couple';
    const known = myQuizzes.find(m => m.code === q.code);
    $('playCard').className = `card ${isCouple ? 'couple-accent' : ''}`;
    $('playCard').innerHTML = `
      <div style="text-align:center">
        <span class="eyebrow ${isCouple ? 'rose' : ''}">${isCouple ? (q.subMode === 'same' ? '💕 Couple Same Vibe' : '🧠 Know Me Challenge') : (q.subMode === 'selected' ? '🔒 Invite-Only Squad' : '👥 Open Friends Quiz')}</span>
        <h1 style="font-size:26px;margin-top:8px">${esc(q.title)}</h1>
        <p class="muted" style="margin-top:4px">${q.questions.length} questions · By <strong>${esc(q.creatorAvatar || '👦')} ${esc(q.creatorName)}</strong></p>
        <div class="chip ${isCouple ? 'rose' : 'gold'}" style="margin-top:10px">🎁 Prize: ${esc(q.prize)}</div>
      </div>

      <span class="lbl" style="margin-top:16px">Pick Your Avatar (Boy / Girl)</span>
      <div class="avatar-row" id="playAvatarRow">
        ${AVATARS.map((a, i) => `<button class="av-btn ${isCouple ? 'rose' : ''} ${i === (isCouple ? 1 : 0) ? 'active' : ''}" data-join-av="${a.e}"><span class="emo">${a.e}</span><span>${a.l}</span></button>`).join('')}
      </div>

      <span class="lbl" style="margin-top:12px">Enter Your Name</span>
      <input class="field" id="inpJoinName" maxlength="24" placeholder="${isCouple ? "Enter partner's name" : 'Your name'}" />
      <div id="gateErr"></div>
      <button class="btn ${isCouple ? 'btn-rose' : 'btn-gold'}" id="btnStartPlay" style="margin-top:10px">▶ Start Quiz</button>

      ${q.leaderboard?.length ? `
        <div style="margin-top:16px">
          <span class="lbl">🏆 Live Leaderboard (${q.leaderboard.length})</span>
          <div class="lb-list">
            ${q.leaderboard.slice(0, 5).map((r, i) => `
              <div class="lb-row ${i === 0 ? 'top' : ''}">
                <span>${i === 0 ? '👑' : i + 1 + '.'} ${esc(r.playerAvatar || '🧑')} ${esc(r.playerName)}</span>
                <span class="lb-score">${r.score}/${r.total} (${r.pct}%)</span>
              </div>`).join('')}
          </div>
        </div>
      ` : ''}

      <button class="btn btn-soft" id="btnCreatorView" style="margin-top:12px">🔐 Creator Results Dashboard</button>
    `;

    let chosenAv = isCouple ? '👧' : '👦';
    $('playAvatarRow').querySelectorAll('[data-join-av]').forEach(b => b.addEventListener('click', () => {
      chosenAv = b.dataset.joinAv;
      $('playAvatarRow').querySelectorAll('[data-join-av]').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      audio.sfx('tap');
    }));

    $('btnStartPlay').addEventListener('click', async () => {
      const name = $('inpJoinName').value.trim();
      let result = null;
      if (!playCtx.standalone) {
        try {
          const res = await fetch(`/api/quizzes/${q.code}/check`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name })
          });
          const data = await readApiJson(res);
          if (res.status !== 404) {
            result = (res.ok && data.ok) ? data : { ok: false, error: data.error || 'Cannot join quiz.' };
          } else if (playCtx.embeddedQuiz) {
            playCtx.standalone = true;
          } else {
            result = { ok: false, error: data.error || 'Quiz expired!' };
          }
        } catch {
          if (playCtx.embeddedQuiz) playCtx.standalone = true;
          else result = { ok: false, error: 'Network error — please retry!' };
        }
      }
      if (!result) {
        result = localValidateJoin(playCtx.embeddedQuiz || q, name);
      }
      if (!result.ok) {
        $('gateErr').innerHTML = `<div class="warn-banner">${esc(result.error)}</div>`;
        audio.sfx('wrong'); return;
      }
      playCtx.playerName = result.name;
      playCtx.playerAvatar = chosenAv;
      playCtx.liveScore = 0;
      playCtx.idx = 0; playCtx.answers = []; playCtx.hintShown = false;
      audio.sfx('tap');
      renderPlayQuestion();
    });

    $('btnCreatorView').addEventListener('click', () => {
      if (known?.pin) return openResultsDashboard(q.code, known.pin, known.urlToken);
      const pin = prompt('Enter your 4-digit Creator PIN:');
      if (pin) openResultsDashboard(q.code, pin.trim());
    });
  }

  function renderPlayQuestion() {
    const { quiz, idx } = playCtx;
    const isCouple = quiz.type === 'couple';
    const item = quiz.questions[idx];
    const pct = Math.round((idx / quiz.questions.length) * 100);
    playCtx.hintShown = false;

    $('playCard').innerHTML = `
      <div class="wiz-top">
        <span class="wiz-counter ${isCouple ? 'rose' : ''}">Q${idx + 1} / ${quiz.questions.length}</span>
        <span class="chip ${isCouple ? 'rose' : 'gold'}" style="font-size:11px">⭐ ${playCtx.liveScore}/${idx}</span>
        <span class="muted">${esc(playCtx.playerAvatar || '🧑')} ${esc(playCtx.playerName)}</span>
      </div>
      <div class="prog-bar"><div class="prog-fill" style="width:${pct}%"></div></div>
      <div class="play-q">${esc(item.q)}</div>
      <div id="hintBox" class="muted" style="text-align:center;margin-top:6px;min-height:16px"></div>
      <div class="tot-grid" id="playTotGrid">
        <span class="tot-vs">OR</span>
        ${item.opts.slice(0, 2).map((o, oi) => `
          <button class="tot-card" data-pick-ans="${oi}" style="background:${o.bg || (oi === 0 ? 'linear-gradient(155deg,#ff5c82,#6b1535)' : 'linear-gradient(155deg,#38bdf8,#1e3a8a)')}">
            ${o.img
              ? `<img class="tot-art-photo" src="${o.img}" alt="${esc(o.text)}" />`
              : `<div class="tot-art-ring">${o.sticker || '✨'}</div>`
            }
            <div class="tot-label">${esc(o.text)}</div>
          </button>
        `).join('')}
      </div>
      <div id="fbSlot"></div>
      <div class="wiz-dots">
        ${quiz.questions.map((_, di) => `<span class="wiz-dot ${di === idx ? `cur ${isCouple ? 'rose' : ''}` : (di < idx ? 'done' : '')}"></span>`).join('')}
      </div>
      ${item.hint ? `<button class="btn btn-soft" id="btnShowHint" style="margin-top:12px">💡 Show Hint</button>` : ''}
    `;

    if ($('btnShowHint')) {
      $('btnShowHint').addEventListener('click', () => {
        $('hintBox').textContent = `💡 Hint: ${item.hint}`;
        $('btnShowHint').classList.add('hidden');
        audio.sfx('tap');
      });
    }

    let locked = false;
    $('playCard').querySelectorAll('[data-pick-ans]').forEach(btn => btn.addEventListener('click', async () => {
      if (locked) return;
      locked = true; // Instantly LOCKED — cannot change answer!
      const oi = Number(btn.dataset.pickAns);
      playCtx.answers[idx] = oi;
      if ($('btnShowHint')) $('btnShowHint').classList.add('hidden');

      let verdict = null;
      if (!playCtx.standalone) {
        try {
          const res = await fetch(`/api/quizzes/${quiz.code}/answer`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ qi: idx, picked: oi })
          });
          const data = await readApiJson(res);
          if (res.ok && typeof data.correct === 'number') verdict = data;
          else if (res.status === 404 && playCtx.embeddedQuiz) playCtx.standalone = true;
        } catch {
          if (playCtx.embeddedQuiz) playCtx.standalone = true;
        }
      }
      if (!verdict) {
        const eq = (playCtx.embeddedQuiz || quiz).questions[idx];
        const correct = Number.isInteger(eq?.ans) ? eq.ans : 0;
        verdict = {
          ok: oi === correct,
          correct,
          correctText: eq?.opts?.[correct]?.text || ''
        };
      }

      const allBtns = $('playCard').querySelectorAll('[data-pick-ans]');
      allBtns.forEach((b, bi) => {
        b.disabled = true;
        if (bi === verdict.correct) b.classList.add('is-right');
        else if (bi === oi && !verdict.ok) b.classList.add('is-wrong');
        else b.classList.add('dimmed');
      });

      if (verdict.ok) {
        playCtx.liveScore++;
        audio.sfx('correct', Math.min(5, playCtx.liveScore));
        vibe(20);
        popConfetti(26, isCouple);
        $('fbSlot').innerHTML = `<div class="fb-banner right">${isCouple ? '💖 SAME VIBE! Matched!' : '✅ CORRECT! Nailed it!'}</div>`;
      } else {
        audio.sfx('wrong');
        vibe(45);
        $('fbSlot').innerHTML = `<div class="fb-banner wrong">❌ Locked! It was “${esc(verdict.correctText)}”</div>`;
      }

      const goNext = () => {
        if (playCtx.idx !== idx) return;
        playCtx.idx++;
        if (playCtx.idx < quiz.questions.length) renderPlayQuestion();
        else submitQuizAttempt();
      };
      setTimeout(goNext, 1100);
    }));
  }

  async function submitQuizAttempt() {
    const { quiz, embeddedQuiz, playerName, playerAvatar, answers } = playCtx;
    if (!playCtx.standalone) {
      try {
        const res = await fetch(`/api/quizzes/${quiz.code}/submit`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ playerName, playerAvatar, answers })
        });
        const data = await readApiJson(res);
        if (res.ok && data.ok) {
          renderEndResult(data);
          return;
        }
        if (res.status !== 404 && !embeddedQuiz) {
          toast(data.error || 'Submit failed');
          return;
        }
      } catch {
        if (!embeddedQuiz) { toast('Network error — please retry'); return; }
      }
    }

    // Zero-DB local scoring fallback (never loses player's result!)
    const srcQuiz = embeddedQuiz || quiz;
    let score = 0;
    const details = srcQuiz.questions.map((q, i) => {
      const picked = Number.isInteger(answers[i]) ? answers[i] : -1;
      const correct = Number.isInteger(q.ans) ? q.ans : 0;
      const ok = picked === correct;
      if (ok) score++;
      return {
        q: q.q,
        picked,
        correct,
        ok,
        pickedText: q.opts?.[picked]?.text || '',
        correctText: q.opts?.[correct]?.text || ''
      };
    });
    const total = srcQuiz.questions.length;
    const pct = Math.round((score / total) * 100);
    const existing = loadLocalSubs(srcQuiz.code);
    const prevCount = existing.filter(s => norm(s.playerName) === norm(playerName)).length;
    const submission = {
      playerName,
      playerAvatar,
      score,
      total,
      pct,
      ts: Date.now(),
      attemptNo: prevCount + 1,
      details
    };
    existing.push(submission);
    saveLocalSubs(srcQuiz.code, existing);

    renderEndResult({
      ok: true,
      offlineMode: true,
      isFirstAttempt: prevCount === 0,
      attempt: submission,
      prize: localPickPrizeForScore(srcQuiz, pct),
      leaderboard: localBuildLeaderboard(srcQuiz.code)
    });
  }

  function getScoreMood(pct, isCouple) {
    if (pct >= 90) return { cls: 'champion', icon: '🏆', reaction: '🥳', headline: isCouple ? 'SOULMATE CHAMPION!' : 'ABSOLUTE LEGEND!', sub: 'Unstoppable perfection!', confetti: 110, sfx: 'victory' };
    if (pct >= 70) return { cls: 'winner',   icon: '🎉', reaction: '🤩', headline: isCouple ? 'POWER COUPLE WIN!' : 'HUGE WIN! REAL ONE!', sub: 'You know them SO well!', confetti: 80, sfx: 'match' };
    if (pct >= 40) return { cls: 'decent',   icon: '✨', reaction: '😅', headline: isCouple ? 'CUTE, ALMOST THERE!' : 'NOT BAD! CLOSE ONE!', sub: 'A little more hangout needed!', confetti: 24, sfx: 'tap' };
    return { cls: 'fail', icon: '💀', reaction: '😭', headline: isCouple ? 'OPPOSITES ATTRACT 😂' : 'CAUGHT LACKIN! OOF!', sub: isCouple ? 'Book a coffee date ASAP!' : 'Do you even know them?!', confetti: 0, sfx: 'wrong' };
  }

  function renderEndResult(data) {
    const { quiz } = playCtx;
    const isCouple = quiz.type === 'couple';
    const { attempt, prize, leaderboard, isFirstAttempt } = data;
    const mood = getScoreMood(attempt.pct, isCouple);

    audio.sfx(mood.sfx);
    if (mood.confetti > 0) popConfetti(mood.confetti, isCouple);

    $('playCard').innerHTML = `
      <div class="gift-stage">
        <span class="eyebrow ${isCouple ? 'rose' : ''}">${isFirstAttempt ? 'Official Attempt #1' : `Practice #${attempt.attemptNo} (1st score locked!)`}</span>

        <div class="mood-hero ${mood.cls}">
          <div class="mood-avatars">
            ${isCouple ? `<span class="mood-av-bubble ${mood.cls === 'champion' || mood.cls === 'winner' ? 'bounce' : ''}">${esc(quiz.creatorAvatar || '👦')}</span><span style="font-size:24px">${attempt.pct >= 70 ? '❤️' : '💔'}</span>` : ''}
            <span class="mood-av-bubble ${mood.cls === 'champion' || mood.cls === 'winner' ? 'bounce' : ''}">${esc(attempt.playerAvatar || '🧑')}</span>
            <span style="font-size:32px">${mood.reaction}</span>
          </div>
          <div style="font-family:'Space Grotesk',sans-serif;font-size:19px;font-weight:800">${mood.icon} ${mood.headline}</div>
          <div class="mood-score-big">${attempt.score}/${attempt.total}</div>
          <div style="font-size:15px;font-weight:800;opacity:0.9">${attempt.pct}% · ${mood.sub}</div>
          <div style="display:flex;gap:8px;justify-content:center;margin-top:10px">
            <span class="chip mint">✅ ${attempt.score} Right</span>
            <span class="chip rose">❌ ${attempt.total - attempt.score} Wrong</span>
          </div>
          ${data.offlineMode ? `<div style="margin-top:9px;font-size:11.5px;opacity:0.9">📸 Send a screenshot of this card to <strong>${esc(quiz.creatorName)}</strong>!</div>` : ''}
        </div>

        <div style="margin-top:12px">
          <div class="gift-emoji" id="giftBox" role="button" aria-label="Tap to open prize">🎁</div>
          <div class="muted" id="giftHint">Tap the Gift Box to unlock your ${mood.cls === 'fail' ? 'consolation' : 'winning'} prize!</div>
        </div>
        <div id="revealedPrize" class="hidden">
          <div class="coupon-card">
            <span class="eyebrow ${isCouple ? 'rose' : ''}">${esc(prize.badge)}</span>
            <div style="font-size:16px;font-weight:700;margin-top:4px">${esc(prize.title)}</div>
            <div class="prize-big">${esc(prize.reward)}</div>
            <div class="muted" style="margin-top:6px">${isCouple ? `${esc(quiz.creatorName)} & ${esc(attempt.playerName)} · Matched: ${attempt.score}/${attempt.total}` : `${esc(attempt.playerName)} · Screenshot & share! 📸`}</div>
          </div>
        </div>
      </div>

      <span class="lbl">📋 Your Answer Breakdown (${attempt.score} Right · ${attempt.total - attempt.score} Wrong)</span>
      <div style="display:flex;flex-direction:column;gap:5px;max-height:260px;overflow-y:auto;padding-right:2px">
        ${(attempt.details || []).map((d, i) => `
          <div class="detail-row ${d.ok ? 'ok' : 'bad'}" style="text-align:left">
            <div><strong>${d.ok ? '✅' : '❌'} Q${i + 1}:</strong> ${esc(d.q)}</div>
            <div class="muted" style="margin-top:2px;font-size:11.5px">
              ${d.ok
                ? `Your answer: <strong style="color:var(--mint)">${esc(d.pickedText)}</strong>`
                : `You picked: <strong style="color:#ff9cb6">${esc(d.pickedText || 'Skipped')}</strong> · Correct: <strong style="color:var(--mint)">${esc(d.correctText)}</strong>`
              }
            </div>
          </div>
        `).join('')}
      </div>

      <span class="lbl">🏆 Live Leaderboard</span>
      <div class="lb-list">
        ${leaderboard.map((r, i) => `
          <div class="lb-row ${i === 0 ? 'top' : ''}">
            <span>${i === 0 ? '👑' : i + 1 + '.'} ${esc(r.playerAvatar || '🧑')} ${esc(r.playerName)} ${r.retries > 0 ? `<small class="muted">(+${r.retries} retry)</small>` : ''}</span>
            <span class="lb-score">${r.score}/${r.total} · ${r.pct}%</span>
          </div>
        `).join('')}
      </div>

      <div class="inline-row" style="margin-top:14px">
        <button class="btn ${isCouple ? 'btn-rose' : 'btn-gold'}" id="btnPlayOwn">✨ Make Your Own Quiz</button>
        <button class="btn btn-soft" id="btnRetryPlay">↻ Retry</button>
      </div>
    `;

    $('giftBox').addEventListener('click', () => {
      $('giftBox').textContent = isCouple ? '💋' : '🏆';
      $('giftBox').classList.add('opened');
      $('giftHint').classList.add('hidden');
      $('revealedPrize').classList.remove('hidden');
      audio.sfx('match'); vibe(35); popConfetti(90, isCouple);
    });
    $('btnPlayOwn').addEventListener('click', () => startCreate(quiz.type));
    $('btnRetryPlay').addEventListener('click', () => { playCtx.idx = 0; playCtx.liveScore = 0; playCtx.answers = []; renderPlayQuestion(); });
  }

  // =========================================================================
  // CREATOR LIVE RESULTS DASHBOARD (Same Link + PIN, graceful local fallback!)
  // =========================================================================
  async function openResultsDashboard(code, pin, urlToken = '') {
    let data = null;
    try {
      const res = await fetch(`/api/quizzes/${encodeURIComponent(code)}/results?pin=${encodeURIComponent(pin)}`);
      const parsed = await readApiJson(res);
      if (res.ok && parsed.ok) data = parsed;
      else if (res.status === 403) { toast(parsed.error || 'Wrong PIN'); return; }
    } catch {}

    const mine = myQuizzes.find(m => m.code === code);
    const token = urlToken || mine?.urlToken || '';
    if (!data && token) {
      const eq = decodeQuizFromUrl(token);
      if (eq) {
        const subs = loadLocalSubs(code);
        data = {
          ok: true,
          offlineMode: true,
          code,
          title: eq.title,
          type: eq.type,
          leaderboard: localBuildLeaderboard(code),
          submissions: subs.slice().reverse()
        };
      }
    }
    if (!data) {
      toast('No synced cloud scores on this server yet — share your forever-link & ask friends for screenshots!');
      return;
    }

    const isCouple = data.type === 'couple';
    setBackdrop(isCouple ? 'couple' : 'friends');
    const shareUrl = buildQuizShareUrl(data.code, data.offlineMode ? token : '');
    $('resultsCard').className = `card ${isCouple ? 'couple-accent' : ''}`;
    $('resultsCard').innerHTML = `
      <span class="eyebrow ${isCouple ? 'rose' : ''}">👑 Creator Dashboard · ${esc(data.code)}</span>
      <h1 style="font-size:24px;margin-top:6px">${esc(data.title)}</h1>
      <div class="share-link-box" style="margin-top:10px">${esc(shareUrl)}</div>
      <button class="btn btn-gold" id="btnCopyDashLink" style="margin-top:8px">📋 ${data.offlineMode ? 'Copy Forever Link' : 'Copy Quiz Link'}</button>
      ${data.offlineMode ? `<div class="muted" style="margin-top:8px;text-align:center;font-size:11.5px">📱 Showing scores from this device (no cloud DB connected). Ask friends on other phones to send a screenshot of their final result card!</div>` : ''}

      <span class="lbl">🏆 Scores (${data.leaderboard.length} players)</span>
      <div class="lb-list">
        ${data.leaderboard.length ? data.leaderboard.map((r, i) => `
          <div class="lb-row ${i === 0 ? 'top' : ''}">
            <span>${i === 0 ? '👑' : i + 1 + '.'} ${esc(r.playerAvatar || '🧑')} ${esc(r.playerName)}</span>
            <span class="lb-score">${r.score}/${r.total} (${r.pct}%)</span>
          </div>
        `).join('') : '<div class="muted" style="text-align:center;padding:14px">No attempts yet — share your forever-link! 🚀</div>'}
      </div>

      ${data.submissions.length ? `
        <span class="lbl" style="margin-top:16px">📋 Detailed Answers</span>
        ${data.submissions.slice(0, 8).map(sub => `
          <div class="card" style="padding:11px;margin-top:8px;background:rgba(255,255,255,0.05)">
            <div class="flex-row" style="justify-content:space-between">
              <strong>${esc(sub.playerName)} (Attempt #${sub.attemptNo})</strong>
              <span class="chip ${sub.pct >= 70 ? 'mint' : 'rose'}">${sub.score}/${sub.total}</span>
            </div>
            ${sub.details.map(d => `<div class="detail-row ${d.ok ? 'ok' : 'bad'}">${d.ok ? '✅' : '❌'} ${esc(d.q)} — <strong>${esc(d.pickedText || 'Skipped')}</strong></div>`).join('')}
          </div>
        `).join('')}
      ` : ''}

      <button class="btn btn-soft" id="btnRefreshDash" style="margin-top:14px">↻ Refresh Scores</button>
    `;
    $('btnCopyDashLink').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(shareUrl); toast('Forever link copied!'); } catch { toast(shareUrl); }
    });
    $('btnRefreshDash').addEventListener('click', () => openResultsDashboard(code, pin, token));
    show('resultsScreen');
  }

  // =========================================================================
  // SLEIGH TURBO RUSH BONUS MINI-GAME
  // =========================================================================
  const SANTA_GIFTS = [
    { icon: '🧸', msg: 'Santa packed a Giant Teddy & Warm Hug for you!' },
    { icon: '🍫', msg: 'Hot Chocolate + Extra Marshmallows unlocked! ☕' },
    { icon: '🎟️', msg: 'Golden Sleigh Ticket! Challenge a friend to beat your score!' },
    { icon: '🌟', msg: 'Christmas Wish Star! Make a wish right now ✨' },
    { icon: '🍪', msg: 'Warm Cookies Fresh From Mrs. Claus’s Oven!' }
  ];

  function launchSleigh() {
    $('sleighOver').classList.add('hidden');
    $('sleighPrompt').style.display = 'block';
    $('sleighBest').textContent = sleighBest;
    window.SleighGame.mount($('sleighCanvas'), {
      bestScore: sleighBest,
      onScore: (score, combo, turbo, shield) => {
        $('sleighScore').textContent = score;
        $('sleighCombo').textContent = `🔥x${combo}`;
        $('sleighTurbo').style.display = turbo > 0 ? 'inline-flex' : 'none';
        $('sleighShield').style.display = shield ? 'inline-flex' : 'none';
      },
      onEnd: ({ score, best, gifts, rings }) => {
        const isRecord = score > sleighBest && score > 0;
        if (best > sleighBest) { sleighBest = best; localStorage.setItem(SLEIGH_BEST_KEY, String(sleighBest)); }
        $('sleighPrompt').style.display = 'none';
        $('slFinalScore').textContent = score;
        $('slFinalBest').textContent = sleighBest;
        $('slFinalGifts').textContent = gifts;
        $('slFinalRings').textContent = rings;

        $('slEndBadge').textContent = isRecord ? '🏆 NEW HIGH SCORE!' : '🎄 Santa’s Delivery Report';
        $('slEndTitle').textContent = isRecord ? 'North Pole Legend!' : (score >= 1500 ? 'Ho Ho Ho! Awesome Run!' : (score > 0 ? 'Santa Has a Gift!' : 'Ready For Takeoff!'));
        $('slGiftIcon').textContent = '🎁';
        $('slGiftIcon').classList.remove('opened');
        $('slGiftTap').textContent = 'Tap Gift!';
        $('slGiftMsg').classList.add('hidden');
        $('sleighOver').classList.remove('hidden');

        if (isRecord) { popConfetti(70, false); audio.sfx('victory'); }
      }
    });
  }

  $('slGiftBtn').addEventListener('click', () => {
    const gift = SANTA_GIFTS[Math.floor(Math.random() * SANTA_GIFTS.length)];
    $('slGiftIcon').textContent = gift.icon;
    $('slGiftIcon').classList.remove('opened');
    void $('slGiftIcon').offsetWidth;
    $('slGiftIcon').classList.add('opened');
    $('slGiftTap').textContent = 'Opened!';
    $('slGiftMsg').textContent = gift.msg;
    $('slGiftMsg').classList.remove('hidden');
    audio.sfx('match'); vibe(28); popConfetti(55, true);
  });

  const sc = $('sleighCanvas');
  sc.addEventListener('pointerdown', (e) => { if (activeScreen !== 'sleighScreen') return; e.preventDefault(); $('sleighPrompt').style.display = 'none'; window.SleighGame.setPressing(true); });
  window.addEventListener('pointerup', () => window.SleighGame.setPressing(false));
  window.addEventListener('pointercancel', () => window.SleighGame.setPressing(false));
  window.addEventListener('keydown', (e) => {
    if (activeScreen !== 'sleighScreen') return;
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.key === 'w') { e.preventDefault(); $('sleighPrompt').style.display = 'none'; window.SleighGame.setPressing(true); }
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.key === 'w') window.SleighGame.setPressing(false);
  });
  $('btnSleighAgain').addEventListener('click', () => { $('sleighOver').classList.add('hidden'); $('sleighPrompt').style.display = 'block'; window.SleighGame.restart(sleighBest); });
  $('btnSleighHome').addEventListener('click', () => show('homeScreen'));

  // =========================================================================
  // SANTA'S NORTH POLE VIDEO WISH
  // =========================================================================
  let currentWish = { to: 'Friend', from: 'Santa Claus', msg: '' };

  function buildWishUrl(w) {
    const p = new URLSearchParams({ wish: w.to });
    if (w.from && w.from !== 'Santa Claus') p.set('from', w.from);
    if (w.msg) p.set('msg', w.msg);
    return `${window.location.origin}/?${p.toString()}`;
  }

  function startWishMovie(w) {
    currentWish = {
      to: (w.to || 'Friend').trim().slice(0, 24) || 'Friend',
      from: (w.from || 'Santa Claus').trim().slice(0, 24) || 'Santa Claus',
      msg: (w.msg || '').trim().slice(0, 160) || `May your Christmas shine with laughter, warmth, good health, and every dream coming true!`
    };
    $('wishOverlay').classList.add('hidden');
    $('btnWishSkip').classList.remove('hidden');
    if (muted) toast('🔇 Sound is muted — tap top-right 🔊 to hear Santa!');
    $('wishCardHeading').textContent = `Merry Christmas, ${currentWish.to}!`;
    $('wishGiftIcon').textContent = '🎁';
    $('wishGiftIcon').classList.remove('opened');
    $('wishGiftTap').textContent = 'Open Gift!';
    $('wishCardLetter').classList.add('hidden');
    $('wishCardLetter').innerHTML = `
      <p>${esc(currentWish.msg)}</p>
      <div style="margin-top:8px;font-weight:800;color:var(--gold)">— With magic &amp; joy, ${esc(currentWish.from)} 🎄✨</div>
    `;
    const url = buildWishUrl(currentWish);
    $('btnWishWa').href = `https://wa.me/?text=${encodeURIComponent(`🎅 Santa flew from the North Pole with a special Christmas video wish & gift for ${currentWish.to}! Watch here:\n${url}`)}`;

    show('wishMovieScreen');
    window.SantaWish.play($('wishCanvas'), currentWish, () => {
      $('btnWishSkip').classList.add('hidden');
      $('wishOverlay').classList.remove('hidden');
      audio.sfx('victory');
      popConfetti(80, true);
    });
  }

  $('btnOpenWish').addEventListener('click', () => { audio.unlock(); audio.sfx('tap'); show('wishSetupScreen'); });
  $('btnStartWishMovie').addEventListener('click', () => {
    startWishMovie({ to: $('wishTo').value, from: $('wishFrom').value, msg: $('wishMsg').value });
  });
  $('btnShareWishLink').addEventListener('click', async () => {
    const w = { to: $('wishTo').value.trim() || 'Friend', from: $('wishFrom').value.trim(), msg: $('wishMsg').value.trim() };
    const url = buildWishUrl(w);
    try { await navigator.clipboard.writeText(url); toast('Wish link copied! Send on WhatsApp 🎅'); audio.sfx('tap'); }
    catch { toast(url); }
  });
  $('btnWishSkip').addEventListener('click', () => window.SantaWish.skipToReveal());
  $('wishGiftBtn').addEventListener('click', () => {
    $('wishGiftIcon').textContent = '🎄';
    $('wishGiftIcon').classList.remove('opened');
    void $('wishGiftIcon').offsetWidth;
    $('wishGiftIcon').classList.add('opened');
    $('wishGiftTap').textContent = 'Opened!';
    $('wishCardLetter').classList.remove('hidden');
    audio.sfx('harpGliss'); audio.sfx('fanfare'); vibe(30); popConfetti(95, true);
  });
  $('btnWishReplay').addEventListener('click', () => startWishMovie(currentWish));
  $('btnWishHome').addEventListener('click', () => { history.replaceState({}, '', window.location.pathname); show('homeScreen'); });

  // Boot: open ?quiz=CODE&d=TOKEN (or #q=TOKEN) or ?wish=NAME directly if shared link!
  const params = new URLSearchParams(window.location.search);
  const qParam = params.get('quiz');
  const hashToken = window.location.hash.startsWith('#q=') ? window.location.hash.slice(3) : '';
  const dataToken = params.get('d') || hashToken;
  const embeddedOnBoot = dataToken ? decodeQuizFromUrl(dataToken) : null;
  const wishParam = params.get('wish');
  if (qParam || embeddedOnBoot) loadQuizToPlay((qParam || embeddedOnBoot.code || 'QUIZ').toUpperCase(), embeddedOnBoot);
  else if (wishParam) startWishMovie({ to: wishParam, from: params.get('from') || '', msg: params.get('msg') || '' });
  else show('homeScreen');
})();
