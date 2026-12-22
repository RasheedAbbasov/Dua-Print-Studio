# Dua Print Studio

A simple, teacher-friendly web app for turning Instagram screenshots of duas (with or without translations) into **verified, crisp 8.5" × 11" (US Letter) classroom printouts**, flashcards, posters, and shareable PNG images.

## How Accuracy Works
- **No AI image redrawing:** Arabic text is never redrawn by an image diffusion model (which often distorts letters and *harakat*).
- **Pass 1 (Extraction & Translation):** Gemini Vision transcribes the Arabic with *tashkeel*, extracts any existing translation from the screenshot, and provides a clear English translation, transliteration, and classification.
- **Canonical Quran Lookup:** Recognized Quranic verses are cross-checked against the canonical Uthmani script and English translation from [AlQuran Cloud](https://alquran.cloud/api).
- **Pass 2 (Independent Double-Check):** A fresh proofreader prompt re-inspects the original screenshot to catch dot/*harakat* mistakes, translation omissions, or mismatches against the screenshot's original translation.
- **Teacher Review:** Side-by-side preview of the original screenshot and editable fields with a confidence badge before printing.

## Local Development

1. Copy `.env.example` to `.env` and fill in your secrets:
   ```bash
   cp .env.example .env
   ```
   Set at minimum:
   - `GEMINI_API_KEY`
   - `TEACHER_ACCESS_CODE` (the simple passcode your mom & teachers will use)
   - `SESSION_SECRET` (generate with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`)

2. Install dependencies and start:
   ```bash
   npm install
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:3001`

3. Run checks and tests:
   ```bash
   npm run typecheck
   npm test
   npm run build
   ```

## Deploying on Coolify (Linux VPS) behind Cloudflare

1. Create a new **Dockerfile** application in Coolify pointing to this repository.
2. Mount a **Persistent Volume** at `/app/data` so the Saved Library, SHA-256 image cache, and daily usage counters persist across redeploys.
3. Set these **Environment Variables** in Coolify:
   - `NODE_ENV=production`
   - `PORT=3001`
   - `DATA_DIR=/app/data`
   - `GEMINI_API_KEY=...`
   - `TEACHER_ACCESS_CODE=...` (min 6 chars; use something memorable & strong)
   - `SESSION_SECRET=...` (min 32 random chars)
   - `DAILY_REQUEST_CAP=50`
   - `DAILY_TOKEN_CAP=150000`
   - `MAX_PROCESS_PER_HOUR=10`
   - `TRUST_PROXY=2` (Cloudflare → Coolify proxy → app)
   - `TRUST_CLOUDFLARE=true` (when Cloudflare orange-cloud proxy is ON)
   - Optional bot protection: `TURNSTILE_SITE_KEY` & `TURNSTILE_SECRET_KEY`
4. In Cloudflare DNS: point your subdomain to your VPS IP with **SSL/TLS mode set to Full (strict)**.
5. Health check path in Coolify: `/api/health` (port `3001`).

## Printing Tips (8.5" × 11")
- Choose **Letter (8.5" × 11")** paper size.
- Set **Margins** to **None**.
- Enable **Background graphics** when printing in Full Color (or toggle **Ink-Saver B&W** for school copiers!).
- Use **PNG Image** (or **Share** on mobile) to send a crisp card directly to parents on WhatsApp, ClassDojo, or email.
