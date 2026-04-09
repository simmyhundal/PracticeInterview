import { ZodSchema } from "zod";

const GEMINI_BASE_URL =
  "https://generativelanguage.googleapis.com/v1beta/models";
const RETRYABLE_GEMINI_STATUSES = new Set([408, 429, 500, 502, 503, 504]);

function getGeminiConfig() {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";

  if (!apiKey) {
    throw new Error("Missing GEMINI_API_KEY environment variable.");
  }

  return { apiKey, model };
}

function extractText(payload: any) {
  return (
    payload?.candidates?.[0]?.content?.parts
      ?.map((part: { text?: string }) => part.text ?? "")
      .join("")
      .trim() ?? ""
  );
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function generateText({
  systemInstruction,
  prompt,
}: {
  systemInstruction: string;
  prompt: string;
}) {
  const { apiKey, model } = getGeminiConfig();
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const response = await fetch(
      `${GEMINI_BASE_URL}/${model}:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemInstruction }],
          },
          contents: [
            {
              role: "user",
              parts: [{ text: prompt }],
            },
          ],
          generationConfig: {
            temperature: 0.7,
          },
        }),
      },
    );

    if (!response.ok) {
      const errorText = await response.text();
      lastError = new Error(`Gemini request failed: ${response.status} ${errorText}`);

      if (!RETRYABLE_GEMINI_STATUSES.has(response.status) || attempt === 3) {
        throw lastError;
      }

      await sleep(400 * attempt);
      continue;
    }

    const payload = await response.json();
    const text = extractText(payload);

    if (!text) {
      lastError = new Error("Gemini returned an empty response.");

      if (attempt === 3) {
        throw lastError;
      }

      await sleep(400 * attempt);
      continue;
    }

    return text;
  }

  throw lastError ?? new Error("Gemini request failed.");
}

export async function generateStructuredJson<T>({
  systemInstruction,
  prompt,
  schema,
}: {
  systemInstruction: string;
  prompt: string;
  schema: ZodSchema<T>;
}) {
  const initial = await generateText({ systemInstruction, prompt });
  const firstAttempt = parseStructuredJson(initial, schema);

  if (firstAttempt.success) {
    return firstAttempt.data;
  }

  const repairPrompt = `
Your last response was invalid for the required JSON schema.
Return corrected strict JSON only.

Schema reminder:
${prompt}

Invalid response:
${initial}
`.trim();

  const repaired = await generateText({
    systemInstruction,
    prompt: repairPrompt,
  });
  const secondAttempt = parseStructuredJson(repaired, schema);

  if (secondAttempt.success) {
    return secondAttempt.data;
  }

  throw new Error("Gemini returned invalid structured JSON after retry.");
}

function parseStructuredJson<T>(raw: string, schema: ZodSchema<T>) {
  const cleaned = raw.replace(/```json|```/g, "").trim();

  try {
    const parsed = JSON.parse(cleaned);
    const validated = schema.safeParse(parsed);

    if (validated.success) {
      return { success: true as const, data: validated.data };
    }
  } catch {
    // fall through
  }

  return { success: false as const };
}
