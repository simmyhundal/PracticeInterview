import { describe, expect, it } from "vitest";
import {
  evaluateDeterministically,
  generateDeterministicQuestion,
  summarizeDeterministically,
} from "@/lib/deterministicInterviewFallback";

describe("deterministic interview fallback", () => {
  it("generates a deterministic first question", () => {
    const question = generateDeterministicQuestion({
      sessionId: "session_1",
      createdAt: "2026-04-09T12:00:00.000Z",
      audience: "BCG",
      interviewType: "fit",
      totalQuestions: 3,
      currentQuestionIndex: 0,
      status: "setup",
      transcript: [],
    });

    expect(question).toContain("Tell me about yourself");
  });

  it("builds a deterministic evaluation and summary", () => {
    const turn = {
      turnId: "turn_1",
      questionNumber: 1,
      question: "Why this company?",
      response:
        "First, I am drawn to the customer impact. Then I think my background in product and cross-functional work helps me contribute quickly. The result is that I can bring structure while staying close to user needs.",
    };

    const session = {
      sessionId: "session_1",
      createdAt: "2026-04-09T12:00:00.000Z",
      audience: "Biolevate",
      interviewType: "fit",
      totalQuestions: 1,
      currentQuestionIndex: 1,
      status: "completed" as const,
      transcript: [],
    };

    const evaluation = evaluateDeterministically({ session, turn });
    const summary = summarizeDeterministically(
      {
        ...session,
        transcript: [
          {
            ...turn,
            hiddenEvaluation: evaluation,
            airtableSynced: true,
          },
        ],
      },
      { synced: 1, pending: 0, failed: 0 },
    );

    expect(evaluation.scoreOverall).toBeGreaterThan(0);
    expect(evaluation.strengths.length).toBeGreaterThan(0);
    expect(summary.overallScore).toBeGreaterThan(0);
    expect(summary.airtableSync.synced).toBe(1);
  });
});
