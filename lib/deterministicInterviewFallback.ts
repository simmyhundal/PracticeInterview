import {
  DebriefSummary,
  HiddenEvaluation,
  InterviewSession,
  InterviewTurn,
} from "@/lib/types";
import { average } from "@/lib/utils";

const questionBanks: Record<string, string[]> = {
  behavioral: [
    "Tell me about a time you had to influence a stakeholder without direct authority.",
    "Describe a situation where you had to prioritize competing demands under pressure.",
    "Tell me about a time you made a mistake. How did you handle it?",
    "Describe a time you worked through conflict with a teammate or cross-functional partner.",
    "Tell me about a time you led an initiative from ambiguity to execution.",
  ],
  fit: [
    "Tell me about yourself and how your background has led you to this opportunity.",
    "Why are you interested in this role, and why now?",
    "Why this company specifically?",
    "What are the strengths you would bring to this team?",
    "What is a development area you are actively working on?",
  ],
  "case-style light": [
    "How would you approach understanding the biggest driver of a recent drop in customer retention?",
    "If growth slowed unexpectedly in one of our core segments, how would you investigate it?",
    "How would you structure a recommendation for prioritizing two competing strategic investments?",
    "What information would you want first if a product launch underperformed expectations?",
    "How would you think about balancing short-term revenue and long-term customer value?",
  ],
  "technical/product": [
    "How do you decide what to prioritize when multiple stakeholders want conflicting product changes?",
    "Walk me through how you would diagnose a meaningful drop in activation or engagement.",
    "How do you translate customer feedback into product decisions without overreacting to noise?",
    "Tell me about a product or system decision you made with incomplete information.",
    "How do you measure whether a launch or feature actually succeeded?",
  ],
  mixed: [
    "Tell me about yourself and why this role is a strong fit for you.",
    "Why this company, and what stands out to you about the audience you would be serving?",
    "Tell me about a time you brought structure to an ambiguous problem.",
    "How do you prioritize when several stakeholders want different outcomes?",
    "What would make you especially effective in this role during your first 90 days?",
  ],
};

function getQuestionBank(interviewType?: string) {
  return questionBanks[interviewType ?? "mixed"] ?? questionBanks.mixed;
}

function normalizeResponse(response: string) {
  return response.trim().replace(/\s+/g, " ");
}

function countWords(text: string) {
  return normalizeResponse(text)
    .split(" ")
    .filter(Boolean).length;
}

function containsAny(text: string, terms: string[]) {
  const lower = text.toLowerCase();
  return terms.some((term) => lower.includes(term));
}

function sentenceCount(text: string) {
  return text
    .split(/[.!?]+/)
    .map((part) => part.trim())
    .filter(Boolean).length;
}

function scoreStructure(response: string) {
  const lower = response.toLowerCase();
  let score = 6;

  if (containsAny(lower, ["situation", "task", "action", "result"])) {
    score += 2;
  }

  if (containsAny(lower, ["first", "second", "finally", "started by", "then", "ultimately"])) {
    score += 1;
  }

  if (sentenceCount(response) >= 3) {
    score += 1;
  }

  return Math.min(score, 10);
}

function scoreClarity(response: string) {
  const words = countWords(response);

  if (words < 20) {
    return 5;
  }

  if (words <= 180) {
    return 9;
  }

  if (words <= 260) {
    return 8;
  }

  return 6;
}

function scoreRelevance(session: InterviewSession, turn: InterviewTurn) {
  const combined = `${turn.question} ${turn.response}`.toLowerCase();
  let score = 7;

  if (session.audience && combined.includes(session.audience.toLowerCase())) {
    score += 1;
  }

  if (session.role && combined.includes(session.role.toLowerCase())) {
    score += 1;
  }

  if (
    containsAny(combined, [
      "customer",
      "team",
      "stakeholder",
      "impact",
      "decision",
      "result",
      "priority",
      "problem",
    ])
  ) {
    score += 1;
  }

  return Math.min(score, 10);
}

function scoreConciseness(response: string) {
  const words = countWords(response);

  if (words < 25) {
    return 5;
  }

  if (words <= 170) {
    return 9;
  }

  if (words <= 240) {
    return 8;
  }

  if (words <= 320) {
    return 6;
  }

  return 4;
}

function buildStrengths(response: string) {
  const strengths: string[] = [];
  const lower = response.toLowerCase();
  const words = countWords(response);

  if (containsAny(lower, ["first", "then", "finally", "started by"])) {
    strengths.push("Shows a clearly structured train of thought.");
  }

  if (containsAny(lower, ["result", "impact", "%", "increased", "reduced", "improved"])) {
    strengths.push("Includes outcome-oriented language and signals business impact.");
  }

  if (containsAny(lower, ["stakeholder", "customer", "team", "cross-functional"])) {
    strengths.push("Connects the answer to collaboration and real working context.");
  }

  if (words >= 60 && words <= 180) {
    strengths.push("Length is appropriate for an interview answer and feels reasonably concise.");
  }

  if (!strengths.length) {
    strengths.push("Directly answers the question without unnecessary detours.");
  }

  return strengths.slice(0, 4);
}

function buildImprovements(response: string, session: InterviewSession) {
  const improvements: string[] = [];
  const lower = response.toLowerCase();
  const words = countWords(response);

  if (!containsAny(lower, ["result", "impact", "%", "improved", "reduced", "increased"])) {
    improvements.push("Add a sharper outcome or concrete impact to make the answer more memorable.");
  }

  if (!containsAny(lower, ["first", "then", "finally", "started by", "situation", "task", "action", "result"])) {
    improvements.push("Use a more explicit structure so the answer is easier to follow under interview pressure.");
  }

  if (words > 220) {
    improvements.push("Tighten the answer by trimming extra detail and landing the point sooner.");
  }

  if (session.audience && !lower.includes(session.audience.toLowerCase())) {
    improvements.push(`Tailor the answer more directly to ${session.audience} so it feels less generic.`);
  }

  if (!improvements.length) {
    improvements.push("Add one more specific example, metric, or detail to deepen credibility.");
  }

  return improvements.slice(0, 4);
}

export function generateDeterministicQuestion(session: InterviewSession) {
  const nextQuestionNumber = session.transcript.length + 1;
  const bank = getQuestionBank(session.interviewType);
  const baseQuestion = bank[(nextQuestionNumber - 1) % bank.length];

  if (nextQuestionNumber === 1 && session.audience) {
    return baseQuestion
      .replace("this company", session.audience)
      .replace("the audience you would be serving", session.audience);
  }

  if (
    session.transcript.length > 0 &&
    session.transcript[session.transcript.length - 1]?.response
  ) {
    const previousResponse =
      session.transcript[session.transcript.length - 1].response.toLowerCase();

    if (
      containsAny(previousResponse, ["customer", "client"]) &&
      !baseQuestion.toLowerCase().includes("customer")
    ) {
      return "You mentioned working closely with customers. Tell me about a time you translated customer insight into a concrete decision or recommendation.";
    }

    if (
      containsAny(previousResponse, ["team", "stakeholder", "cross-functional"]) &&
      !baseQuestion.toLowerCase().includes("stakeholder")
    ) {
      return "Tell me about a time you aligned stakeholders with different priorities and how you moved the work forward.";
    }
  }

  return baseQuestion;
}

export function evaluateDeterministically(params: {
  session: InterviewSession;
  turn: InterviewTurn;
}): HiddenEvaluation {
  const { session, turn } = params;
  const response = normalizeResponse(turn.response);
  const scoreStructureValue = scoreStructure(response);
  const scoreClarityValue = scoreClarity(response);
  const scoreRelevanceValue = scoreRelevance(session, turn);
  const scoreConcisenessValue = scoreConciseness(response);
  const scoreOverall = Number(
    average([
      scoreStructureValue,
      scoreClarityValue,
      scoreRelevanceValue,
      scoreConcisenessValue,
    ]).toFixed(1),
  );
  const strengths = buildStrengths(response);
  const improvements = buildImprovements(response, session);

  return {
    scoreOverall,
    scoreStructure: scoreStructureValue,
    scoreClarity: scoreClarityValue,
    scoreRelevance: scoreRelevanceValue,
    scoreConciseness: scoreConcisenessValue,
    feedback: `This answer is ${scoreOverall >= 8 ? "strong" : "solid"} overall. ${strengths[0]} ${
      improvements[0]
    }`,
    airtableFeedback: `${strengths[0]} ${improvements[0]}`,
    refinedInterviewResponse: response,
    updatedResponse: `${response} ${
      improvements[0]?.startsWith("Add")
        ? "Next time, close with a clearer result or business impact."
        : "Next time, make the structure even more explicit and tailored to the role."
    }`.trim(),
    strengths,
    improvements,
  };
}

export function summarizeDeterministically(
  session: InterviewSession,
  syncStats: DebriefSummary["airtableSync"],
): DebriefSummary {
  const completedTurns = session.transcript.filter(
    (turn) => turn.response && turn.hiddenEvaluation,
  );

  if (!completedTurns.length) {
    return {
      overallSummary: "The interview ended before any completed responses were evaluated.",
      overallScore: 0,
      topStrengths: [],
      topImprovements: [],
      hiringSignal: "weak",
      recommendedNextStep: "Complete at least one response to generate meaningful feedback.",
      airtableSync: syncStats,
    };
  }

  const overallScore = Number(
    average(
      completedTurns.map((turn) => turn.hiddenEvaluation?.scoreOverall ?? 0),
    ).toFixed(1),
  );
  const strengthCounts = new Map<string, number>();
  const improvementCounts = new Map<string, number>();

  for (const turn of completedTurns) {
    for (const strength of turn.hiddenEvaluation?.strengths ?? []) {
      strengthCounts.set(strength, (strengthCounts.get(strength) ?? 0) + 1);
    }

    for (const improvement of turn.hiddenEvaluation?.improvements ?? []) {
      improvementCounts.set(improvement, (improvementCounts.get(improvement) ?? 0) + 1);
    }
  }

  const topStrengths = [...strengthCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([value]) => value);
  const topImprovements = [...improvementCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([value]) => value);
  const hiringSignal =
    overallScore >= 8 ? "strong" : overallScore >= 6.5 ? "mixed" : "weak";

  return {
    overallSummary: `Fallback summary: the interview showed ${
      overallScore >= 8
        ? "strong readiness with a credible interview foundation"
        : overallScore >= 6.5
          ? "clear potential, with a few areas that need tightening"
          : "early promise, but the answers need stronger structure and sharper impact"
    }.`,
    overallScore,
    topStrengths,
    topImprovements,
    hiringSignal,
    recommendedNextStep:
      topImprovements[0] ??
      "Keep practicing concise, structured answers with clearer outcomes.",
    airtableSync: syncStats,
  };
}
