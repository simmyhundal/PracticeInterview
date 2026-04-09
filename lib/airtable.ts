import { airtableFieldMap } from "@/lib/airtableFieldMap";
import { HiddenEvaluation, InterviewSession, InterviewTurn } from "@/lib/types";

type AirtableCellValue = string | string[];

type AirtableRecordPayload = {
  fields: Record<string, AirtableCellValue>;
  typecast: true;
};

const AIRTABLE_RETRY_STATUSES = new Set([408, 429, 500, 502, 503, 504]);

function getAirtableConfig() {
  const apiKey = process.env.AIRTABLE_API_KEY;
  const baseId = process.env.AIRTABLE_BASE_ID;
  const tableName = process.env.AIRTABLE_TABLE_NAME;

  if (!apiKey || !baseId || !tableName) {
    throw new Error("Missing Airtable environment variables.");
  }

  return { apiKey, baseId, tableName };
}

function formatInterviewDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid interview createdAt timestamp: ${value}`);
  }

  return date.toISOString().slice(0, 10);
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function buildAirtablePayload(params: {
  session: InterviewSession;
  turn: InterviewTurn;
  evaluation: HiddenEvaluation;
}): AirtableRecordPayload {
  const { session, turn, evaluation } = params;

  return {
    fields: {
      [airtableFieldMap.interview.name]: formatInterviewDate(session.createdAt),
      [airtableFieldMap.question.name]: turn.question,
      [airtableFieldMap.response.name]: turn.response,
      [airtableFieldMap.feedback.name]: evaluation.airtableFeedback,
      [airtableFieldMap.audience.name]: session.audience ?? "",
    },
    typecast: true,
  };
}

export async function createAirtableRecord(params: {
  session: InterviewSession;
  turn: InterviewTurn;
  evaluation: HiddenEvaluation;
}) {
  const { apiKey, baseId, tableName } = getAirtableConfig();
  const payload = buildAirtablePayload(params);
  const url = `https://api.airtable.com/v0/${baseId}/${encodeURIComponent(tableName)}`;

  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (response.ok) {
      return response.json() as Promise<{ id: string }>;
    }

    const errorText = await response.text();
    lastError = new Error(`Airtable write failed: ${response.status} ${errorText}`);

    if (!AIRTABLE_RETRY_STATUSES.has(response.status) || attempt === 3) {
      throw lastError;
    }

    await sleep(300 * attempt);
  }

  throw lastError ?? new Error("Airtable write failed for an unknown reason.");
}
