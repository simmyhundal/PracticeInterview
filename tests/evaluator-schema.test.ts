import { describe, expect, it } from "vitest";
import { HiddenEvaluationSchema } from "@/lib/schemas";

describe("HiddenEvaluationSchema", () => {
  it("parses a valid evaluator payload", () => {
    const payload = {
      scoreOverall: 8,
      scoreStructure: 8,
      scoreClarity: 7,
      scoreRelevance: 9,
      scoreConciseness: 7,
      feedback: "Strong answer with a clear narrative and good relevance.",
      airtableFeedback: "Strong relevance; improve concision in the close.",
      refinedInterviewResponse: "A tighter version of the answer.",
      updatedResponse: "A stronger interview-ready answer.",
      strengths: ["Clear ownership", "Relevant examples"],
      improvements: ["Shorter opening", "Sharper close"],
    };

    const parsed = HiddenEvaluationSchema.parse(payload);
    expect(parsed.scoreOverall).toBe(8);
    expect(parsed.strengths).toContain("Clear ownership");
  });
});
