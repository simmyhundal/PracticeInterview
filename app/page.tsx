"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { DebriefSummary, InterviewSession } from "@/lib/types";

type SpeechRecognitionInstance = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type SpeechRecognitionEventLike = {
  resultIndex: number;
  results: ArrayLike<{
    0: {
      transcript: string;
    };
  }>;
};

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  }
}

type StartResponse = {
  session: InterviewSession;
  currentQuestion: string;
  progress: {
    current: number;
    total: number;
  };
};

type RespondResponse =
  | {
      done: false;
      nextQuestion: string;
      progress: {
        current: number;
        total: number;
      };
    }
  | {
      done: true;
      progress: {
        current: number;
        total: number;
      };
    };

type EndResponse = {
  session: InterviewSession;
  summary: DebriefSummary;
};

type ErrorResponse = {
  error: string;
};

const interviewTypeOptions = [
  "behavioral",
  "fit",
  "case-style light",
  "technical/product",
  "mixed",
];

const initialForm = {
  audience: "",
  company: "",
  role: "",
  interviewType: "mixed",
  totalQuestions: "6",
  jobDescription: "",
  resumeHighlights: "",
  interviewerPersona: "",
  focusAreas: "",
};

export default function HomePage() {
  const [phase, setPhase] = useState<"setup" | "interview" | "debrief">("setup");
  const [form, setForm] = useState(initialForm);
  const [session, setSession] = useState<InterviewSession | null>(null);
  const [currentQuestion, setCurrentQuestion] = useState("");
  const [response, setResponse] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [summary, setSummary] = useState<DebriefSummary | null>(null);
  const [savingLabel, setSavingLabel] = useState("");
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState("");
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const transcriptBaseRef = useRef("");

  const completedTurns = useMemo(
    () => session?.transcript.filter((turn) => turn.response) ?? [],
    [session],
  );

  useEffect(() => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";

    recognition.onresult = (event) => {
      let transcript = "";

      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        transcript += event.results[index][0]?.transcript ?? "";
      }

      setResponse(
        `${transcriptBaseRef.current}${transcript}`.replace(/\s+/g, " ").trim(),
      );
    };

    recognition.onerror = (event) => {
      setIsRecording(false);
      setVoiceStatus(
        event.error === "not-allowed"
          ? "Microphone access was blocked. Please allow microphone access and try again."
          : "Voice capture stopped unexpectedly. You can try again or type your answer.",
      );
    };

    recognition.onend = () => {
      setIsRecording(false);
      setVoiceStatus((current) =>
        current === "Listening..."
          ? "Voice memo captured. Review the text before submitting."
          : current,
      );
    };

    recognitionRef.current = recognition;
    setVoiceSupported(true);

    return () => {
      recognition.stop();
      recognitionRef.current = null;
    };
  }, []);

  function getErrorMessage(data: unknown, fallback: string) {
    if (
      typeof data === "object" &&
      data !== null &&
      "error" in data &&
      typeof (data as ErrorResponse).error === "string"
    ) {
      return (data as ErrorResponse).error;
    }

    return fallback;
  }

  async function start() {
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/interview/start", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...form,
          totalQuestions: Number(form.totalQuestions),
        }),
      });
      const data = (await res.json()) as StartResponse | ErrorResponse;

      if (!res.ok || "error" in data) {
        throw new Error(getErrorMessage(data, "Unable to start interview."));
      }

      setSession(data.session);
      setCurrentQuestion(data.currentQuestion);
      setResponse("");
      setPhase("interview");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to start interview.");
    } finally {
      setLoading(false);
    }
  }

  async function submitResponse() {
    if (!session || !response.trim()) {
      return;
    }

    setLoading(true);
    setSavingLabel("Saving your answer and preparing the next question...");
    setError("");

    try {
      const res = await fetch("/api/interview/respond", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          sessionId: session.sessionId,
          response,
        }),
      });
      const data = (await res.json()) as RespondResponse | ErrorResponse;

      if (!res.ok || "error" in data) {
        throw new Error(getErrorMessage(data, "Unable to submit response."));
      }

      if (data.done) {
        setSession((current) =>
          current
            ? {
                ...current,
                status: "completed",
                transcript: current.transcript.map((turn, index) =>
                  index === current.currentQuestionIndex - 1
                    ? { ...turn, response }
                    : turn,
                ),
              }
            : current,
        );
        setResponse("");
        await finishInterview(session.sessionId);
        return;
      }

      setSession((current) => {
        if (!current) {
          return current;
        }

        const answeredQuestionNumber = current.currentQuestionIndex;
        const updatedTranscript = current.transcript.map((turn, index) =>
          index === answeredQuestionNumber - 1 ? { ...turn, response } : turn,
        );

        updatedTranscript.push({
          turnId: `client_preview_${data.progress.current}`,
          questionNumber: data.progress.current,
          question: data.nextQuestion,
          response: "",
        });

        return {
          ...current,
          currentQuestionIndex: data.progress.current,
          transcript: updatedTranscript,
        };
      });
      setCurrentQuestion(data.nextQuestion);
      setResponse("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to submit response.");
    } finally {
      setLoading(false);
      setSavingLabel("");
    }
  }

  async function finishInterview(sessionId = session?.sessionId) {
    if (!sessionId) {
      return;
    }

    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/interview/end", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ sessionId }),
      });
      const data = (await res.json()) as EndResponse | ErrorResponse;

      if (!res.ok || "error" in data) {
        throw new Error(getErrorMessage(data, "Unable to end interview."));
      }

      setSession(data.session);
      setSummary(data.summary);
      setPhase("debrief");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to end interview.");
    } finally {
      setLoading(false);
      setSavingLabel("");
    }
  }

  async function retrySync() {
    if (!session) {
      return;
    }

    setLoading(true);
    setSavingLabel("Retrying Airtable sync...");

    try {
      const res = await fetch("/api/interview/retry-sync", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ sessionId: session.sessionId }),
      });
      const data = (await res.json()) as { session: InterviewSession } | ErrorResponse;

      if (!res.ok || "error" in data) {
        throw new Error(getErrorMessage(data, "Unable to retry sync."));
      }

      setSession(data.session);
      await finishInterview(data.session.sessionId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to retry sync.");
    } finally {
      setLoading(false);
      setSavingLabel("");
    }
  }

  function exportJson() {
    if (!session || !summary) {
      return;
    }

    const blob = new Blob([JSON.stringify({ session, summary }, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${session.sessionId}-debrief.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function copyText(value: string) {
    await navigator.clipboard.writeText(value);
  }

  function startVoiceMemo() {
    if (!recognitionRef.current || isRecording || loading) {
      return;
    }

    transcriptBaseRef.current = response.trim() ? `${response.trim()} ` : "";
    setVoiceStatus("Listening...");
    setIsRecording(true);
    recognitionRef.current.start();
  }

  function stopVoiceMemo() {
    recognitionRef.current?.stop();
    setIsRecording(false);
  }

  return (
    <main className="shell">
      <section className={`hero ${phase === "interview" ? "heroCompact" : ""}`}>
        <p className="eyebrow">AI Mock Interviews</p>
        <h1>Practice a realistic interview. Reveal feedback only when the interview ends.</h1>
        <p className="lede">
          Gemini runs the interviewer and hidden evaluator. Airtable stores one record
          per question-response pair.
        </p>
      </section>

      {error ? <div className="banner error">{error}</div> : null}
      {savingLabel ? <div className="banner info">{savingLabel}</div> : null}

      {phase === "setup" ? (
        <section className="panel">
          <div className="panelHeader">
            <h2>Setup Interview</h2>
            <p>Configure the audience, interview style, and source notes.</p>
          </div>

          <div className="grid two">
            <label>
              Audience
              <input
                value={form.audience}
                onChange={(event) =>
                  setForm((current) => ({ ...current, audience: event.target.value }))
                }
                placeholder="BCG, Bain, McKinsey, Biolevate..."
              />
            </label>

            <label>
              Role
              <input
                value={form.role}
                onChange={(event) =>
                  setForm((current) => ({ ...current, role: event.target.value }))
                }
                placeholder="Product Manager, Consultant..."
              />
            </label>

            <label>
              Company
              <input
                value={form.company}
                onChange={(event) =>
                  setForm((current) => ({ ...current, company: event.target.value }))
                }
                placeholder="Optional if different from audience"
              />
            </label>

            <label>
              Interview style
              <select
                value={form.interviewType}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    interviewType: event.target.value,
                  }))
                }
              >
                {interviewTypeOptions.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Number of questions
              <input
                type="number"
                min={1}
                max={20}
                value={form.totalQuestions}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    totalQuestions: event.target.value,
                  }))
                }
              />
            </label>

            <label>
              Interviewer persona
              <input
                value={form.interviewerPersona}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    interviewerPersona: event.target.value,
                  }))
                }
                placeholder="Sharp but fair hiring manager"
              />
            </label>
          </div>

          <div className="grid">
            <label>
              Focus areas
              <input
                value={form.focusAreas}
                onChange={(event) =>
                  setForm((current) => ({ ...current, focusAreas: event.target.value }))
                }
                placeholder="Leadership, product sense, concise storytelling..."
              />
            </label>

            <label>
              Job description / notes
              <textarea
                rows={5}
                value={form.jobDescription}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    jobDescription: event.target.value,
                  }))
                }
                placeholder="Paste role requirements or interview notes"
              />
            </label>

            <label>
              Resume highlights
              <textarea
                rows={5}
                value={form.resumeHighlights}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    resumeHighlights: event.target.value,
                  }))
                }
                placeholder="Paste the achievements you want the interviewer to probe"
              />
            </label>
          </div>

          <div className="actions">
            <button
              className="primary"
              onClick={start}
              disabled={loading || !form.audience.trim()}
            >
              {loading ? "Starting..." : "Start interview"}
            </button>
          </div>
        </section>
      ) : null}

      {phase === "interview" && session ? (
        <section className="panel">
          <div className="panelHeader row">
            <div>
              <h2>Live Interview</h2>
              <p>
                Question {session.currentQuestionIndex} of {session.totalQuestions}
              </p>
            </div>
            <button className="ghost" onClick={() => finishInterview()} disabled={loading}>
              End interview early
            </button>
          </div>

          <div className="progressBar">
            <span
              style={{
                width: `${(session.currentQuestionIndex / session.totalQuestions) * 100}%`,
              }}
            />
          </div>

          <div className="chat">
            {completedTurns.map((turn) => (
              <div key={turn.turnId} className="chatHistory">
                <div className="bubble interviewer">
                  <span className="speaker">Interviewer</span>
                  <p>{turn.question}</p>
                </div>
                <div className="bubble candidate">
                  <span className="speaker">You</span>
                  <p>{turn.response}</p>
                </div>
              </div>
            ))}

            <div className="bubble interviewer active">
              <span className="speaker">Interviewer</span>
              <p>{currentQuestion}</p>
            </div>
          </div>

          <label>
            Your answer
            <div className="voiceRow">
              {voiceSupported ? (
                <>
                  <button
                    type="button"
                    className={isRecording ? "recording" : "ghost"}
                    onClick={isRecording ? stopVoiceMemo : startVoiceMemo}
                    disabled={loading}
                  >
                    {isRecording ? "Stop voice memo" : "Record voice memo"}
                  </button>
                  <span className="muted">
                    {voiceStatus || "Use your microphone to dictate your answer."}
                  </span>
                </>
              ) : (
                <span className="muted">
                  Voice memo is not supported in this browser. You can still type your answer.
                </span>
              )}
            </div>
            <textarea
              rows={8}
              value={response}
              onChange={(event) => {
                setResponse(event.target.value);
                setVoiceStatus("");
              }}
              placeholder="Type your answer here..."
            />
          </label>

          <div className="actions">
            <button
              className="primary"
              onClick={submitResponse}
              disabled={loading || !response.trim()}
            >
              {loading ? "Submitting..." : "Submit answer"}
            </button>
          </div>
        </section>
      ) : null}

      {phase === "debrief" && session && summary ? (
        <section className="panel">
          <div className="panelHeader row">
            <div>
              <h2>Interview Debrief</h2>
              <p>
                Overall score {summary.overallScore}/10 · Hiring signal {summary.hiringSignal}
              </p>
            </div>
            <div className="actionRow">
              <button className="ghost" onClick={retrySync} disabled={loading}>
                Retry sync to Airtable
              </button>
              <button className="ghost" onClick={exportJson}>
                Export JSON
              </button>
            </div>
          </div>

          <div className="summaryGrid">
            <article className="card">
              <h3>Overall feedback</h3>
              <p>{summary.overallSummary}</p>
              <p className="muted">{summary.recommendedNextStep}</p>
            </article>
            <article className="card">
              <h3>Airtable sync</h3>
              <p>Synced: {summary.airtableSync.synced}</p>
              <p>Pending: {summary.airtableSync.pending}</p>
              <p>Failed: {summary.airtableSync.failed}</p>
            </article>
            <article className="card">
              <h3>Top strengths</h3>
              <ul>
                {summary.topStrengths.map((strength) => (
                  <li key={strength}>{strength}</li>
                ))}
              </ul>
            </article>
            <article className="card">
              <h3>Improvement areas</h3>
              <ul>
                {summary.topImprovements.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </article>
          </div>

          <div className="debriefList">
            {session.transcript
              .filter((turn) => turn.response && turn.hiddenEvaluation)
              .map((turn) => (
                <article key={turn.turnId} className="turnCard">
                  <div className="turnHeader">
                    <div>
                      <h3>Question {turn.questionNumber}</h3>
                      <p>{turn.question}</p>
                    </div>
                    <div className="scorePill">
                      {turn.hiddenEvaluation?.scoreOverall ?? 0}/10
                    </div>
                  </div>
                  <div className="turnBody">
                    <p>
                      <strong>Your answer:</strong> {turn.response}
                    </p>
                    <p>
                      <strong>Feedback:</strong> {turn.hiddenEvaluation?.feedback}
                    </p>
                    <p>
                      <strong>Strengths:</strong>{" "}
                      {turn.hiddenEvaluation?.strengths.join(", ")}
                    </p>
                    <p>
                      <strong>Improvements:</strong>{" "}
                      {turn.hiddenEvaluation?.improvements.join(", ")}
                    </p>
                    <p>
                      <strong>Refined answer:</strong>{" "}
                      {turn.hiddenEvaluation?.refinedInterviewResponse}
                    </p>
                    <p>
                      <strong>Updated stronger answer:</strong>{" "}
                      {turn.hiddenEvaluation?.updatedResponse}
                    </p>
                    <button
                      className="ghost"
                      onClick={() => copyText(turn.hiddenEvaluation?.updatedResponse ?? "")}
                    >
                      Copy refined answer
                    </button>
                    <p className="muted">
                      Airtable: {turn.airtableSynced ? "synced" : "not synced"}
                    </p>
                  </div>
                </article>
              ))}
          </div>
        </section>
      ) : null}
    </main>
  );
}
