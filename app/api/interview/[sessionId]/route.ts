import { NextResponse } from "next/server";
import { getSession } from "@/lib/interviewService";

export async function GET(
  _request: Request,
  context: { params: Promise<{ sessionId: string }> },
) {
  try {
    const { sessionId } = await context.params;
    const session = getSession(sessionId);
    return NextResponse.json({ session });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Interview session not found.",
      },
      { status: 404 },
    );
  }
}
