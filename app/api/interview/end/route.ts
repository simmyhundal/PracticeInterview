import { NextResponse } from "next/server";
import { InterviewEndSchema } from "@/lib/schemas";
import { endInterview } from "@/lib/interviewService";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const input = InterviewEndSchema.parse(body);
    const result = await endInterview(input.sessionId);

    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to end interview.",
      },
      { status: 400 },
    );
  }
}
