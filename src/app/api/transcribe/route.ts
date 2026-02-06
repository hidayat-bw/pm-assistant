import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { decrypt } from "@/lib/encryption";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get Whisper API key
    const whisperKey = await prisma.apiKey.findFirst({
      where: {
        userId: user.id,
        provider: { in: ["whisper_groq", "whisper_openai"] },
      },
    });

    if (!whisperKey) {
      return NextResponse.json({ error: "Whisper API key not configured" }, { status: 400 });
    }

    const apiKey = decrypt(whisperKey.key, whisperKey.iv);
    const isGroq = whisperKey.provider === "whisper_groq";

    // Get audio from form data
    const formData = await request.formData();
    const audioFile = formData.get("audio") as File;

    if (!audioFile) {
      return NextResponse.json({ error: "No audio file provided" }, { status: 400 });
    }

    // Prepare request to Whisper API
    const whisperFormData = new FormData();
    whisperFormData.append("file", audioFile);
    whisperFormData.append("model", isGroq ? "whisper-large-v3-turbo" : "whisper-1");

    const whisperUrl = isGroq
      ? "https://api.groq.com/openai/v1/audio/transcriptions"
      : "https://api.openai.com/v1/audio/transcriptions";

    const response = await fetch(whisperUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: whisperFormData,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      console.error("Whisper API error:", errorData);
      return NextResponse.json(
        { error: errorData.error?.message || "Transcription failed" },
        { status: response.status }
      );
    }

    const data = await response.json();

    return NextResponse.json({ text: data.text });
  } catch (error) {
    console.error("Error in transcription:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
