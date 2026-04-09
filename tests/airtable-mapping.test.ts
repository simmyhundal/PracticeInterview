import { describe, expect, it } from "vitest";
import { buildAirtablePayload } from "@/lib/airtable";

describe("buildAirtablePayload", () => {
  it("maps internal turn data to Airtable fields", () => {
    const payload = buildAirtablePayload({
      session: {
        sessionId: "session_123",
        createdAt: "2026-04-09T12:00:00.000Z",
        audience: "Bain",
        interviewType: "fit",
        totalQuestions: 5,
        currentQuestionIndex: 1,
        status: "active",
        transcript: [],
      },
      turn: {
        turnId: "turn_1",
        questionNumber: 1,
        question: "Why Bain?",
        response: "I’m drawn to the apprenticeship model and team culture.",
      },
      evaluation: {
        scoreOverall: 8,
        scoreStructure: 8,
        scoreClarity: 8,
        scoreRelevance: 9,
        scoreConciseness: 7,
        feedback: "Good relevance and clarity.",
        airtableFeedback: "Relevant and credible; tighten final sentence.",
        refinedInterviewResponse: "A refined answer.",
        updatedResponse: "A stronger answer.",
        strengths: ["Relevant motivation"],
        improvements: ["More specifics"],
      },
    });

    expect(payload).toEqual({
      fields: {
        Interview: "2026-04-09",
        Question: "Why Bain?",
        Response: "I’m drawn to the apprenticeship model and team culture.",
        Feedback: "Relevant and credible; tighten final sentence.",
        Audience: "Bain",
      },
      typecast: true,
    });
  });
});
