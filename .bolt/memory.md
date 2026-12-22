# Project memory

## Product intent & audience

- **DataGenius AI**: a personal data-analysis workspace. Individual users (analysts/data-curious users) upload spreadsheets, get automatic statistics, charts, cleaning tools, AI insights, and PDF reports.
- Core flows: auth → dashboard → upload (CSV/XLSX/XLS) → analysis → charts → cleaning → history/settings.
- AI features (Analyst chat, AI Insights, AI sections of PDF report) are optional add-ons requiring a Gemini API key stored as a Supabase Edge Function secret (`GEMINI_API_KEY`); the key must never reach the browser. Without it, those tabs show a clear setup notice rather than fake data. All other features work keyless.
- AI answers are grounded in a statistical profile of the user's real dataset — no invented numbers.

## Brand personality & voice

- Polished, capable, data-expert tone: helpful and confident without hype.
- Honest about limitations (e.g., setup notices instead of pretending AI is unavailable).
- User-first framing: "your data", "your workspace" — emphasizes privacy and personal ownership.

## Visual design & UX direction

- Built with Vite + React, Tailwind CSS, lucide-react icons, JSX; avoid extra UI/icon packages.
- `@/` path alias for imports.
- Dashboard: welcome message, stat counters (datasets, records), recent projects, AI analyst shortcut.
- Upload: drag-and-drop + browse, file-type validation, live preview with detected column types before saving.
- Charts: bar, line, area, pie/donut, scatter, histogram — column pickers, one-click PNG download; built on Recharts with responsive containers (single child).
- Data cleaning UX: remove duplicates, fill/drop missing values, rename, filter, sort → download cleaned file or save back to dataset.
- History: searchable list with reopen/download/delete actions.
- Light/dark theme toggle; limits surfaced (10 MB, 20,000 rows).
- Code quality pattern established: prefer clean helper functions over fragile multi-branch ternaries in chart rendering; exported types must be properly exported (e.g., `AiError`).

## Decisions, constraints & rationale

- **Supabase**: auth (sign up/in, forgot password), database with row-level security so workspaces are private per user (enforced in the DB, not just app code), Edge Functions for AI proxying.
- **Security posture**: AI calls go through a secure server function; API keys live only as Edge Function secrets. Never hardcode keys/tokens in client code or memory.
- File limits: 10 MB and 20,000 rows per upload.
- Client-side parsing/preview before persistence; PDF report generated with full statistics and a note when AI insights haven't been run.
- Verification ritual per feature batch: typecheck, production build, and database security check must all pass before declaring done.

## Open questions & assumptions

- User has not yet supplied the `GEMINI_API_KEY` — AI features remain dormant pending that action.
- Exact Gemini model/prompting details not yet captured in memory.
- Row/file limits (10 MB / 20k rows) were chosen during build; confirm they suit real usage.
- No collaborative/sharing features yet — assume single-user private workspaces unless requested.