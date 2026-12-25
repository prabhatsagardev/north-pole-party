/* North Pole Party — Main Controller (Hub + Festive Party Quiz + Sleigh Turbo Rush + Confetti FX) */
(() => {
  'use strict';

  const SAVE_KEY = 'north_pole_party_v1';
  const loadSave = () => {
    try {
      const r = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
      return {
        sleighBest: r.sleighBest || 0,
        quizBest: r.quizBest || 0,
        muted: !!r.muted,
        friends: Array.isArray(r.friends) && r.friends.length >= 2 ? r.friends : ['Aarav', 'Riya', 'Kabir', 'Ananya'],
        pair: Array.isArray(r.pair) && r.pair.length === 2 ? r.pair : ['You', 'Partner']
      };
    } catch {
      return { sleighBest: 0, quizBest: 0, muted: false, friends: ['Aarav', 'Riya', 'Kabir', 'Ananya'], pair: ['You', 'Partner'] };
    }
  };
  const save = loadSave();
  const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch {} };

  const audio = window.PartyAudio;
  audio.setMuted(save.muted);

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s || '').replace(/[&<>"']/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
  const vibe = (ms = 14) => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch {} };

  // =========================================================================
  // GLOBAL CONFETTI + AMBIENT SNOW SPARKLE OVERLAY
  // =========================================================================
  const fxCanvas = $('fxCanvas');
  const fxCtx = fxCanvas.getContext('2d');
  let confetti = [];
  const bgSnow = Array.from({ length: 42 }, () => ({
    x: Math.random() * window.innerWidth, y: Math.random() * window.innerHeight,
    r: 1.2 + Math.random() * 2.5, spd: 18 + Math.random() * 34, drift: Math.random() * 6.28
  }));
  let fxTime = 0, showSnowFx = true;

  function resizeFx() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    fxCanvas.width = Math.floor(window.innerWidth * dpr);
    fxCanvas.height = Math.floor(window.innerHeight * dpr);
    fxCanvas.style.width = `${window.innerWidth}px`;
    fxCanvas.style.height = `${window.innerHeight}px`;
    fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resizeFx);
  resizeFx();

  function popConfetti(x, y, count = 42, palette = ['#ffd452', '#ff5c72', '#38e59d', '#4cc9ff', '#ffffff']) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 120 + Math.random() * 360;
      confetti.push({
        x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 160,
        rot: Math.random() * 6.28, vrot: (Math.random() - 0.5) * 14,
        w: 7 + Math.random() * 6, h: 4 + Math.random() * 4,
        color: palette[i % palette.length], life: 1.4 + Math.random() * 0.9
      });
    }
  }
  function celebrateScreen() {
    popConfetti(window.innerWidth * 0.25, window.innerHeight * 0.35, 38);
    popConfetti(window.innerWidth * 0.75, window.innerHeight * 0.35, 38);
  }

  let lastFx = 0;
  function fxLoop(ts) {
    if (!lastFx) lastFx = ts;
    const dt = Math.min(0.05, (ts - lastFx) / 1000);
    lastFx = ts; fxTime += dt;
    const W = window.innerWidth, H = window.innerHeight;
    fxCtx.clearRect(0, 0, W, H);

    if (showSnowFx) {
      fxCtx.fillStyle = 'rgba(255,255,255,0.65)';
      for (const s of bgSnow) {
        s.y += s.spd * dt; s.x += Math.sin(fxTime + s.drift) * 16 * dt;
        if (s.y > H + 8) { s.y = -8; s.x = Math.random() * W; }
        if (s.x > W + 8) s.x = -8; if (s.x < -8) s.x = W + 8;
        fxCtx.beginPath(); fxCtx.arc(s.x, s.y, s.r, 0, Math.PI * 2); fxCtx.fill();
      }
    }

    for (let i = confetti.length - 1; i >= 0; i--) {
      const c = confetti[i];
      c.x += c.vx * dt; c.y += c.vy * dt;
      c.vy += 460 * dt; c.vx *= 0.985; c.rot += c.vrot * dt; c.life -= dt;
      if (c.life <= 0) { confetti.splice(i, 1); continue; }
      fxCtx.save();
      fxCtx.globalAlpha = Math.min(1, c.life * 1.3);
      fxCtx.translate(c.x, c.y); fxCtx.rotate(c.rot);
      fxCtx.fillStyle = c.color;
      fxCtx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
      fxCtx.restore();
    }
    requestAnimationFrame(fxLoop);
  }
  requestAnimationFrame(fxLoop);

  // =========================================================================
  // NAVIGATION & SOUND TOGGLE
  // =========================================================================
  let currentScreen = 'home';

  function updateSoundBtn() {
    $('btnSound').textContent = save.muted ? '🔇 Muted' : '🔊 Sound On';
  }
  updateSoundBtn();

  $('btnSound').addEventListener('click', () => {
    save.muted = !save.muted;
    persist();
    audio.setMuted(save.muted);
    updateSoundBtn();
    if (!save.muted) audio.sfx('tap');
  });

  function showScreen(name) {
    currentScreen = name;
    stopQuizTimer();
    window.SleighGame.unmount();
    $('homeScreen').classList.toggle('hidden', name !== 'home');
    $('quizScreen').classList.toggle('hidden', name !== 'quiz');
    $('sleighScreen').classList.toggle('hidden', name !== 'sleigh');
    $('btnBackHome').classList.toggle('hidden', name === 'home');
    showSnowFx = name !== 'sleigh';

    if (name === 'home') {
      audio.startMusic('lobby');
      $('homeSleighBest').textContent = save.sleighBest;
      $('homeQuizBest').textContent = save.quizBest;
    } else if (name === 'quiz') {
      audio.startMusic('quiz');
      renderQuizTab(quizMode);
    } else if (name === 'sleigh') {
      audio.startMusic('sleigh');
      launchSleigh();
    }
  }

  $('btnBackHome').addEventListener('click', () => { audio.sfx('tap'); showScreen('home'); });
  $('openQuizCard').addEventListener('click', () => { audio.unlock(); audio.sfx('tap'); showScreen('quiz'); });
  $('openSleighCard').addEventListener('click', () => { audio.unlock(); audio.sfx('tap'); showScreen('sleigh'); });

  // =========================================================================
  // MASCOT REACTION
  // =========================================================================
  function mascotReact(mood) {
    const l = $('mascotLeft'), r = $('mascotRight');
    l.classList.remove('cheer', 'shake');
    r.classList.remove('cheer', 'shake');
    void l.offsetWidth;
    l.classList.add(mood); r.classList.add(mood);
    setTimeout(() => { l.classList.remove(mood); r.classList.remove(mood); }, 650);
  }

  // =========================================================================
  // FESTIVE PARTY QUIZ (Trivia + Friends Roast + Couple Sync!)
  // =========================================================================
  let quizMode = 'trivia'; // 'trivia' | 'roast' | 'sync'
  let qTimer = null;
  let qTimeLeft = 10;
  let qState = null;

  const shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  function stopQuizTimer() {
    if (qTimer) { clearInterval(qTimer); qTimer = null; }
  }

  document.querySelectorAll('.tab-pill[data-qmode]').forEach(btn => {
    btn.addEventListener('click', () => {
      audio.unlock(); audio.sfx('tap');
      quizMode = btn.dataset.qmode;
      renderQuizTab(quizMode);
    });
  });

  function renderQuizTab(mode) {
    stopQuizTimer();
    document.querySelectorAll('.tab-pill[data-qmode]').forEach(b => b.classList.toggle('active', b.dataset.qmode === mode));
    if (mode === 'trivia') startTrivia();
    else if (mode === 'roast') renderRoastSetup();
    else renderSyncSetup();
  }

  function setTimerVisual(sec, maxSec) {
    const frac = Math.max(0, Math.min(1, sec / maxSec));
    const circ = 2 * Math.PI * 24;
    $('ringArc').style.strokeDasharray = `${circ}`;
    $('ringArc').style.strokeDashoffset = `${circ * (1 - frac)}`;
    $('ringNum').textContent = Math.max(0, Math.ceil(sec));
    $('timerWrap').classList.toggle('urgent', sec <= 3.5);
  }

  // --- MODE 1: RAPID-FIRE TRIVIA ---
  function startTrivia() {
    qState = {
      list: shuffle(window.QUIZ_DATA.trivia).slice(0, 8),
      idx: 0, score: 0, streak: 0, fiftyUsed: false, answered: false
    };
    showTriviaQuestion();
  }

  function showTriviaQuestion() {
    stopQuizTimer();
    const q = qState.list[qState.idx];
    qState.answered = false;
    $('quizHud').style.display = 'flex';
    $('timerWrap').style.visibility = 'visible';
    $('streakBadge').textContent = `🔥 x${Math.max(1, qState.streak)}`;
    $('scorePill').textContent = `⭐ ${qState.score} · ${qState.idx + 1}/${qState.list.length}`;

    $('quizBody').innerHTML = `
      <div class="question-box">${esc(q.q)}</div>
      <div class="ans-grid">
        ${q.opts.map((opt, i) => `<button class="ans-btn c${i}" data-idx="${i}">${esc(opt)}</button>`).join('')}
      </div>
      <div class="fun-note" id="funNote"></div>
      <div class="action-row">
        <button class="btn-soft" id="btnFifty" ${qState.fiftyUsed ? 'disabled' : ''}>🎯 50/50 Lifeline</button>
        <button class="btn-big" id="btnNextQ" style="display:none">${qState.idx + 1 < qState.list.length ? 'Next Question →' : 'See Trophy 🏆'}</button>
      </div>
    `;

    qTimeLeft = 10;
    setTimerVisual(qTimeLeft, 10);
    qTimer = setInterval(() => {
      if (qState.answered) return;
      qTimeLeft -= 0.1;
      setTimerVisual(qTimeLeft, 10);
      if (Math.abs(qTimeLeft - Math.round(qTimeLeft)) < 0.06 && qTimeLeft <= 3.1 && qTimeLeft > 0.2) audio.sfx('tick');
      if (qTimeLeft <= 0) handleTriviaAnswer(-1);
    }, 100);

    $('quizBody').querySelectorAll('.ans-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        if (qState.answered) return;
        const rect = btn.getBoundingClientRect();
        handleTriviaAnswer(Number(btn.dataset.idx), rect.left + rect.width / 2, rect.top + rect.height / 2);
      });
    });

    $('btnFifty').addEventListener('click', () => {
      if (qState.fiftyUsed || qState.answered) return;
      qState.fiftyUsed = true; $('btnFifty').disabled = true; audio.sfx('tap');
      const wrongs = [0,1,2,3].filter(i => i !== q.ans);
      shuffle(wrongs).slice(0, 2).forEach(i => {
        const b = $('quizBody').querySelector(`.ans-btn[data-idx="${i}"]`);
        if (b) b.classList.add('eliminated');
      });
    });

    $('btnNextQ').addEventListener('click', () => {
      audio.sfx('tap');
      qState.idx++;
      if (qState.idx < qState.list.length) showTriviaQuestion();
      else finishTrivia();
    });
  }

  function handleTriviaAnswer(choice, cx = window.innerWidth / 2, cy = window.innerHeight / 2) {
    qState.answered = true;
    stopQuizTimer();
    const q = qState.list[qState.idx];
    const ok = choice === q.ans;

    $('quizBody').querySelectorAll('.ans-btn').forEach((btn, i) => {
      btn.disabled = true;
      if (i === q.ans) btn.classList.add('correct');
      else if (i === choice || !ok) btn.classList.add('wrong');
    });

    if (ok) {
      qState.streak++;
      const gain = 100 * Math.min(5, qState.streak) + Math.round(qTimeLeft * 15);
      qState.score += gain;
      $('streakBadge').textContent = `🔥 x${qState.streak}`;
      $('scorePill').textContent = `⭐ ${qState.score} · ${qState.idx + 1}/${qState.list.length}`;
      $('funNote').textContent = `✅ +${gain}! ${q.fun}`;
      audio.sfx('correct', qState.streak);
      vibe(22);
      mascotReact('cheer');
      popConfetti(cx, cy, 34);
    } else {
      qState.streak = 0;
      $('streakBadge').textContent = '🔥 x1';
      $('funNote').textContent = choice === -1 ? `⏰ Time's up! ${q.fun}` : `😅 Nope! ${q.fun}`;
      audio.sfx('wrong');
      vibe(45);
      mascotReact('shake');
    }
    $('btnNextQ').style.display = 'inline-flex';
  }

  function finishTrivia() {
    if (qState.score > save.quizBest) { save.quizBest = qState.score; persist(); }
    const title = qState.score >= 2200 ? '🏆 Santa’s Genius Elf' : qState.score >= 1200 ? '✨ Holiday Quiz Star' : '🎄 Cozy Party Legend';
    audio.sfx('victory'); celebrateScreen();
    $('quizHud').style.display = 'none';
    $('quizBody').innerHTML = `
      <div class="setup-box">
        <span class="trophy-title">${title}</span>
        <div class="stat-grid">
          <div class="stat-card"><div class="k">Final Score</div><div class="v">${qState.score}</div></div>
          <div class="stat-card"><div class="k">Best Score</div><div class="v">${save.quizBest}</div></div>
        </div>
        <div class="action-row">
          <button class="btn-big" id="btnReplayTrivia">↻ Play Again</button>
          <button class="btn-soft" id="btnGoRoast">😂 Try Friends Roast</button>
        </div>
      </div>
    `;
    $('btnReplayTrivia').addEventListener('click', () => { audio.sfx('tap'); startTrivia(); });
    $('btnGoRoast').addEventListener('click', () => { audio.sfx('tap'); quizMode = 'roast'; renderQuizTab('roast'); });
  }

  // --- MODE 2: FRIENDS ROAST ("KAUN SABSE ZYADA...?") ---
  function renderRoastSetup() {
    $('quizHud').style.display = 'none';
    $('quizBody').innerHTML = `
      <div class="setup-box">
        <div class="question-box" style="width:100%; margin-bottom:4px">😂 "Kaun Sabse Zyada...?"<br><span style="font-size:15px;color:var(--muted);font-weight:500">Add 2–6 friends, vote &amp; roast!</span></div>
        <div class="chip-list" id="friendChips">
          ${save.friends.map((n, i) => `<span class="name-chip">${esc(n)} <button data-rm="${i}" aria-label="Remove">×</button></span>`).join('')}
        </div>
        <div class="input-row">
          <input class="field" id="inpFriend" maxlength="12" placeholder="Add friend name..." />
          <button class="btn-soft" id="btnAddFriend">+ Add</button>
        </div>
        <div class="action-row">
          <button class="btn-big" id="btnStartRoast" ${save.friends.length < 2 ? 'disabled' : ''}>▶ Start Roasting!</button>
        </div>
      </div>
    `;
    $('quizBody').querySelectorAll('[data-rm]').forEach(b => b.addEventListener('click', () => {
      save.friends.splice(Number(b.dataset.rm), 1); persist(); renderRoastSetup();
    }));
    const addFn = () => {
      const val = $('inpFriend').value.trim().slice(0, 12);
      if (!val || save.friends.length >= 6) return;
      save.friends.push(val); persist(); audio.sfx('tap'); renderRoastSetup();
    };
    $('btnAddFriend').addEventListener('click', addFn);
    $('inpFriend').addEventListener('keydown', (e) => { if (e.key === 'Enter') addFn(); });
    $('btnStartRoast').addEventListener('click', () => {
      audio.sfx('roast');
      qState = {
        list: shuffle(window.QUIZ_DATA.roast).slice(0, 6),
        idx: 0,
        tally: Object.fromEntries(save.friends.map(n => [n, 0]))
      };
      showRoastPrompt();
    });
  }

  function showRoastPrompt() {
    const prompt = qState.list[qState.idx];
    $('quizHud').style.display = 'flex';
    $('timerWrap').style.visibility = 'hidden';
    $('streakBadge').textContent = '😂 Roast Round';
    $('scorePill').textContent = `${qState.idx + 1}/${qState.list.length}`;

    $('quizBody').innerHTML = `
      <div class="question-box">${esc(prompt)}</div>
      <div class="ans-grid">
        ${save.friends.map((name, i) => `<button class="ans-btn c${i % 4}" data-pick="${esc(name)}">👑 ${esc(name)}</button>`).join('')}
      </div>
      <div class="fun-note" id="roastNote">Group milkar vote karo — jispe sabse zyada ungliyan, usko tap karo!</div>
    `;
    $('quizBody').querySelectorAll('[data-pick]').forEach(btn => btn.addEventListener('click', () => {
      const name = btn.dataset.pick;
      qState.tally[name] = (qState.tally[name] || 0) + 1;
      const rect = btn.getBoundingClientRect();
      popConfetti(rect.left + rect.width / 2, rect.top + rect.height / 2, 30);
      audio.sfx('roast'); vibe(25); mascotReact('cheer');
      qState.idx++;
      setTimeout(() => {
        if (qState.idx < qState.list.length) showRoastPrompt();
        else finishRoast();
      }, 480);
    }));
  }

  function finishRoast() {
    const sorted = Object.entries(qState.tally).sort((a, b) => b[1] - a[1]);
    const top = sorted[0];
    audio.sfx('victory'); celebrateScreen();
    $('quizHud').style.display = 'none';
    $('quizBody').innerHTML = `
      <div class="setup-box">
        <span class="trophy-title">👑 Certified Roast King/Queen</span>
        <div class="question-box" style="width:100%">${esc(top[0])} (${top[1]} votes) 🔥</div>
        <div class="chip-list">${sorted.map(([n, v]) => `<span class="name-chip">${esc(n)}: <strong>${v}</strong></span>`).join('')}</div>
        <div class="action-row">
          <button class="btn-big" id="btnReplayRoast">↻ Roast Again</button>
          <button class="btn-soft" id="btnGoSync">❤️ Couple Sync</button>
        </div>
      </div>
    `;
    $('btnReplayRoast').addEventListener('click', () => { audio.sfx('tap'); renderRoastSetup(); });
    $('btnGoSync').addEventListener('click', () => { audio.sfx('tap'); quizMode = 'sync'; renderQuizTab('sync'); });
  }

  // --- MODE 3: COUPLE / BESTIE SYNC ---
  function renderSyncSetup() {
    $('quizHud').style.display = 'none';
    $('quizBody').innerHTML = `
      <div class="setup-box">
        <div class="question-box" style="width:100%; margin-bottom:4px">❤️ Couple / Bestie Sync<br><span style="font-size:15px;color:var(--muted);font-weight:500">Secretly pick — match hone pe fireworks!</span></div>
        <div class="input-row">
          <input class="field" id="inpP1" maxlength="12" value="${esc(save.pair[0])}" placeholder="Partner 1" />
          <input class="field" id="inpP2" maxlength="12" value="${esc(save.pair[1])}" placeholder="Partner 2" />
        </div>
        <div class="action-row">
          <button class="btn-big" id="btnStartSync">💕 Check Our Vibe!</button>
        </div>
      </div>
    `;
    $('btnStartSync').addEventListener('click', () => {
      save.pair = [
        $('inpP1').value.trim().slice(0, 12) || 'You',
        $('inpP2').value.trim().slice(0, 12) || 'Partner'
      ];
      persist(); audio.sfx('tap');
      qState = { list: shuffle(window.QUIZ_DATA.sync).slice(0, 5), idx: 0, matches: 0, turn: 0, p1Pick: -1 };
      showSyncTurn();
    });
  }

  function showSyncTurn() {
    const q = qState.list[qState.idx];
    const who = save.pair[qState.turn];
    $('quizHud').style.display = 'flex';
    $('timerWrap').style.visibility = 'hidden';
    $('streakBadge').textContent = `❤️ ${qState.matches} Match`;
    $('scorePill').textContent = `${qState.idx + 1}/${qState.list.length}`;

    $('quizBody').innerHTML = `
      <div class="fun-note" style="margin:0 0 10px;color:#ff8fa3">🙈 ${esc(who)}'s turn — ${esc(save.pair[1 - qState.turn])} aankhein band rakho!</div>
      <div class="question-box">${esc(q.q)}</div>
      <div class="ans-grid">
        ${q.opts.map((opt, i) => `<button class="ans-btn c${i}" data-s="${i}">${esc(opt)}</button>`).join('')}
      </div>
    `;
    $('quizBody').querySelectorAll('[data-s]').forEach(btn => btn.addEventListener('click', () => {
      const pick = Number(btn.dataset.s);
      audio.sfx('tap'); vibe(18);
      if (qState.turn === 0) {
        qState.p1Pick = pick; qState.turn = 1;
        $('quizBody').innerHTML = `
          <div class="setup-box" style="padding:18px 0">
            <div class="question-box" style="width:100%">🔒 Locked in!<br><span style="font-size:16px;color:var(--muted)">Pass the phone to ${esc(save.pair[1])}</span></div>
            <button class="btn-big" id="btnReadyP2">👀 I'm ${esc(save.pair[1])} — Ready!</button>
          </div>`;
        $('btnReadyP2').addEventListener('click', () => { audio.sfx('tap'); showSyncTurn(); });
      } else {
        const matched = pick === qState.p1Pick;
        if (matched) qState.matches++;
        audio.sfx(matched ? 'match' : 'nomatch');
        if (matched) { celebrateScreen(); mascotReact('cheer'); } else mascotReact('shake');
        $('quizBody').innerHTML = `
          <div class="setup-box">
            <div class="question-box" style="width:100%">${matched ? '💖 PERFECT MATCH!' : '😂 OPPOSITE VIBES!'}</div>
            <div class="chip-list">
              <span class="name-chip">${esc(save.pair[0])}: <strong>${esc(q.opts[qState.p1Pick])}</strong></span>
              <span class="name-chip">${esc(save.pair[1])}: <strong>${esc(q.opts[pick])}</strong></span>
            </div>
            <button class="btn-big" id="btnSyncNext">${qState.idx + 1 < qState.list.length ? 'Next Question →' : 'Reveal Sync % 💕'}</button>
          </div>`;
        $('btnSyncNext').addEventListener('click', () => {
          audio.sfx('tap'); qState.idx++; qState.turn = 0;
          if (qState.idx < qState.list.length) showSyncTurn();
          else finishSync();
        });
      }
    }));
  }

  function finishSync() {
    const pct = Math.round((qState.matches / qState.list.length) * 100);
    const title = pct >= 80 ? '💞 Soulmates / Telepathic Duo' : pct >= 50 ? '✨ Cute Chaos Pair' : '☕ Needs Chai Together ASAP';
    audio.sfx('victory'); celebrateScreen();
    $('quizHud').style.display = 'none';
    $('quizBody').innerHTML = `
      <div class="setup-box">
        <span class="trophy-title">${title}</span>
        <div class="stat-grid">
          <div class="stat-card"><div class="k">Sync Score</div><div class="v">${pct}%</div></div>
          <div class="stat-card"><div class="k">Matches</div><div class="v">${qState.matches}/${qState.list.length}</div></div>
        </div>
        <div class="action-row">
          <button class="btn-big" id="btnReplaySync">↻ Try Again</button>
          <button class="btn-soft" id="btnPlaySleighFromQuiz">🛷 Play Sleigh Rush</button>
        </div>
      </div>
    `;
    $('btnReplaySync').addEventListener('click', () => { audio.sfx('tap'); renderSyncSetup(); });
    $('btnPlaySleighFromQuiz').addEventListener('click', () => { audio.sfx('tap'); showScreen('sleigh'); });
  }

  // =========================================================================
  // SLEIGH TURBO RUSH WIRING
  // =========================================================================
  function launchSleigh() {
    $('sleighOver').classList.add('hidden');
    $('sleighPrompt').style.display = 'block';
    $('sleighBest').textContent = save.sleighBest;

    window.SleighGame.mount($('sleighCanvas'), {
      bestScore: save.sleighBest,
      onScore: (score, combo, turbo, shield) => {
        $('sleighScore').textContent = score;
        $('sleighCombo').textContent = `🔥 x${combo}`;
        $('sleighTurbo').style.display = turbo > 0 ? 'inline-flex' : 'none';
        $('sleighShield').style.display = shield ? 'inline-flex' : 'none';
      },
      onEnd: ({ score, best, gifts, rings }) => {
        if (best > save.sleighBest) { save.sleighBest = best; persist(); }
        $('sleighPrompt').style.display = 'none';
        $('slFinalScore').textContent = score;
        $('slFinalBest').textContent = save.sleighBest;
        $('slFinalGifts').textContent = gifts;
        $('slFinalRings').textContent = rings;
        $('sleighOver').classList.remove('hidden');
        if (score >= best && score > 0) { celebrateScreen(); audio.sfx('victory'); }
      }
    });
  }

  const sleighEl = $('sleighCanvas');
  const startPress = (e) => {
    if (currentScreen !== 'sleigh') return;
    e.preventDefault();
    $('sleighPrompt').style.display = 'none';
    window.SleighGame.setPressing(true);
  };
  const endPress = () => window.SleighGame.setPressing(false);
  sleighEl.addEventListener('pointerdown', startPress);
  window.addEventListener('pointerup', endPress);
  window.addEventListener('pointercancel', endPress);
  window.addEventListener('keydown', (e) => {
    if (currentScreen !== 'sleigh') return;
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.key === 'w') {
      e.preventDefault();
      $('sleighPrompt').style.display = 'none';
      window.SleighGame.setPressing(true);
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.key === 'w') endPress();
  });

  $('btnSleighAgain').addEventListener('click', () => {
    $('sleighOver').classList.add('hidden');
    $('sleighPrompt').style.display = 'block';
    window.SleighGame.restart(save.sleighBest);
  });
  $('btnSleighQuiz').addEventListener('click', () => { audio.sfx('tap'); showScreen('quiz'); });

  // Boot
  $('homeSleighBest').textContent = save.sleighBest;
  $('homeQuizBest').textContent = save.quizBest;
})();
