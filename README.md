# BriefReady

**Evidence-backed project briefs for freelancers and small dev teams.**

BriefReady transforms vague client requests into structured, client-ready project specifications. Instead of blindly trusting AI summaries, every **Confirmed** requirement must be backed by a verbatim source quote verified deterministically against the exact document it came from.

---

## Key Features

- **Request Analysis (`/api/analyse`)** — Server-side Google Gemini integration with Zod schema validation, PII masking (`[EMAIL_REDACTED]`, `[PHONE_REDACTED]`), prompt-injection delimiters, request timeouts, and an automatic offline rule-based fallback (which never marks fallback items as `Confirmed`).
- **Proof Check** — Deterministic quotation engine verifying verbatim wording, word boundaries, wrong-source attribution, repeated occurrences, and negation warnings (preserving the full enclosing sentence). Includes multi-source interactive highlighting across the **Original Request** and every **Client Reply**.
- **Gap Check & Start Readiness** — Fixed 10-item checklist (`Project objective`, `Target users`, `Pages/screens`, `Features`, `Content`, `Design expectations`, `Deadline`, `Budget`, `Responsibilities`, `Definition of done`) connected to live launch gates showing resolved vs. blocked areas.
- **Editable Requirements & Working Draft** — Edit descriptions, classifications, categories, quotations, and reviewer notes; add manual items (never auto-confirmed); delete incorrect extractions; edit brief sections; copy individual sections or the complete brief.
- **Clarification Engine** — Generates ranked, deduplicated client questions from contradictions, invalid evidence, missing checklist items, unclear requirements, and vague terms. Supports editing, adding custom questions, reordering, marking answered, and bulk copying.
- **Client Reply Loop (`/api/analyse-reply`)** — Paste client replies to extract proposed updates verified strictly against the reply source. Detects changed deadlines and contradictions without silently overwriting earlier statements. Includes **Accept / Reject** controls and a full **Update History** log.
- **Final 18-Section Brief & Real Exports** — Generates a consulting-grade project specification with versioning (`v1.0`, `v1.1`, ... based on content hash), completion validation (`Draft` vs. `Final`), **PDF** (`jsPDF`), **DOCX** (`docx`), and **Markdown** (`.md`) exports loaded dynamically on demand.
- **Local-First Persistence** — Saved briefs, replies, update history, and document versions persist in browser `localStorage` with schema normalization and **JSON Backup / Restore** in Settings (no database or auth required).

---

## Tech Stack

- **Frontend**: React 19, TypeScript (strict), Vite 8, Tailwind CSS v4, Lucide icons
- **Backend**: Vercel Serverless Functions (`api/health.ts`, `api/analyse.ts`, `api/analyse-reply.ts`)
- **AI**: Google Gemini API via `@google/genai` (server-side only)
- **Validation**: Zod v4
- **Exports**: `jspdf` (PDF) & `docx` (Word `.docx`), dynamically imported on demand
- **Testing**: Vitest

---

## Local Development

```bash
npm install
```

- **Frontend-only preview** (uses rule-based fallbacks when `/api/*` is unavailable):
  ```bash
  npm run dev
  ```
- **Full-stack local dev with live Gemini serverless endpoints**:
  1. Copy `.env.example` to `.env.local`
  2. Set:
     ```env
     GEMINI_API_KEY=your_api_key_here
     GEMINI_MODEL=your_supported_gemini_model
     ```
  3. Run with Vercel CLI:
     ```bash
     vercel dev
     ```

> **Security**: Never prefix `GEMINI_API_KEY` with `VITE_` and never commit `.env` or `.env.local`.

---

## Scripts & Verification

```bash
npm run typecheck   # Strict TypeScript across app, node, and api/ configs
npm test            # Run all Vitest suites
npm run build       # Production Vite build with code splitting
```

---

## Deployment on Vercel

1. Push this repository to GitHub.
2. Import the repository into Vercel (`vercel.json` preconfigures Vite, build command, output dir, security headers, and `/api/*`-safe SPA routing).
3. Add `GEMINI_API_KEY` and `GEMINI_MODEL` under **Project Settings → Environment Variables**.
4. Deploy and check `GET /api/health` returns `{ "status": "ok", "geminiConfigured": true, "modelConfigured": true }`.

---

## Honest Limitations

- Live Gemini extraction and reply analysis require your own `GEMINI_API_KEY` and `GEMINI_MODEL` running under `vercel dev` or Vercel.
- Substring quote verification prevents invented citations, not misinterpretation — humans must review flagged negations, contradictions, and assumptions.
- `jsPDF` uses the built-in Helvetica font with Unicode punctuation normalization; non-Latin scripts (e.g., Devanagari, CJK, Arabic) would require embedding a custom TTF font.
