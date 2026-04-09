import { z } from "zod";

export const InterviewStartSchema = z.object({
  audience: z.string().min(1),
  company: z.string().optional(),
  role: z.string().optional(),
  interviewType: z.string().min(1),
  totalQuestions: z.number().int().min(1).max(20),
  jobDescription: z.string().optional(),
  resumeHighlights: z.string().optional(),
  interviewerPersona: z.string().optional(),
  focusAreas: z.string().optional(),
});

export const InterviewRespondSchema = z.object({
  sessionId: z.string().min(1),
  response: z.string().min(1),
});

export const InterviewEndSchema = z.object({
  sessionId: z.string().min(1),
});

export const HiddenEvaluationSchema = z.object({
  scoreOverall: z.number().min(0).max(10),
  scoreStructure: z.number().min(0).max(10),
  scoreClarity: z.number().min(0).max(10),
  scoreRelevance: z.number().min(0).max(10),
  scoreConciseness: z.number().min(0).max(10),
  feedback: z.string(),
  airtableFeedback: z.string(),
  refinedInterviewResponse: z.string(),
  updatedResponse: z.string(),
  strengths: z.array(z.string()),
  improvements: z.array(z.string()),
});

export const DebriefSummarySchema = z.object({
  overallSummary: z.string(),
  overallScore: z.number().min(0).max(10),
  topStrengths: z.array(z.string()).min(1),
  topImprovements: z.array(z.string()).min(1),
  hiringSignal: z.enum(["strong", "mixed", "weak"]),
  recommendedNextStep: z.string(),
});
