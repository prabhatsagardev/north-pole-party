/* Zero-dependency persistent Node.js API + static server for North Pole Quiz Party
 * Supports:
 * - POST /api/quizzes              Create Friends or Couple quiz -> short code + 4-digit PIN
 * - GET  /api/quizzes/:code        Load public quiz metadata + leaderboard (no secret PIN)
 * - POST /api/quizzes/:code/check  Verify if invited name is allowed (fuzzy case-insensitive)
 * - POST /api/quizzes/:code/submit Score attempt server-side, lock Attempt #1, save to disk
 * - GET  /api/quizzes/:code/results?pin=XXXX  Full Creator Dashboard with every answer!
 * - GET  /health                   Uptime health check
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = Number(process.env.PORT) || 3000;
const ROOT = __dirname;
// Vercel Blob private store when BLOB_READ_WRITE_TOKEN is connected; local file otherwise
const USE_BLOB = Boolean(process.env.BLOB_READ_WRITE_TOKEN);
let blobSdk = null;
function getBlobSdk() {
  if (!blobSdk) blobSdk = require('@vercel/blob');
  return blobSdk;
}
const DATA_DIR = process.env.VERCEL ? path.join('/tmp', 'north-pole-data') : path.join(ROOT, 'data');
const DATA_FILE = path.join(DATA_DIR, 'quizzes.json');
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_BODY_BYTES = 4 * 1024 * 1024; // 4 MB for compressed option images

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp'
};

try {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
} catch {}

let store = { quizzes: {} };
try {
  if (fs.existsSync(DATA_FILE)) {
    const raw = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    if (raw && typeof raw.quizzes === 'object') store = raw;
  }
} catch {
  store = { quizzes: {} };
}

function saveStore() {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(DATA_FILE, JSON.stringify(store, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to persist store:', err.message);
  }
}

const quizBlobPath = (code) => `quizzes/${String(code).toUpperCase()}.json`;

async function getQuizByCode(code) {
  const key = String(code || '').toUpperCase();
  if (USE_BLOB) {
    try {
      const { get: blobGet, BlobNotFoundError } = getBlobSdk();
      const result = await blobGet(quizBlobPath(key), { access: 'private', useCache: false });
      if (!result || result.statusCode !== 200 || !result.stream) return null;
      const text = await new Response(result.stream).text();
      return JSON.parse(text);
    } catch (err) {
      if (err && (err.name === 'BlobNotFoundError' || err.status === 404)) return null;
      console.error('Blob read failed:', err?.message || err);
      throw err;
    }
  }
  return store.quizzes[key] || null;
}

async function saveQuiz(quiz) {
  const key = String(quiz.code || '').toUpperCase();
  if (USE_BLOB) {
    const { put: blobPut } = getBlobSdk();
    await blobPut(quizBlobPath(key), JSON.stringify(quiz), {
      access: 'private',
      allowOverwrite: true,
      addRandomSuffix: false,
      contentType: 'application/json'
    });
    return;
  }
  store.quizzes[key] = quiz;
  saveStore();
}

async function genUniqueCode() {
  for (let i = 0; i < 12; i++) {
    let c = '';
    for (let j = 0; j < 6; j++) c += CODE_CHARS[crypto.randomInt(0, CODE_CHARS.length)];
    if (!USE_BLOB) {
      if (!store.quizzes[c]) return c;
    } else {
      const existing = await getQuizByCode(c);
      if (!existing) return c;
    }
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

const normName = (s) => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();
const cleanText = (s, max = 140) => String(s || '').trim().slice(0, max);
const safeBg = (s) => {
  const v = String(s || '').trim();
  return /^linear-gradient\([0-9deg, #a-fA-F()%.]+\)$/.test(v) ? v : '';
};
const safeImage = (src) => {
  const s = String(src || '');
  if (!s) return '';
  if (s.startsWith('data:image/jpeg;base64,') || s.startsWith('data:image/png;base64,') || s.startsWith('data:image/webp;base64,')) {
    return s.length <= 280_000 ? s : '';
  }
  return '';
};

function genCode() {
  for (let i = 0; i < 40; i++) {
    let c = '';
    for (let j = 0; j < 6; j++) c += CODE_CHARS[crypto.randomInt(0, CODE_CHARS.length)];
    if (!store.quizzes[c]) return c;
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

function genPin() {
  return String(crypto.randomInt(1000, 9999));
}

function sendJson(res, status, obj) {
  if (res.headersSent) return;
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': process.env.CORS_ORIGIN || '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  });
  res.end(JSON.stringify(obj));
}

function readJson(req) {
  // Handle Vercel / proxy environments where req.body is already pre-parsed
  if (req.body !== undefined && req.body !== null) {
    if (Buffer.isBuffer(req.body)) {
      try { return Promise.resolve(JSON.parse(req.body.toString('utf8') || '{}')); }
      catch { return Promise.reject(new Error('Invalid JSON')); }
    }
    if (typeof req.body === 'string') {
      try { return Promise.resolve(JSON.parse(req.body || '{}')); }
      catch { return Promise.reject(new Error('Invalid JSON')); }
    }
    if (typeof req.body === 'object') {
      return Promise.resolve(req.body);
    }
  }
  if (req.readableEnded) {
    return Promise.resolve({});
  }
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); }
      catch { reject(new Error('Invalid JSON')); }
    });
    req.on('error', reject);
  });
}

function buildLeaderboard(quiz) {
  // Show official Attempt #1 per normalized player name, sorted by score desc then earliest
  const byName = new Map();
  for (const sub of (quiz.submissions || [])) {
    const key = normName(sub.playerName);
    if (!byName.has(key)) byName.set(key, sub);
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
      retries: (quiz.submissions || []).filter(x => normName(x.playerName) === normName(s.playerName)).length - 1
    }));
}

function publicQuiz(quiz) {
  return {
    code: quiz.code,
    type: quiz.type, // 'friends' | 'couple'
    subMode: quiz.subMode, // friends: 'open'|'selected', couple: 'same'|'knowme'
    title: quiz.title,
    creatorName: quiz.creatorName,
    creatorAvatar: quiz.creatorAvatar || '👦',
    partnerName: quiz.partnerName || '',
    partnerAvatar: quiz.partnerAvatar || '👧',
    prize: quiz.prize || '',
    allowRetry: !!quiz.allowRetry,
    hideLeaderboard: !!quiz.hideLeaderboard,
    createdAt: quiz.createdAt,
    questions: quiz.questions.map(q => ({
      q: q.q,
      hint: q.hint || '',
      opts: q.opts.map(o => ({ text: o.text, sticker: o.sticker || '', bg: o.bg || '', accent: o.accent || '', img: o.img || '' }))
    })),
    invitedCount: quiz.invitedNames ? quiz.invitedNames.length : 0,
    totalAttempts: (quiz.submissions || []).length,
    leaderboard: quiz.hideLeaderboard ? [] : buildLeaderboard(quiz)
  };
}

function sanitizeQuizPayload(body) {
  const type = body?.type === 'couple' ? 'couple' : 'friends';
  const subMode = type === 'couple'
    ? (body?.subMode === 'knowme' ? 'knowme' : 'same')
    : (body?.subMode === 'selected' ? 'selected' : 'open');

  const creatorName = cleanText(body?.creatorName, 24) || (type === 'couple' ? 'Partner 1' : 'Host');
  const partnerName = type === 'couple' ? cleanText(body?.partnerName, 24) : '';

  if (type === 'couple' && partnerName && normName(creatorName) === normName(partnerName)) {
    throw new Error('Both names are identical! Please use slightly different names or a nickname.');
  }

  let invitedNames = [];
  if (type === 'friends' && subMode === 'selected') {
    const rawList = Array.isArray(body?.invitedNames) ? body.invitedNames : [];
    const seen = new Set();
    for (const n of rawList) {
      const cleaned = cleanText(n, 24);
      const key = normName(cleaned);
      if (cleaned && !seen.has(key)) { seen.add(key); invitedNames.push(cleaned); }
    }
    if (invitedNames.length < 1) throw new Error('Add at least 1 friend name!');
  }

  const rawQs = Array.isArray(body?.questions) ? body.questions : [];
  if (rawQs.length < 1) throw new Error('Write at least 1 question!');
  if (rawQs.length > 10) throw new Error('Maximum 10 questions allowed.');

  const questions = rawQs.map((q, idx) => {
    const qText = cleanText(q?.q, 160);
    if (!qText) throw new Error(`Question #${idx + 1} is empty!`);
    const rawOpts = Array.isArray(q?.opts) ? q.opts : [];
    const opts = rawOpts
      .map(o => ({
        text: cleanText(o?.text, 60),
        sticker: cleanText(o?.sticker, 12),
        bg: safeBg(o?.bg),
        accent: /^#[0-9a-fA-F]{3,8}$/.test(String(o?.accent || '')) ? o.accent : '',
        img: safeImage(o?.img)
      }))
      .filter(o => o.text || o.sticker || o.img)
      .slice(0, 2);
    if (opts.length !== 2) throw new Error(`Question #${idx + 1} needs exactly 2 options!`);
    const ans = Number.isInteger(q?.ans) ? Math.max(0, Math.min(opts.length - 1, q.ans)) : 0;
    return {
      q: qText,
      hint: cleanText(q?.hint, 90),
      opts,
      ans
    };
  });

  return {
    type,
    subMode,
    title: cleanText(body?.title, 60) || (type === 'couple' ? `${creatorName} & ${partnerName || 'You'} 💕` : `${creatorName}'s Squad Quiz 🎉`),
    creatorName,
    creatorAvatar: cleanText(body?.creatorAvatar, 10) || '👦',
    partnerName,
    partnerAvatar: cleanText(body?.partnerAvatar, 10) || '👧',
    invitedNames,
    prize: cleanText(body?.prize, 80) || (type === 'couple' ? 'Unlimited Kisses + Movie Date 💋🎬' : 'Squad Crown & Free Coffee ☕👑'),
    allowRetry: !!body?.allowRetry,
    hideLeaderboard: !!body?.hideLeaderboard,
    questions
  };
}

function pickPrizeForScore(quiz, pct) {
  if (quiz.type === 'couple') {
    if (pct >= 80) return { tier: 'legend', badge: '💋 Grand Couple Prize', title: 'Soulmates Unlocked!', reward: quiz.prize };
    if (pct >= 50) return { tier: 'sweet', badge: '🌹 Sweet Match Prize', title: 'Cute Chaos Pair!', reward: 'Warm Hug + Ice Cream Date 🍦🤗' };
    return { tier: 'funny', badge: '☕ Date Homework', title: 'Time for a Coffee Date!', reward: 'One Long Coffee Date & Catch-Up ☕💕' };
  }
  if (pct >= 80) return { tier: 'legend', badge: '👑 Bestie Legend', title: 'Real One Verified!', reward: quiz.prize };
  if (pct >= 50) return { tier: 'sweet', badge: '✨ Good Friend', title: 'Close Enough Crew!', reward: 'Free Snacks & Cold Drink 🥤' };
  return { tier: 'funny', badge: '😂 Fake Friend Alert', title: 'Caught Lackin!', reward: 'First Round of Snacks Is On You 😅🎉' };
}

async function handler(req, res) {
  try {
    if (req.method === 'OPTIONS') {
      return sendJson(res, 200, { ok: true });
    }

    const urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const rawPath = urlObj.searchParams.get('__path') || urlObj.pathname;
    const pathname = rawPath.length > 1 ? rawPath.replace(/\/+$/, '') : rawPath;

  // Health check
  if (pathname === '/health') {
    return sendJson(res, 200, {
      ok: true,
      storage: USE_BLOB ? 'vercel-blob' : 'local-file',
      quizzes: USE_BLOB ? undefined : Object.keys(store.quizzes).length
    });
  }

  // Create quiz
  if (req.method === 'POST' && pathname === '/api/quizzes') {
    try {
      const body = await readJson(req);
      const data = sanitizeQuizPayload(body);
      const code = await genUniqueCode();
      const creatorPin = /^\d{4}$/.test(String(body?.creatorPin || '')) ? String(body.creatorPin) : genPin();
      const quiz = {
        code,
        creatorPin,
        createdAt: Date.now(),
        submissions: [],
        ...data
      };
      await saveQuiz(quiz);
      return sendJson(res, 201, {
        ok: true,
        storage: USE_BLOB ? 'vercel-blob' : 'local-file',
        code,
        creatorPin,
        sharePath: `/?quiz=${code}`,
        quiz: publicQuiz(quiz)
      });
    } catch (err) {
      console.error('Create quiz error:', err?.message || err);
      return sendJson(res, 400, { ok: false, error: err.message || 'Could not create quiz.' });
    }
  }

  // Routes matching /api/quizzes/:code...
  const match = pathname.match(/^\/api\/quizzes\/([A-Za-z0-9]{4,8})(\/(check|answer|submit|results))?$/);
  if (match) {
    const code = match[1].toUpperCase();
    const action = match[3] || '';
    const quiz = await getQuizByCode(code);
    if (!quiz) return sendJson(res, 404, { ok: false, error: 'Quiz link is invalid or expired!' });

    if (req.method === 'GET' && !action) {
      return sendJson(res, 200, { ok: true, quiz: publicQuiz(quiz) });
    }

    if (req.method === 'POST' && action === 'check') {
      try {
        const body = await readJson(req);
        const name = cleanText(body?.name, 24);
        if (!name) return sendJson(res, 400, { ok: false, error: 'Please enter your name!' });
        const key = normName(name);
        if (quiz.type === 'friends' && quiz.subMode === 'selected') {
          const allowed = (quiz.invitedNames || []).some(n => normName(n) === key);
          if (!allowed) {
            return sendJson(res, 403, { ok: false, error: `"${name}" is not on this quiz's invite list! Check your spelling with the creator.` });
          }
        }
        if (quiz.type === 'couple') {
          if (normName(quiz.creatorName) === key) {
            return sendJson(res, 400, { ok: false, error: "That matches the creator's name! Please enter the partner's name." });
          }
          if (quiz.partnerName && normName(quiz.partnerName) !== key) {
            return sendJson(res, 403, { ok: false, error: "That name doesn't match the invited partner! Please enter the exact partner name 💕" });
          }
        }
        const prevAttempts = (quiz.submissions || []).filter(s => normName(s.playerName) === key).length;
        return sendJson(res, 200, { ok: true, name, prevAttempts, allowRetry: quiz.allowRetry });
      } catch (err) {
        return sendJson(res, 400, { ok: false, error: err.message });
      }
    }

    if (req.method === 'POST' && action === 'answer') {
      try {
        const body = await readJson(req);
        const qi = Number(body?.qi);
        const picked = Number(body?.picked);
        const q = quiz.questions[qi];
        if (!q || !Number.isInteger(picked) || picked < 0 || picked >= q.opts.length) {
          return sendJson(res, 400, { ok: false, error: 'Invalid answer payload' });
        }
        const ok = picked === q.ans;
        return sendJson(res, 200, { ok, correct: q.ans, correctText: q.opts[q.ans]?.text || '' });
      } catch (err) {
        return sendJson(res, 400, { ok: false, error: err.message });
      }
    }

    if (req.method === 'POST' && action === 'submit') {
      try {
        const body = await readJson(req);
        const name = cleanText(body?.playerName, 24);
        const playerAvatar = cleanText(body?.playerAvatar, 10) || '🧑';
        if (!name) return sendJson(res, 400, { ok: false, error: 'Your name is required!' });
        const key = normName(name);
        if (quiz.type === 'friends' && quiz.subMode === 'selected') {
          const allowed = (quiz.invitedNames || []).some(n => normName(n) === key);
          if (!allowed) return sendJson(res, 403, { ok: false, error: 'That name is not on the invite list.' });
        }
        if (quiz.type === 'couple' && quiz.partnerName && normName(quiz.partnerName) !== key) {
          return sendJson(res, 403, { ok: false, error: "That name doesn't match the invited partner." });
        }
        const answers = Array.isArray(body?.answers) ? body.answers : [];
        let score = 0;
        const details = quiz.questions.map((q, i) => {
          const picked = Number.isInteger(answers[i]) ? answers[i] : -1;
          const ok = picked === q.ans;
          if (ok) score++;
          return { q: q.q, picked, correct: q.ans, ok, pickedText: q.opts[picked]?.text || '', correctText: q.opts[q.ans]?.text || '' };
        });
        const total = quiz.questions.length;
        const pct = Math.round((score / total) * 100);
        const prevCount = (quiz.submissions || []).filter(s => normName(s.playerName) === key).length;
        const submission = {
          playerName: name,
          playerAvatar,
          score,
          total,
          pct,
          ts: Date.now(),
          attemptNo: prevCount + 1,
          details
        };
        if (!Array.isArray(quiz.submissions)) quiz.submissions = [];
        quiz.submissions.push(submission);
        await saveQuiz(quiz);

        const prize = pickPrizeForScore(quiz, pct);
        return sendJson(res, 200, {
          ok: true,
          isFirstAttempt: prevCount === 0,
          attempt: submission,
          prize,
          leaderboard: buildLeaderboard(quiz)
        });
      } catch (err) {
        return sendJson(res, 400, { ok: false, error: err.message });
      }
    }

    if (req.method === 'GET' && action === 'results') {
      const pin = String(urlObj.searchParams.get('pin') || '');
      if (pin !== quiz.creatorPin) {
        return sendJson(res, 403, { ok: false, error: 'Incorrect Creator PIN! Double-check your 4-digit PIN.' });
      }
      return sendJson(res, 200, {
        ok: true,
        code: quiz.code,
        title: quiz.title,
        type: quiz.type,
        subMode: quiz.subMode,
        creatorName: quiz.creatorName,
        partnerName: quiz.partnerName,
        invitedNames: quiz.invitedNames,
        leaderboard: buildLeaderboard(quiz),
        submissions: quiz.submissions.slice().reverse()
      });
    }
  }

  // Static files (check both __dirname and process.cwd() for serverless bundling safety)
  let rel = pathname === '/' ? '/index.html' : decodeURIComponent(pathname);
  // Protect internal data/server files
  if (rel.startsWith('/data') || rel.includes('server.js') || rel.includes('..')) {
    res.writeHead(403); return res.end('Forbidden');
  }
  const cleanRel = rel.replace(/^\/+/, '');
  let filePath = path.join(ROOT, cleanRel);
  if (!fs.existsSync(filePath)) filePath = path.join(process.cwd(), cleanRel);
  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404); return res.end('Not found');
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(content);
  });
  } catch (err) {
    console.error('Unhandled handler error:', err);
    return sendJson(res, 500, { ok: false, error: 'Internal server error' });
  }
}

module.exports = handler;

if (require.main === module) {
  const server = http.createServer(handler);
  server.listen(PORT, () => {
    console.log(`North Pole Quiz Party running at http://localhost:${PORT}`);
  });
}
