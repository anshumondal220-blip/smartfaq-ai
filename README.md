# SmartFAQ AI

SmartFAQ AI is a full-stack FAQ chatbot. Visitors ask questions in a web chat, and the app answers from your own FAQ list. Answers come from a local NLP matcher first. Google Gemini helps with reworded, complex, or follow-up questions, and it must cite a FAQ from the knowledge base. Gemini never invents an answer.

The app includes a landing page, chat, an admin dashboard for FAQs, analytics, chat activity, and settings. All data is stored in a local JSON file, so you can run it without a database server.

## Features

- Landing page with product story, features, and "how it works" sections.
- Chat with typing indicator, suggested questions, follow-up suggestions, copy answer, voice input, saved history, and clear conversation.
- Local matching engine with TF-IDF, keyword coverage, fuzzy matching, and synonym concepts.
- Optional Gemini assistance that is limited to the top FAQ candidates and must cite one FAQ.
- Admin dashboard with totals, popular questions, category stats, recent activity, and charts.
- FAQ manager: add, edit, delete, search, filter, paginate, import CSV, and export CSV.
- Admin analytics: success rate, frequent questions, unanswered questions, category stats, source mix, and daily volume.
- Configurable confidence threshold in Admin > Settings.
- Light and dark mode. Responsive layout for phones and desktops.
- Security: input validation, admin auth, rate limits, security headers, and no API keys in the browser.
- 40 sample FAQs in 8 categories, loaded on first start.

## Tech stack

- **Frontend:** React 19, TypeScript, Vite 7, Tailwind CSS 4, React Router, Recharts, Lucide icons.
- **Backend:** Node.js, Express 5, TypeScript (ESM), Zod, Multer, JSON Web Tokens.
- **Matching:** custom NLP code in `server/src/lib/nlp.ts`, `matcher.ts`, and `search.ts`.
- **Gemini:** official `@google/genai` SDK on the server only.
- **Storage:** JSON file at `server/data/db.json`.
- **Tests:** Vitest and Supertest for the server, Playwright for browser tests.

## Requirements

- Node.js 22 LTS or newer (tested on Node 24).
- npm (comes with Node.js).
- Optional: a Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey).
- Optional for browser tests: Microsoft Edge or Google Chrome.
- Stay on **Vite 7**. Vite 8 uses a native Rolldown binary that may be blocked on Windows. See Troubleshooting.

## Project structure

```
smartfaq-ai/
  client/                  React frontend
    src/
      pages/               Landing, Chat, admin pages
      components/          UI parts and charts
      context/             Theme, toast, and auth state
      lib/                 API client and formatters
  server/                  Express API
    src/
      routes/              public, faqs, chat, admin, analytics
      lib/                 nlp, matcher, search, gemini, store, csv, auth, validate, analytics
      data/                FAQ seed data; db.json is created here
    tests/                 Vitest + Supertest tests
    .env.example           All server settings with placeholders
  e2e/                     Playwright tests
  playwright.config.ts
  package.json             npm workspaces and root scripts
```

## Quick start (development)

Run these commands from the project folder:

```bash
npm install
npm run dev
```

Then open:

- Web app: http://127.0.0.1:5173
- Chat: http://127.0.0.1:5173/chat
- Admin login: http://127.0.0.1:5173/admin/login
- API: http://127.0.0.1:4000

Vite proxies `/api` requests to the API server on port 4000.

Pages: `/` (landing), `/chat` (chat; `/chat?q=your+question` asks it right away), `/admin/login`, `/admin` (dashboard), `/admin/faqs`, `/admin/analytics`, `/admin/activity`, and `/admin/settings`.

**First run:** if `server/.env` does not exist, create it from the example:

```bash
cp server/.env.example server/.env
```

Set `ADMIN_PASSWORD` and `JWT_SECRET` in `server/.env`. If `ADMIN_PASSWORD` is empty in development, the server generates a temporary password for that run and prints it in the startup log. If `JWT_SECRET` is empty in development, a random secret is used for that run, so admin sessions end when the server restarts.

**Port note:** real environment variables win over `server/.env`. If your shell already sets `PORT`, start the app as `PORT=4000 npm run dev`.

### Admin login

1. Open http://127.0.0.1:5173/admin/login (or http://127.0.0.1:4000/admin/login when using the production server).
2. Enter the password from `ADMIN_PASSWORD` in `server/.env`.
3. After login, the browser gets a token that lasts 8 hours and is kept in `sessionStorage`.
4. Admin pages: `/admin` (dashboard), `/admin/faqs`, `/admin/analytics`, `/admin/activity`, `/admin/settings`.

The admin login route is rate-limited, and every FAQ write, import, analytics, activity, and settings route needs a valid token.

To change the password, edit `ADMIN_PASSWORD` in `server/.env` and restart the server. Existing tokens stay valid until they expire or you change `JWT_SECRET`.

## Running in production

Build both apps, then start the server:

```bash
npm run build
npm run start
```

Then open http://127.0.0.1:4000. In this mode Express serves the built frontend from `client/dist` and handles client-side routes, so `/chat` and `/admin` work on refresh.

Before a real production run, set these in `server/.env` (or in your process manager's environment):

```env
NODE_ENV=production
HOST=127.0.0.1
PORT=4000
ADMIN_PASSWORD=<strong password>
JWT_SECRET=<at least 32 random characters>
```

In production, the server refuses to start if `ADMIN_PASSWORD` is empty or `JWT_SECRET` is shorter than 32 characters. Production mode also turns on strict Content Security Policy and HSTS headers.

`NODE_ENV` defaults to `development`. The server serves `client/dist` whenever that folder exists, but security headers that depend on production mode turn on only when `NODE_ENV=production`.

### Root scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Starts the API (`tsx watch`) and the Vite dev server together. |
| `npm run build` | Type-checks and builds the client to `client/dist`, then bundles the server to `server/dist`. |
| `npm run start` | Starts the built API server with `node`. It serves `client/dist` if present. |
| `npm run preview` | Runs `npm run build && npm run start`. |
| `npm run test` | Runs the server test suite (same as `npm run test:unit`). |
| `npm run typecheck` | Type-checks the client and the server. |
| `npm run test:e2e` | Builds, then runs the Playwright browser tests. |

## Environment variables

All server settings live in `server/.env` or in real environment variables. Real environment variables take priority over `server/.env`.

| Variable | Default | Notes |
| --- | --- | --- |
| `NODE_ENV` | `development` | Set to `production` for production. It enables CSP/HSTS and requires the two secrets below. |
| `HOST` | `127.0.0.1` | Address the API listens on. Use `0.0.0.0` inside a container or behind a reverse proxy. |
| `PORT` | `4000` | API port. |
| `ADMIN_PASSWORD` | none | Admin login password. Required in production. In development, an empty value creates a temporary password that is printed once at startup. |
| `JWT_SECRET` | none | Secret for signing admin tokens. Must be at least 32 characters in production. In development, a random value is generated for each run. |
| `GEMINI_API_KEY` | empty | Optional. When set, Gemini assistance is on. When empty, only the local matcher answers. Never put this key in client code. |
| `GEMINI_MODEL` | `gemini-3.8-flash` | Gemini model name. If Google reports high demand (HTTP 503) or timeouts, try `gemini-3.5-flash-lite`. |
| `GEMINI_ASSIST_THRESHOLD` | `0.7` | Local match score from which an answer is used without asking Gemini. Allowed range: 0.2 to 1. |
| `GEMINI_TIMEOUT_MS` | `15000` | Timeout for one Gemini request, in milliseconds. Allowed range: 1000 to 60000. |
| `CONFIDENCE_THRESHOLD` | `0.45` | Initial answer threshold for a new database. Allowed range: 0.2 to 0.9. After the database exists, the value saved in Admin > Settings is used. |
| `DATA_FILE` | `./data/db.json` | Path to the JSON database, relative to the `server` folder or absolute. |
| `CLIENT_DIST` | `../client/dist` | Path to the built frontend, relative to the `server` folder or absolute. |
| `CLIENT_ORIGIN` | empty | Optional. Set it when the frontend runs on a different origin, so CORS allows that one origin. Leave empty when Express serves the frontend. |
| `TRUST_PROXY` | `1` in production, `false` otherwise | Express `trust proxy` setting. Use the number of proxy hops, `true`, or `false`. Set it correctly so rate limits see real visitor IPs. |
| `RATE_LIMIT_ENABLED` | `true` | Set to `false` only for tests or local load checks. |
| `API_RATE_LIMIT_MAX` | `600` | Max requests per IP per 15 minutes for all `/api` routes. |
| `CHAT_RATE_LIMIT_MAX` | `30` | Max `/api/chat` requests per IP per 15 minutes. |
| `LOGIN_RATE_LIMIT_MAX` | `10` | Max `/api/admin` requests per IP per 15 minutes, including login. |

Generate strong values for production:

```bash
node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"   # ADMIN_PASSWORD
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"         # JWT_SECRET
```

### Gemini assistance

- Without `GEMINI_API_KEY`, the app works fully with the local matcher only.
- With a key, strong local matches (score at or above `GEMINI_ASSIST_THRESHOLD`, default 0.70) still answer locally.
- For weaker matches, the server sends Gemini the visitor question, recent chat history, and the top 6 FAQ candidates. Gemini must return the id of one of those candidates.
- If Gemini returns an unknown id, says "none", returns unusable output, times out, or fails, the app falls back to the local answer or the no-match message. The response then has `gemini.fallback: true`, and the server log shows `[chat] Gemini assistance failed...`.
- The API key stays on the server. The browser never receives it.

After changing `GEMINI_API_KEY`, `GEMINI_MODEL`, or any other server setting, restart the server. Check `GET /api/health` to confirm `geminiEnabled` and `geminiModel`.

## How answers are matched

1. The message is cleaned, split into words, stop words are removed, and words are stemmed.
2. Each FAQ is scored with five signals:
   - TF-IDF cosine similarity over the question and keywords.
   - Coverage of query words weighted by how rare they are.
   - Jaro-Winkler fuzzy similarity for typos and word forms.
   - Synonym concept similarity (for example, cost/price/fee and refund/money back).
   - Keyword and keyphrase hits.
3. Follow-up questions (for example, "What about Scale?") are matched together with the previous user question.
4. If the top score is at or above the confidence threshold and either Gemini is off or the score is at or above `GEMINI_ASSIST_THRESHOLD`, the FAQ answer is returned with `source: "nlp"`.
5. Otherwise, if Gemini is on, Gemini picks one candidate FAQ. A valid pick returns the FAQ answer with `source: "gemini"`.
6. If no verified answer exists, the app returns a helpful no-match message with `source: "none"`, `answered: false`.

Chat history is saved in the browser (`localStorage`). Chat questions and answers are also logged on the server for analytics. The JSON database keeps the most recent 5,000 chat logs.

## API reference

Base URL in development: `http://127.0.0.1:4000`. All endpoints return JSON unless noted.

### Conventions

- **Admin auth:** send `Authorization: Bearer <token>` with the token from `POST /api/admin/login`.
- **Errors:** every error uses this shape:

  ```json
  {
    "error": {
      "code": "VALIDATION_ERROR",
      "message": "Question must be at least 5 characters.",
      "details": []
    }
  }
  ```

  `details` is optional and appears for validation or import errors.

- **Common error codes:** `VALIDATION_ERROR` (400), `INVALID_JSON` (400), `INVALID_CSV` (400), `UNAUTHORIZED` (401), `INVALID_CREDENTIALS` (401), `FAQ_NOT_FOUND` (404), `NOT_FOUND` (404), `PAYLOAD_TOO_LARGE` / `FILE_TOO_LARGE` (413), `RATE_LIMITED` (429), `DATABASE_ERROR` (503), `INTERNAL_ERROR` (500).
- **Rate limits:** see the table above. A rate-limited request returns `429` with code `RATE_LIMITED`.
- **JSON body limit:** 100 KB. Unknown fields in request bodies are rejected with `400`.

### Endpoint summary

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Server status, FAQ count, Gemini status. |
| `GET` | `/api/faqs` | Public | List FAQs. Query: `search`, `category`. |
| `GET` | `/api/faqs/:id` | Public | Get one FAQ. |
| `GET` | `/api/faqs/export` | Public | Download all FAQs as CSV. |
| `POST` | `/api/faqs` | Admin | Create a FAQ. |
| `PUT` | `/api/faqs/:id` | Admin | Update a FAQ. |
| `DELETE` | `/api/faqs/:id` | Admin | Delete a FAQ. |
| `POST` | `/api/faqs/import` | Admin | Import FAQs from a CSV file. |
| `POST` | `/api/chat` | Public | Ask a question and get an answer. |
| `GET` | `/api/search` | Public | Search all FAQ text and rank results. |
| `GET` | `/api/categories` | Public | List categories with FAQ counts. |
| `GET` | `/api/suggestions` | Public | Starter questions for the chat welcome screen. |
| `POST` | `/api/admin/login` | Public | Sign in and get an admin token. |
| `GET` | `/api/admin/me` | Admin | Check the current token. |
| `GET` | `/api/admin/settings` | Admin | Read the confidence threshold and Gemini status. |
| `PUT` | `/api/admin/settings` | Admin | Update the confidence threshold. |
| `GET` | `/api/analytics` | Admin | Dashboard totals, charts, and top questions. |
| `GET` | `/api/analytics/activity` | Admin | Chat activity list with filters. |

Unknown `/api` routes return a JSON 404.

### Health

```http
GET /api/health
```

```json
{
  "status": "ok",
  "database": "ok",
  "faqCount": 40,
  "geminiEnabled": true,
  "geminiModel": "gemini-3.5-flash-lite",
  "uptimeSeconds": 250
}
```

Returns `503` with `"status": "degraded"` and `"database": "error"` if the data file cannot be read.

### FAQs

**List FAQs**

```http
GET /api/faqs
GET /api/faqs?search=refund&category=Pricing
```

`search` matches text in the question, answer, category, or keywords (not case-sensitive). `search` can be up to 100 characters.

```json
{
  "faqs": [
    {
      "id": "faq-016",
      "question": "What happens if I cancel, downgrade, or ask for a refund?",
      "answer": "You can cancel or downgrade at any time...",
      "category": "Pricing",
      "keywords": ["cancel", "cancellation", "downgrade", "refund", "money back"],
      "createdAt": "2026-12-17T18:00:00.000Z",
      "updatedAt": "2026-12-17T18:00:00.000Z"
    }
  ],
  "total": 1
}
```

**Get one FAQ**

```http
GET /api/faqs/faq-016
```

Returns `{ "faq": { ... } }`, or `404 FAQ_NOT_FOUND`.

**Create a FAQ (admin)**

```http
POST /api/faqs
Authorization: Bearer <token>
Content-Type: application/json
```

```json
{
  "question": "Do you offer a nonprofit discount?",
  "answer": "Yes. Registered nonprofits get an extra 25% off any paid plan. Email sales@smartfaq.ai to apply.",
  "category": "Pricing",
  "keywords": "nonprofit, discount; charity"
}
```

- `question`: 5 to 300 characters.
- `answer`: 10 to 5,000 characters.
- `category`: 2 to 60 characters.
- `keywords`: optional. Send an array or a string split on commas and semicolons. Values are trimmed, lowercased, de-duplicated, and capped at 15 keywords of up to 40 characters each.

Returns `201` with `{ "faq": { ... } }`. The id is assigned by the server (for example, `faq-041`).

**Update a FAQ (admin)**

```http
PUT /api/faqs/faq-041
Authorization: Bearer <token>
Content-Type: application/json
```

```json
{
  "question": "Do you offer discounts for nonprofits and schools?",
  "keywords": ["nonprofit", "school"]
}
```

Send at least one of `question`, `answer`, `category`, or `keywords`. Unknown fields are rejected. Returns `{ "faq": { ... } }`.

**Delete a FAQ (admin)**

```http
DELETE /api/faqs/faq-041
Authorization: Bearer <token>
```

Returns `{ "success": true, "id": "faq-041" }`, or `404 FAQ_NOT_FOUND`.

### Chat

```http
POST /api/chat
Content-Type: application/json
```

```json
{
  "message": "Can I get my money back if I do not like the service?",
  "sessionId": "session-abc12345",
  "history": [
    { "role": "user", "content": "How much does SmartFAQ AI cost?" },
    { "role": "assistant", "content": "SmartFAQ AI has four plans..." }
  ]
}
```

- `message`: required, 1 to 500 characters.
- `sessionId`: optional, 8 to 64 letters, digits, `_`, or `-`. The server creates one if you omit it.
- `history`: optional, up to 12 earlier messages. Each item needs `role` (`user` or `assistant`) and `content` (1 to 2,000 characters). Recent history helps Gemini understand follow-ups.

Response:

```json
{
  "id": "c1d2e3f4-...",
  "sessionId": "session-abc12345",
  "answer": "You can cancel or downgrade at any time from Admin, then Billing...",
  "answered": true,
  "source": "gemini",
  "confidence": 0.95,
  "matchedFaq": {
    "id": "faq-016",
    "question": "What happens if I cancel, downgrade, or ask for a refund?",
    "category": "Pricing"
  },
  "matches": [
    { "faqId": "faq-016", "question": "What happens if I cancel...", "category": "Pricing", "score": 0.63 }
  ],
  "suggestedQuestions": ["How much does SmartFAQ AI cost?"],
  "followUps": ["Is there a free trial, and how does annual billing work?"],
  "processingMs": 1326,
  "gemini": { "enabled": true, "used": true, "fallback": false }
}
```

- `source` is `nlp` (local matcher), `gemini` (Gemini picked a FAQ), or `none` (no verified answer).
- `answered` is `true` only when a FAQ answer was found.
- `matchedFaq` is `null` when `answered` is `false`.
- `confidence` is the match score from 0 to 1. For a Gemini answer it is the higher of the local score and Gemini's reported confidence.
- `gemini.used` is `true` only when Gemini supplied the answer. `gemini.fallback` is `true` when Gemini was asked but could not give a valid cited answer.
- Every request is logged for analytics, even when the answer is "none".

### Search

```http
GET /api/search?q=refund&limit=3&category=Pricing
```

Searches every FAQ for any word or phrase in the question, answer, category, or keywords. Results are ranked. Synonyms and small typos also match.

| Parameter | Required | Notes |
| --- | --- | --- |
| `q` | Yes | 2 to 300 characters. |
| `limit` | No | 1 to 50. Default 10. |
| `category` | No | Exact category name, not case-sensitive. |

Response:

```json
{
  "query": "refund",
  "category": null,
  "limit": 3,
  "total": 2,
  "results": [
    {
      "faq": {
        "id": "faq-016",
        "question": "What happens if I cancel, downgrade, or ask for a refund?",
        "answer": "You can cancel or downgrade at any time...",
        "category": "Pricing",
        "keywords": ["cancel", "cancellation", "downgrade", "refund", "money back"],
        "createdAt": "2026-12-17T18:00:00.000Z",
        "updatedAt": "2026-12-17T18:00:00.000Z"
      },
      "score": 1,
      "matchedFields": ["question", "keywords", "answer"]
    }
  ]
}
```

- `total` is the count of all matches. `results` is cut to `limit`.
- `matchedFields` lists where the words were found: `question`, `keywords`, `category`, `answer`.
- When a FAQ matches only by synonym or typo, `matchedFields` is empty and the score is lower.
- A missing or too-short `q`, a bad `limit`, or an unknown query parameter returns `400 VALIDATION_ERROR`.

### Categories and suggestions

```http
GET /api/categories
```

```json
{
  "categories": [
    { "name": "Products", "faqCount": 5 },
    { "name": "Services", "faqCount": 4 },
    { "name": "Pricing", "faqCount": 7 }
  ]
}
```

All 8 default categories are always listed, even when their count is 0. Custom categories added through FAQs appear after them.

```http
GET /api/suggestions
```

Returns `{ "suggestions": [ { "id": "faq-010", "question": "How much does SmartFAQ AI cost?", "category": "Pricing" } ] }`.

### Admin

**Login**

```http
POST /api/admin/login
Content-Type: application/json
```

```json
{ "password": "your-admin-password" }
```

Returns `{ "token": "<jwt>", "expiresIn": "8h" }`. A wrong password returns `401 INVALID_CREDENTIALS`.

**Current session**

```http
GET /api/admin/me
Authorization: Bearer <token>
```

Returns `{ "role": "admin" }`, or `401 UNAUTHORIZED`.

**Settings**

```http
GET /api/admin/settings
Authorization: Bearer <token>
```

Returns `{ "confidenceThreshold": 0.45, "geminiEnabled": true, "geminiModel": "gemini-3.5-flash-lite" }`.

```http
PUT /api/admin/settings
Authorization: Bearer <token>
Content-Type: application/json
```

```json
{ "confidenceThreshold": 0.5 }
```

`confidenceThreshold` must be a number from 0.2 to 0.9. Returns the same shape as `GET`.

### Analytics

Both routes need an admin token.

**Dashboard analytics**

```http
GET /api/analytics?range=30d
Authorization: Bearer <token>
```

`range` can be `7d`, `30d`, `90d`, or `all`. Default is `30d`.

Response fields:

- `generatedAt`: when the report was made (ISO date).
- `range`: the selected range.
- `geminiEnabled`: whether Gemini is on.
- `settings`: current threshold setting.
- `totals`: `faqs`, `categories` (categories that have FAQs), `questions`, `answered`, `unanswered`, `successRate` (percent), `avgResponseMs`.
- `sources`: counts of `nlp`, `gemini`, and `none` answers.
- `daily`: one point per day with question counts.
- `popularQuestions`: up to 8 most asked questions with counts and category.
- `unansweredQuestions`: up to 8 questions with no verified answer.
- `categoryStats`: per category: `faqs`, `questions`, `answered`, `unanswered`.
- `recentActivity`: up to 10 latest chats with answer details.

**Chat activity**

```http
GET /api/analytics/activity?status=unanswered&search=refund&limit=50
Authorization: Bearer <token>
```

- `status`: `all` (default), `answered`, or `unanswered`.
- `search`: text to find in the question, answer, or category. Up to 100 characters.
- `limit`: 1 to 200. Default 100.

Returns `{ "total": 12, "items": [ ... ] }`, newest first. `total` is the count before `limit`.

## CSV format

CSV import and export both use these columns:

```
question,answer,category,keywords
```

- `question`, `answer`, and `category` are required.
- `keywords` is optional. Separate keywords with a semicolon (`;`) or a comma (`,`). If a keywords value contains a comma, wrap the whole field in double quotes.
- Header names are not case-sensitive. Extra columns are ignored.
- Use UTF-8. A byte order mark (BOM) is accepted and ignored.
- Wrap a field in double quotes when it contains a comma, a quote, or a line break. Inside quotes, write `""` for one literal quote mark.
- Export writes `keywords` joined with `; `, uses `\r\n` line endings, adds a UTF-8 BOM, and downloads as `smartfaq-faqs.csv`.

Example:

```csv
question,answer,category,keywords
"Do you offer a nonprofit discount?","Yes. Registered nonprofits get an extra 25% off any paid plan. Email sales@smartfaq.ai to apply.","Pricing","nonprofit; discount; charity"
"How do I reset my password?","Open the sign-in page and choose Forgot password. We email you a reset link that works for 30 minutes.","Password Recovery","password, reset"
```

Import rules:

- Maximum file size: 2 MB. Maximum rows: 500 data rows.
- Field limits match the FAQ form: question 5 to 300 characters, answer 10 to 5,000 characters, category 2 to 60 characters, up to 15 keywords.
- Good rows are imported. Bad rows are skipped and listed in `errors` with the row number. The header is row 1, so the first data row is row 2.
- If the file has no valid rows, the import fails with `400 IMPORT_FAILED` and nothing is saved.
- If the header is missing a required column or the file cannot be parsed, the request returns `400 INVALID_CSV`.

**Export**

```http
GET /api/faqs/export
```

Returns `text/csv` as a file download. Public, same data as `GET /api/faqs`.

**Import**

```http
POST /api/faqs/import
Authorization: Bearer <token>
Content-Type: multipart/form-data
```

Send the file in a form field named `file`:

```bash
curl -X POST http://127.0.0.1:4000/api/faqs/import \
  -H "Authorization: Bearer <token>" \
  -F "file=@faqs.csv"
```

Response (`201`):

```json
{
  "imported": 2,
  "skipped": 1,
  "totalRows": 3,
  "errors": [
    { "row": 4, "message": "answer must have at least 10 characters" }
  ],
  "faqs": [ { "id": "faq-041", "...": "..." } ]
}
```

## Tests

Run the server tests:

```bash
npm run test
# or
npm run test:unit
```

The server suite has 77 tests in 4 files. It covers the NLP helpers, the matcher, API routes, security, rate limits, CSV import and export, analytics, error handling, corrupted database handling, and production config checks. Gemini is mocked in these tests, so no API key or network is needed.

Type-check both apps:

```bash
npm run typecheck
```

Build both apps:

```bash
npm run build
```

Browser tests (Playwright):

```bash
npm run test:e2e
```

- This command runs `npm run build` first, then starts the production server on port 4100 with a separate database file `server/data/e2e-db.json`, rate limits off, and a test-only admin password.
- By default it uses the installed Microsoft Edge (`channel: 'msedge'`). If Edge is not installed, use Chrome:

  ```bash
  PLAYWRIGHT_CHANNEL=chrome npm run test:e2e
  ```

- The suite has 15 tests: landing page, theme toggle, chat (answers, copy, follow-up, history, clear, unknown question), URL question auto-ask, admin login, dashboard totals, FAQ create/search/filter/edit/validation, new FAQ used by chat, CSV export/import, analytics, activity filters, settings, sign-out, 404 page, and mobile layouts.
- Tests run one at a time in a fixed order because they share the test database. The setup deletes the old E2E database before each run.
- Test output goes to `test-results/`, which is ignored by git.

No live Gemini call is made by the automated tests. To check Gemini by hand, set `GEMINI_API_KEY`, restart, confirm `geminiEnabled` in `/api/health`, and ask a reworded question such as "If I do not like the service, can I get my money back?". The response should have `"source": "gemini"`.

## Deployment

The app is one Node.js process. It serves the API and the built frontend from the same port.

1. **Prepare the server.** Use a Linux VM or container with Node.js 22 or newer and a persistent disk (for example, a mounted volume).
2. **Install and build.**

   ```bash
   npm ci
   npm run build
   ```

3. **Set environment variables.** Put these in `server/.env` or in your host's environment settings:

   ```env
   NODE_ENV=production
   HOST=127.0.0.1
   PORT=4000
   ADMIN_PASSWORD=<strong password>
   JWT_SECRET=<at least 32 random characters>
   GEMINI_API_KEY=<optional>
   GEMINI_MODEL=gemini-3.8-flash
   DATA_FILE=/var/lib/smartfaq/db.json
   TRUST_PROXY=1
   ```

   - `DATA_FILE` must point to a persistent disk. If the path is relative, it is resolved from the `server` folder.
   - Use `HOST=0.0.0.0` only if the process must listen on all interfaces, for example inside a container. Behind a local reverse proxy, `127.0.0.1` is safer.
   - Set `TRUST_PROXY` to the number of proxy hops in front of the app so rate limiting sees real visitor IPs. The production default is `1`.
4. **Start the server.**

   ```bash
   npm run start
   ```

   Run it under a process manager (systemd, PM2, Docker, or your hosting platform) so it restarts after a crash or reboot.
5. **Put HTTPS in front.** Use Nginx, Caddy, or your platform's load balancer to forward HTTPS traffic to `http://127.0.0.1:4000`. Keep port 4000 closed to the public. The browser microphone (voice input) needs HTTPS on real domains.
6. **Check health.** Point your uptime check at `GET /api/health`. It returns `200` when the database is readable and `503` when it is not.
7. **Back up the data file.** Copy `DATA_FILE` on a schedule. It holds all FAQs, settings, and chat logs (up to 5,000 chats). There is no separate database server.

### Netlify deployment

The project can also run on Netlify as a static site plus one function.

- `netlify.toml` sets the publish folder to `client/dist`, sends `/api/*` to the `api` function, and sends all other paths to `index.html`.
- `npm run build:netlify` builds the client and bundles the Express API into `netlify/functions/api.js`. `server/src/netlify.ts` is the function entry point.
- Set these site environment variables in the production context: `NODE_ENV=production`, `DATA_FILE=/tmp/smartfaq-ai-db.json`, `ADMIN_PASSWORD`, `JWT_SECRET`, `GEMINI_API_KEY`, `GEMINI_MODEL`, and `RATE_LIMIT_ENABLED=false`.
- Netlify Functions have no persistent disk. The JSON database is stored in `/tmp`, so admin changes and chat logs can be lost when the function restarts or when a second function instance starts. Rate limiting is off because serverless requests have no client IP. For durable data, run the app as one Node.js server (see above) or replace the JSON store with a hosted database.

### Important limits

- **Run one instance only.** The JSON file store is designed for a single Node.js process with a local disk. Do not run several replicas against the same file or on an ephemeral filesystem.
- **Protect secrets.** Keep `server/.env` out of version control. It is already listed in `.gitignore`. Do not put keys in client code, logs, or screenshots.
- **Build dependencies.** `npm ci` installs build tools from dev dependencies. If your host only installs production dependencies, run the build in a CI step or a build stage and copy `client/dist`, `server/dist`, and the server production dependencies to the runtime.
- **Separate frontend domain (optional).** If you host the frontend on another origin, set `CLIENT_ORIGIN` to that exact origin (for example, `https://app.example.com`). CORS then allows that origin. The chat API must be reachable from the browser at the configured API URL.

### Docker sketch

If you containerize the app, use a multi-stage build: build with Node 22+ and all dependencies, then run `node server/dist/index.js` in a smaller image with the server's production dependencies and the built `client/dist`. Mount a volume for `DATA_FILE`, expose port 4000, and set the production variables above. Keep one container replica.

## Security notes

- Request bodies and query parameters are validated with Zod. Strict schemas reject unknown fields.
- Admin routes need a signed JWT (HS256, 8-hour lifetime) with issuer and role checks. The password is compared in constant time.
- Login and admin routes are rate-limited separately from chat and general API traffic.
- Helmet sets security headers. Production mode enables a strict Content Security Policy and HSTS.
- Secrets stay on the server. Only `ADMIN_PASSWORD` and `JWT_SECRET` are checked at startup in production.
- Uploaded CSV files are held in memory, limited to 2 MB and 500 rows, and validated row by row.
- FAQ writes use serialized, atomic file writes (write to a temp file, then rename) so a crash does not leave a half-written database.
- Error responses are safe JSON messages. Stack traces and file paths are not sent to clients.
- The JSON store is not encrypted at rest. Use disk encryption and file permissions if chat logs are sensitive.

## Troubleshooting

| Problem | What to do |
| --- | --- |
| `Port 4000 is already in use` | Stop the other process, or set another `PORT` in `server/.env`. |
| Server starts on port `1` or another unexpected port | Your shell already sets `PORT`. Real environment variables override `server/.env`. Run `unset PORT` or start with `PORT=4000 npm run dev`. |
| Admin password is not accepted | Read `ADMIN_PASSWORD` from `server/.env`. If it was empty during a dev start, use the temporary password printed in the startup log. Restart after changing the value. |
| Gemini does not answer, or the log shows `Gemini assistance failed` | Check `GEMINI_API_KEY`, quotas, and network access. If Google returns 503 (high demand) or requests time out, set `GEMINI_MODEL=gemini-3.5-flash-lite` in `server/.env` and restart. Clear questions are answered by the local matcher even when Gemini is off. |
| `ADMIN_PASSWORD is required in production` or `JWT_SECRET must be at least 32 characters` | Set both values in `server/.env` or the environment, or set `NODE_ENV=development` for local use only. |
| `503 DATABASE_ERROR` | The data file is unreadable or damaged. Restore `server/data/db.json` from a backup and restart. Do not delete the file unless you accept losing saved FAQs and chat logs. If the file is missing, a new one is created with the 40 sample FAQs. |
| Vite fails to start with a Rolldown `.node` error on Windows | A Windows Application Control policy blocked Vite 8's native binary. Stay on Vite `7.3.8` with `@vitejs/plugin-react` 5.x. Do not upgrade Vite to 8. |
| Playwright cannot find a browser | Install Microsoft Edge, or run `PLAYWRIGHT_CHANNEL=chrome npm run test:e2e` with Chrome installed. |
| Microphone button says voice input is not supported | Voice input uses the browser Web Speech API. Use a current Chrome or Edge, and use HTTPS or `localhost`. |
| Admin session ends after a server restart in development | `JWT_SECRET` was not set, so a random secret was used for that run. Set a fixed `JWT_SECRET` in `server/.env`. |

## Quick curl tour

```bash
# Health
curl http://127.0.0.1:4000/api/health

# Ask a question
curl -X POST http://127.0.0.1:4000/api/chat \
  -H "Content-Type: application/json" \
  -d '{"message":"How much does SmartFAQ AI cost?"}'

# Search all FAQ text
curl "http://127.0.0.1:4000/api/search?q=refund&limit=3"

# Admin login and create a FAQ
TOKEN=$(curl -s -X POST http://127.0.0.1:4000/api/admin/login \
  -H "Content-Type: application/json" \
  -d '{"password":"YOUR_ADMIN_PASSWORD"}' | node -e "process.stdin.on('data',d=>console.log(JSON.parse(d).token))")

curl -X POST http://127.0.0.1:4000/api/faqs \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"question":"Do you offer a nonprofit discount?","answer":"Yes. Registered nonprofits get 25% off any paid plan.","category":"Pricing","keywords":"nonprofit, discount"}'
```
