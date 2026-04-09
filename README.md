# Practice Interview MVP

An MVP web app for realistic AI mock interviews powered by Gemini, with hidden per-question evaluation and automatic Airtable logging.

## What It Does

- Runs a live-feeling interview where the AI stays in interviewer mode during the conversation.
- Stores hidden evaluation for each answer without exposing feedback mid-interview.
- Writes one Airtable record per question-response pair.
- Shows a debrief with per-question scores, strengths, improvement areas, and sync status at the end.

## Tech Stack

- Frontend: Next.js App Router web UI
- Backend: Next.js API routes
- LLM: Gemini API with model from environment variable
- Storage: In-memory session store for MVP
- Logging: Airtable REST API
- Styling: Custom CSS
- Package manager: npm

## Local Setup

1. Install dependencies:

```bash
npm install
```

2. Copy the environment template:

```bash
cp .env.example .env.local
```

3. Add your Gemini API key:

- Set `GEMINI_API_KEY`
- Optionally change `GEMINI_MODEL` if you want a different Gemini model

4. Add your Airtable credentials:

- Set `AIRTABLE_API_KEY`
- Set `AIRTABLE_BASE_ID`
- Set `AIRTABLE_TABLE_NAME`

5. Start the app:

```bash
npm run dev
```

6. Open [http://localhost:3000](http://localhost:3000)

## Airtable Column Mapping

Field mapping lives in [lib/airtableFieldMap.ts](/Users/simmyhundal/Documents/Code/PracticeInterview/lib/airtableFieldMap.ts).

Current default mapping:

```ts
export const airtableFieldMap = {
  interview: { name: "Interview", valueType: "date" },
  question: { name: "Question", valueType: "text" },
  response: { name: "Response", valueType: "text" },
  feedback: { name: "Feedback", valueType: "text" },
  audience: { name: "Audience", valueType: "text" },
} as const;
```

Update those values if your Airtable column names differ.

This app currently assumes:

- `Interview` is a date field and sends the session creation date in `YYYY-MM-DD` format
- `Audience` accepts plain text
- Airtable `typecast: true` is enabled so fields like `Question` can still resolve correctly if they are linked or computed from a primary value

## Gemini Configuration

Gemini API access is wrapped in [lib/gemini.ts](/Users/simmyhundal/Documents/Code/PracticeInterview/lib/gemini.ts).

- Interviewer mode generates the next question only
- Evaluator mode returns strict JSON and is validated with Zod
- If Gemini returns invalid JSON, the app retries once with a repair prompt

## API Routes

- `POST /api/interview/start`
- `POST /api/interview/respond`
- `POST /api/interview/end`
- `POST /api/interview/retry-sync`
- `GET /api/interview/:sessionId`

## Prompt Files

- [prompts/interviewerSystemPrompt.ts](/Users/simmyhundal/Documents/Code/PracticeInterview/prompts/interviewerSystemPrompt.ts)
- [prompts/evaluatorSystemPrompt.ts](/Users/simmyhundal/Documents/Code/PracticeInterview/prompts/evaluatorSystemPrompt.ts)
- [prompts/interviewSetupPrompt.ts](/Users/simmyhundal/Documents/Code/PracticeInterview/prompts/interviewSetupPrompt.ts)

## Sample Airtable Payload

See [docs/airtable-payload.example.json](/Users/simmyhundal/Documents/Code/PracticeInterview/docs/airtable-payload.example.json).

## Architecture

See [docs/architecture.md](/Users/simmyhundal/Documents/Code/PracticeInterview/docs/architecture.md).

## Tests

Run:

```bash
npm test
```

Included tests:

- Evaluator JSON parsing
- Airtable payload mapping

## Slack Integration Steps

The app is currently built as a web MVP because the requested setup/interview/debrief flow is much easier to control in a browser. To integrate Slack later, do this in order:

1. Create a Slack app and enable interactivity, slash commands, and OAuth scopes.
2. Add a Slack bot endpoint that starts an interview session by calling the same interview service used by the Next.js routes.
3. Map Slack modal inputs to the setup payload used by `POST /api/interview/start`.
4. Store Slack conversation metadata alongside `sessionId` in a replaceable persistence layer.
5. Post each interviewer question into Slack as a threaded message or modal step.
6. On each user reply, call the same response flow as `POST /api/interview/respond`.
7. Keep evaluator output hidden until the final debrief message or modal.
8. Send the final debrief into Slack and include transcript export links if desired.

## MVP Limitations

- Sessions are stored in memory, so they reset when the server restarts.
- No authentication is included.
- No voice mode yet.
- Airtable sync retries are manual from the debrief screen.
- The default Airtable payload assumes `Interview` is a date column.
- Interview latency depends on Gemini plus Airtable round trips.
