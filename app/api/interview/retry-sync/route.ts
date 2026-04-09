import { NextResponse } from "next/server";
import { InterviewEndSchema } from "@/lib/schemas";
import { retryAirtableSync } from "@/lib/interviewService";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const input = InterviewEndSchema.parse(body);
    const session = await retryAirtableSync(input.sessionId);

    return NextResponse.json({ session });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to retry Airtable sync.",
      },
      { status: 400 },
    );
  }
}
