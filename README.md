# 🎄 North Pole Party — Wish, Quiz Maker & Sleigh Rush

A mobile-first, responsive Christmas web app featuring **3 magical experiences** with real generated artwork, dancing Aurora Borealis effects, procedural Web Audio SFX & Jingle Bells!

## What's Inside

1. **🎅 Santa's Wish (Cinematic Video Greeting)**
   - 4-scene animated North Pole arrival with live Aurora curtains, galloping sleigh & Rudolph, **Jingle Bells** melody, Doppler fly-by, **real spoken Santa voice wish** (`speechSynthesis`), and an interactive Gift Box reveal.
   - Shareable personalized links: `/?wish=Name&from=Sender&msg=...`

2. **🎉 Play Quiz (Friends & Couple Viral Quiz Maker)**
   - **10 smart pre-built questions × 2 visual "This or That" options** (zero typing required, optional edit/swap/photo upload!).
   - **Friends Mode:** Open link OR **Selected Names** invite-only lock.
   - **Couple Mode:** Velvet roses backdrop + drifting petals, **Same Vibe** or **Know Me**, strict partner-name matching, duplicate-name guard, and animated **Gift Prize Coupon**!
   - **Instant locked right/wrong feedback**, Boy/Girl avatars, **score-based celebration moods**, `Attempt #1` leaderboard lock, **Answer Breakdown**, and **4-digit Creator PIN Dashboard**.

3. **🛷 Sleigh Turbo Rush (1-Tap Flight Arcade)**
   - Phone-scaled 60 FPS flight through aurora skies, candy-cane 3D boost rings, shooting stars, Frost Shield bubbles, anti-ceiling storm balance, and Santa's animated Gift End Card.

## Run Locally

```bash
node server.js
```

Open `http://localhost:3000`. Zero `npm install` required!

## Deploy Live (Recommended: One Single Domain!)

> **Important Note about Quiz Live Scores:**
> - **Render / Railway (Recommended — 100% Full App):** Runs `node server.js` directly on **one single HTTPS URL** (e.g. `https://north-pole-quiz-party.onrender.com`) so **Santa's Wish**, **Sleigh Turbo Rush**, AND **live multi-phone Quiz sharing & scoreboards** ALL work out of the box! Use the included `render.yaml` Blueprint.
> - **Vercel (Static Frontend):** Hosts **Santa's Wish** and **Sleigh Turbo Rush** globally with instant CDN speed (`vercel.json` included). For live multi-phone quiz saving on Vercel, point API calls to your Render backend URL.

### Quick Steps (GitHub → Render / Vercel)
1. Push this repository to GitHub.
2. **Render (Full-Stack Free):** [render.com](https://render.com) → **New + → Blueprint** → select repo → Deploy!
3. **Custom Domain (Optional):** Add your domain in Render/Vercel Settings → **Domains** (HTTPS SSL is automatic).

## Verification
- All JS modules pass `node --check`
- End-to-end API verified for 10-question limit, safe CSS gradient validation, instant `/answer` check, avatars, strict Couple partner-name lock, Attempt #1 lock & Creator PIN dashboard
