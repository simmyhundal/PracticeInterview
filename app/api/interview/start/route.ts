import { NextResponse } from "next/server";
import { InterviewStartSchema } from "@/lib/schemas";
import { startInterview } from "@/lib/interviewService";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const input = InterviewStartSchema.parse({
      ...body,
      totalQuestions: Number(body.totalQuestions),
    });
    const result = await startInterview(input);

    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to start interview.",
      },
      { status: 400 },
    );
  }
}
