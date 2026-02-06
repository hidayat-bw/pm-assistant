import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { encrypt } from "@/lib/encryption";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { key, service } = await request.json();

    if (!key || typeof key !== "string") {
      return NextResponse.json({ error: "Invalid API key" }, { status: 400 });
    }

    if (!["groq", "openai"].includes(service)) {
      return NextResponse.json({ error: "Invalid service" }, { status: 400 });
    }

    // Validate key format based on service
    if (service === "groq" && !key.startsWith("gsk_")) {
      return NextResponse.json({ error: "Invalid Groq API key format (should start with gsk_)" }, { status: 400 });
    }

    if (service === "openai" && !key.startsWith("sk-")) {
      return NextResponse.json({ error: "Invalid OpenAI API key format (should start with sk-)" }, { status: 400 });
    }

    // Encrypt and save
    const { encrypted, iv } = encrypt(key);
    const provider = service === "groq" ? "whisper_groq" : "whisper_openai";

    // Remove any existing whisper keys (only keep one)
    await prisma.apiKey.deleteMany({
      where: {
        userId: user.id,
        provider: { in: ["whisper_groq", "whisper_openai"] },
      },
    });

    await prisma.apiKey.create({
      data: {
        userId: user.id,
        provider,
        key: encrypted,
        iv,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error saving Whisper settings:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
