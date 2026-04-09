import { createId } from "@/lib/utils";
import {
  DebriefSummary,
  HiddenEvaluation,
  InterviewSession,
  InterviewSetupInput,
  InterviewTurn,
} from "@/lib/types";
import { sessionStore } from "@/lib/sessionStore";
import { evaluatorSystemPrompt } from "@/prompts/evaluatorSystemPrompt";
import { interviewSetupPrompt } from "@/prompts/interviewSetupPrompt";
import { interviewerSystemPrompt } from "@/prompts/interviewerSystemPrompt";
import {
  DebriefSummarySchema,
  HiddenEvaluationSchema,
} from "@/lib/schemas";
import { average } from "@/lib/utils";
import { createAirtableRecord } from "@/lib/airtable";
import { generateStructuredJson, generateText } from "@/lib/gemini";
import {
  evaluateDeterministically,
  generateDeterministicQuestion,
  summarizeDeterministically,
} from "@/lib/deterministicInterviewFallback";

function createSession(input: InterviewSetupInput): InterviewSession {
  return {
    sessionId: createId("session"),
    createdAt: new Date().toISOString(),
    company: input.company,
    role: input.role,
    audience: input.audience,
    interviewType: input.interviewType,
    interviewerPersona: input.interviewerPersona,
    focusAreas: input.focusAreas,
    jobDescription: input.jobDescription,
    resumeHighlights: input.resumeHighlights,
    totalQuestions: input.totalQuestions,
    currentQuestionIndex: 0,
    status: "setup",
    transcript: [],
  };
}

export async function startInterview(input: InterviewSetupInput) {
  const session = createSession(input);
  const firstQuestion = await generateNextQuestion(session);

  session.currentQuestionIndex = 1;
  session.status = "active";
  session.transcript.push({
    turnId: createId("turn"),
    questionNumber: 1,
    question: firstQuestion,
    response: "",
  });

  sessionStore.create(session);

  return {
    session,
    currentQuestion: firstQuestion,
    progress: {
      current: 1,
      total: session.totalQuestions,
    },
  };
}

export function getSession(sessionId: string, options?: { includeHidden?: boolean }) {
  const session = sessionStore.get(sessionId);

  if (!session) {
    throw new Error("Interview session not found.");
  }

  if (options?.includeHidden || session.status === "completed") {
    return session;
  }

  return {
    ...session,
    transcript: session.transcript.map((turn) => ({
      ...turn,
      hiddenEvaluation: undefined,
    })),
  };
}

export async function respondToInterview(params: {
  sessionId: string;
  response: string;
}) {
  const session = sessionStore.get(params.sessionId);

  if (!session) {
    throw new Error("Interview session not found.");
  }

  if (session.status !== "active") {
    throw new Error("Interview session is not active.");
  }

  const currentTurn = session.transcript[session.currentQuestionIndex - 1];

  if (!currentTurn) {
    throw new Error("Current interview turn not found.");
  }

  currentTurn.response = params.response;

  const evaluation = await evaluateTurn({
    session,
    turn: currentTurn,
  });

  currentTurn.hiddenEvaluation = evaluation;

  try {
    const record = await createAirtableRecord({
      session,
      turn: currentTurn,
      evaluation,
    });
    currentTurn.airtableRecordId = record.id;
    currentTurn.airtableSynced = true;
    currentTurn.airtableSyncError = undefined;
  } catch (error) {
    currentTurn.airtableSynced = false;
    currentTurn.airtableSyncError =
      error instanceof Error ? error.message : "Unknown Airtable sync error.";
  }

  const isLastQuestion = session.currentQuestionIndex >= session.totalQuestions;

  if (isLastQuestion) {
    session.status = "completed";
    sessionStore.save(session);
    return {
      done: true,
      progress: {
        current: session.currentQuestionIndex,
        total: session.totalQuestions,
      },
    };
  }

  const nextQuestionNumber = session.currentQuestionIndex + 1;
  const nextQuestion = await generateNextQuestion(session);
  const nextTurn: InterviewTurn = {
    turnId: createId("turn"),
    questionNumber: nextQuestionNumber,
    question: nextQuestion,
    response: "",
  };

  session.currentQuestionIndex = nextQuestionNumber;
  session.transcript.push(nextTurn);
  sessionStore.save(session);

  return {
    done: false,
    nextQuestion,
    progress: {
      current: nextQuestionNumber,
      total: session.totalQuestions,
    },
  };
}

export async function endInterview(sessionId: string) {
  const session = sessionStore.get(sessionId);

  if (!session) {
    throw new Error("Interview session not found.");
  }

  session.status = "completed";
  sessionStore.save(session);

  const summary = await generateDebriefSummary(session);

  return {
    session,
    summary,
  };
}

export async function retryAirtableSync(sessionId: string) {
  const session = sessionStore.get(sessionId);

  if (!session) {
    throw new Error("Interview session not found.");
  }

  for (const turn of session.transcript) {
    if (!turn.response || !turn.hiddenEvaluation || turn.airtableSynced) {
      continue;
    }

    try {
      const record = await createAirtableRecord({
        session,
        turn,
        evaluation: turn.hiddenEvaluation,
      });
      turn.airtableRecordId = record.id;
      turn.airtableSynced = true;
      turn.airtableSyncError = undefined;
    } catch (error) {
      turn.airtableSynced = false;
      turn.airtableSyncError =
        error instanceof Error ? error.message : "Unknown Airtable sync error.";
    }
  }

  sessionStore.save(session);
  return session;
}

async function generateNextQuestion(session: InterviewSession) {
  const prompt = `
${interviewSetupPrompt(session)}

Transcript so far:
${session.transcript
  .map(
    (turn) =>
      `Q${turn.questionNumber}: ${turn.question}\nA${turn.questionNumber}: ${turn.response || "[no answer yet]"}`,
  )
  .join("\n\n") || "No prior questions yet."}

Generate the next question for question number ${session.transcript.length + 1} of ${session.totalQuestions}.
`.trim();

  try {
    return await generateText({
      systemInstruction: interviewerSystemPrompt(session),
      prompt,
    });
  } catch {
    return generateDeterministicQuestion(session);
  }
}

async function evaluateTurn(params: {
  session: InterviewSession;
  turn: InterviewTurn;
}) {
  const { session, turn } = params;

  const prompt = `
Interview context:
${interviewSetupPrompt(session)}

Question:
${turn.question}

Candidate response:
${turn.response}

Return strict JSON for the required schema.
`.trim();

  try {
    return await generateStructuredJson<HiddenEvaluation>({
      systemInstruction: evaluatorSystemPrompt,
      prompt,
      schema: HiddenEvaluationSchema,
    });
  } catch {
    return evaluateDeterministically({ session, turn });
  }
}

async function generateDebriefSummary(
  session: InterviewSession,
): Promise<DebriefSummary> {
  const completedTurns = session.transcript.filter(
    (turn) => turn.response && turn.hiddenEvaluation,
  );
  const syncStats = {
    synced: completedTurns.filter((turn) => turn.airtableSynced).length,
    pending: completedTurns.filter((turn) => turn.airtableSynced === undefined)
      .length,
    failed: completedTurns.filter((turn) => turn.airtableSynced === false).length,
  };

  if (!completedTurns.length) {
    return summarizeDeterministically(session, syncStats);
  }

  const structuredTranscript = completedTurns
    .map((turn) => ({
      questionNumber: turn.questionNumber,
      question: turn.question,
      response: turn.response,
      evaluation: turn.hiddenEvaluation,
    }))
    .map((item) => JSON.stringify(item, null, 2))
    .join("\n\n");

  try {
    const summary = await generateStructuredJson<
      Omit<DebriefSummary, "airtableSync">
    >({
      systemInstruction:
        "You are an interview debrief coach. Return strict JSON only.",
      prompt: `
Create a final interview debrief in strict JSON.
Summarize the full interview performance with candid but constructive feedback.

Transcript and evaluations:
${structuredTranscript}
`.trim(),
      schema: DebriefSummarySchema,
    });

    return {
      ...summary,
      overallScore:
        summary.overallScore ||
        Number(
          average(
            completedTurns.map(
              (turn) => turn.hiddenEvaluation?.scoreOverall ?? 0,
            ),
          ).toFixed(1),
        ),
      airtableSync: syncStats,
    };
  } catch {
    return summarizeDeterministically(session, syncStats);
  }
}
