import { InterviewSession } from "@/lib/types";

export function interviewSetupPrompt(session: InterviewSession) {
  return `
Interview context:
- Audience / employer: ${session.audience ?? "Not provided"}
- Company: ${session.company ?? "Not provided"}
- Role: ${session.role ?? "Not provided"}
- Interview style: ${session.interviewType ?? "mixed"}
- Interviewer persona: ${session.interviewerPersona ?? "Professional hiring manager"}
- Focus areas: ${session.focusAreas ?? "General fit and readiness"}
- Job description notes: ${session.jobDescription ?? "Not provided"}
- Resume highlights: ${session.resumeHighlights ?? "Not provided"}
`.trim();
}
