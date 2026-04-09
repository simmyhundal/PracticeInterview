export type InterviewStatus = "setup" | "active" | "completed" | "paused";

export type HiddenEvaluation = {
  scoreOverall: number;
  scoreStructure: number;
  scoreClarity: number;
  scoreRelevance: number;
  scoreConciseness: number;
  feedback: string;
  airtableFeedback: string;
  refinedInterviewResponse: string;
  updatedResponse: string;
  strengths: string[];
  improvements: string[];
};

export type InterviewTurn = {
  turnId: string;
  questionNumber: number;
  question: string;
  response: string;
  hiddenEvaluation?: HiddenEvaluation;
  airtableRecordId?: string;
  airtableSynced?: boolean;
  airtableSyncError?: string;
};

export type InterviewSession = {
  sessionId: string;
  createdAt: string;
  company?: string;
  role?: string;
  audience?: string;
  interviewType?: string;
  interviewerPersona?: string;
  focusAreas?: string;
  jobDescription?: string;
  resumeHighlights?: string;
  totalQuestions: number;
  currentQuestionIndex: number;
  status: InterviewStatus;
  transcript: InterviewTurn[];
};

export type InterviewSetupInput = {
  audience: string;
  company?: string;
  role?: string;
  interviewType: string;
  totalQuestions: number;
  jobDescription?: string;
  resumeHighlights?: string;
  interviewerPersona?: string;
  focusAreas?: string;
};

export type DebriefSummary = {
  overallSummary: string;
  overallScore: number;
  topStrengths: string[];
  topImprovements: string[];
  hiringSignal: "strong" | "mixed" | "weak";
  recommendedNextStep: string;
  airtableSync: {
    synced: number;
    pending: number;
    failed: number;
  };
};
