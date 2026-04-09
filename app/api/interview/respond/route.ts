import { NextResponse } from "next/server";
import { InterviewRespondSchema } from "@/lib/schemas";
import { respondToInterview } from "@/lib/interviewService";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const input = InterviewRespondSchema.parse(body);
    const result = await respondToInterview(input);

    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to process interview response.",
      },
      { status: 400 },
    );
  }
}
