# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Express.js + TypeScript AI assistant server for a Polish accounting mobile app (JDG/sole proprietorship). The server acts as a middleware between a React Native app and the OpenAI API, with tool use to fetch data from an external accounting API. It offers a text chat (Responses API, SSE) and voice-to-voice (Realtime API, WebSocket).

> **LLM provider: OpenAI.** The assistant runs on OpenAI models — text chat on the Responses API (`gpt-5.5` by default), voice on the Realtime API (`gpt-realtime`) + transcription (`gpt-4o-transcribe`). An earlier version of this project used Anthropic Claude; it has since been **migrated fully to OpenAI**. Any remaining "Claude" references are historical — all current model calls go through the OpenAI SDK (`openai`).

## Commands

```bash
npm start          # runs the server (uses npx tsx index.ts), needs OPENAI_API_KEY
npm run typecheck  # tsc --noEmit
```

Configuration is via env vars or a gitignored `.env` file, see `.env.example` (models, voice, port). In the Claude Code cloud sandbox run with `NODE_USE_ENV_PROXY=1` so Node's fetch uses the outbound proxy.

## Files

| File | Purpose |
|---|---|
| `index.ts` | Express app, routes, attaches the realtime WebSocket |
| `config.ts` | env config + shared `OpenAI` client |
| `prompt.ts` | screen context + system prompt (text) + voice instructions (system prompt + voice rules) |
| `chat.ts` | `POST /chat` — agentic loop over Responses API streaming |
| `realtime.ts` | `/realtime` WebSocket — relay to OpenAI Realtime, server-side tool execution |
| `logger.ts` | `devLog` / `devWarn` — verbose logging gated to dev (NODE_ENV !== "production") |
| `usage/` | token-usage logging to PostgreSQL (off unless `USAGE_LOGGING=true`) |
| `docs/realtime.md` | protocol for the mobile app (voice) |

### Logging & PII

The informational logs (`[user]`, `[agent]`, `[tool]`, `[voice]`) print message content, tool arguments and user emails — **PII**. They go through `devLog` / `devWarn` in `logger.ts` and only emit when `NODE_ENV !== "production"` (i.e. dev server / local). Production emits only genuine errors (`console.error` + Sentry). The dev server must set `NODE_ENV=development` in its `.env` to see these logs.

### Token-usage logging (`usage/`)

Captures token usage + computed USD cost per model invocation and writes raw events to PostgreSQL for later cost analysis. **Disabled by default** — enabled only when `USAGE_LOGGING=true` and `DATABASE_URL` is set (then zero overhead otherwise).

- One row per model call: text chat = one agentic-loop iteration; voice = one `response.done`; STT = one transcription.
- Captured in `chat.ts` (`response.completed` → `response.usage`) and `realtime.ts` (`response.done` / transcription usage). Reporting levels (per message / conversation / action) are derived later with SQL — the backend never pre-aggregates.
- **No PII stored**: no message content or tool arguments; user/tenant identified by HMAC (`USAGE_HASH_SALT`). `conversation_id` / `message_id` come from optional `X-Conversation-Id` / `X-Message-Id` headers, else generated per request.
- Writes are buffered + batched + fire-and-forget; a DB failure is logged (Sentry once) but never breaks the chat.
- Files: `usage/pricing.ts` (versioned OpenAI price table — update via PR on price changes), `usage/actionCategories.ts` (tool→action-category map), `usage/usageLogger.ts` (pg pool + buffered writer), `usage/schema.sql` (table DDL, also applied on startup), `usage/types.ts`.
- Full analysis & rationale: `~/Desktop/analiza-pomiaru-tokenow-czat-ai.md`.

## Access control

`middleware/auth.ts` (HTTP) and `realtime.ts` (WebSocket) check `X-App-Key` and the user's token. The key ships in the app, so it is not a secret. The token is checked with `GET {X-Api-Url}/user-info` (`middleware/tokenValidation.ts`, cached); only a clear `auth.invalid_token` rejects the request, anything else (outage, timeout, 403) lets the user in. `X-Api-Url` has no allowlist, so a caller who points it at their own server passes this check; rate limits are what bounds that. Voice limits live in `middleware/voiceLimits.ts`.

## Architecture

### Text chat request flow

1. React Native app sends `POST /chat` with `Authorization: Bearer <token>`, `X-Api-Url: <api>` and optional `X-Screen-Context: <json>` headers
2. Server runs an agentic loop — calls OpenAI Responses API (streaming, `store: false`, encrypted reasoning passed back between iterations) with tools, executes tool calls (in parallel) against the external API, loops until the model returns no tool calls
3. Responses stream back over SSE with named events

### SSE event types

| Event | Data | Purpose |
|---|---|---|
| `text` | JSON string chunk | Streaming text token |
| `action` | JSON object | UI action for the mobile app |
| `done` | `[DONE]` | Stream complete |

### Action types (`event: action`, or `mob.action` in voice)

Actions have two subtypes controlled by `actionType`:
- `"direct"` — mobile app navigates immediately (user explicitly asked, e.g. "add contractor XXX")
- `"suggested"` — mobile app shows a button attached to the message (user asked a question and the answer implies an action, e.g. "do I have contractor XXX?" → no → suggest adding)

```json
{ "type": "open_contractor_form", "actionType": "direct" | "suggested", "label": "...", "payload": { ... } }
```

### Session history

The server is stateless for text chat: the app sends the whole conversation (`messages: [{ role, content }]`, content is a string or `[{ type: "text", text }]`) on each request. Tool calls/results live only inside one request. `DELETE /chat` is a no-op kept for compatibility. Voice sessions keep their history inside the OpenAI Realtime session for as long as the WebSocket is open; the app can seed it with the text chat via `mob.history`.

### Voice (`/realtime`)

WebSocket relay: app ⇄ server ⇄ OpenAI Realtime (`gpt-realtime`). The server sets instructions (`buildVoiceInstructions`) and tools on connect; the app cannot override `instructions`/`tools`/`tool_choice`/`model`. Function calls are run on the server when `response.done` arrives (skipped if the response was interrupted), then `function_call_output` + `response.create` are sent. Extra `mob.*` events are described in `docs/realtime.md`.

### Tools (`tools/`)

Each tool is a file exporting a default `ToolDefinition` with a `schema` (provider-neutral: `name`, `description`, `input_schema` JSON Schema) and an `execute` function. Schemas are converted to OpenAI formats in `tools/index.ts` (`chatTools`, `realtimeTools`).

**`tools/types.ts`** — shared interfaces: `ToolSchema`, `ApiContext` (token, apiUrl, emit), `ToolDefinition`, `apiUrl()` helper (strips trailing slash).

**`tools/index.ts`** — registry + `runToolForModel` (parses args, runs the tool, returns JSON; errors go back to the model as `{ error }`). To add a new tool: create a file, export a `ToolDefinition`, add two lines here (import + registry entry). It is then available in both text and voice.

**API tools** (fetch from external accounting API):

| File | Tool name | Endpoint |
|---|---|---|
| `user-info.ts` | `get_user_info` | `/user-info` |
| `contractors.ts` | `get_contractors` | `/contractors` |
| `bank-accounts.ts` | `get_bank_accounts` | `/bank-accounts` |
| `invoices.ts` | `get_invoices` | `/invoices` (always sorts DESC by issueDate, creationDate) |
| `invoice-templates.ts` | `get_invoice_templates` | `/invoices/templates` |
| `invoice-sending-history.ts` | `get_invoice_sending_history` | `/invoices/sending-history` |
| `invoice-sequences.ts` | `get_invoice_sequences` | `/invoice/sequences` (filters to `sale`/`correction` only) |
| `invoices-summary.ts` | `get_invoices_summary` | `/invoices-summary` |
| `expenses.ts` | `get_expenses` | `/expenses` |
| `statistics.ts` | `get_statistics` | `/statistics` |
| `ksef-statistics.ts` | `get_ksef_statistics` | `/ksef/stats` |
| `dashboard.ts` | `get_dashboard` | `/dashboard` |
| `close-month-status.ts` | `get_close_month_status` | `/close-month/status` |
| `settings.ts` | `get_settings` | `/settings` |
| `document-topics.ts` | `get_document_topics` | `/documents/topics` (requires `hasLeadingAccountant`) |
| `referral.ts` | `get_referral` | `/referral` |
| `referral-invitations.ts` | `get_referral_invitations` | `/referral/invitations` |

**Action tools** (emit SSE events to the mobile app, no API call):

| File | Tool name | Opens |
|---|---|---|
| `open-contractor-form.ts` | `open_contractor_form` | Contractor add form |

## Git workflow

Single-developer project: commit and push directly to `main` (no feature branches or pull requests needed).

## Filter synchronization (AI filters feature)

The `filterDefinitions.ts` file is the single source of truth for filter schemas exposed to the AI.
It MUST stay in sync with the mobile app:

- Mobile app types: `scanner/ios/src/modules/GridFilters/types.ts`
- Mobile app filter defs: `scanner/ios/src/modules/GridFilters/filterDefinitions.ts`
- Mobile app intent types: `scanner/ios/src/intents/types.ts` (SetFiltersPayload)
- Mobile app parser: `scanner/ios/src/intents/parsers/aiChat.ts` (SET_FILTERS case)

**When adding a new filter field:**
1. Add it to `filterDefinitions.ts` for the appropriate screen.
2. Add it as a parameter to `tools/set-filters.ts` input schema.
3. Update `actionVersioning.ts` if the minimum version changes.
4. Update the corresponding `*Filters` interface in the mobile app.
5. Update the `SetFiltersPayload` type in the mobile app.

**When bumping SET_FILTERS to a new app version:**
Update `set_filters` min version in `actionVersioning.ts`.
Old app versions that don't handle `SET_FILTERS` will not receive it (version gate).
