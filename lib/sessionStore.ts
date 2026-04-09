import { InterviewSession } from "@/lib/types";

declare global {
  // Keep interview sessions alive across Next.js dev hot reloads.
  // eslint-disable-next-line no-var
  var __practiceInterviewSessions__: Map<string, InterviewSession> | undefined;
}

const sessions =
  globalThis.__practiceInterviewSessions__ ??
  new Map<string, InterviewSession>();

if (!globalThis.__practiceInterviewSessions__) {
  globalThis.__practiceInterviewSessions__ = sessions;
}

export const sessionStore = {
  create(session: InterviewSession) {
    sessions.set(session.sessionId, session);
    return session;
  },

  get(sessionId: string) {
    return sessions.get(sessionId);
  },

  save(session: InterviewSession) {
    sessions.set(session.sessionId, session);
    return session;
  },
};
