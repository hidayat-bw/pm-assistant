import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const apiKeys = await prisma.apiKey.findMany({
      where: { userId: user.id },
      select: { provider: true, model: true, org: true },
    });

    type ApiKeySelect = { provider: string; model: string | null; org: string | null };
    const claudeKey = apiKeys.find((k: ApiKeySelect) => k.provider === "claude");
    const whisperGroq = apiKeys.find((k: ApiKeySelect) => k.provider === "whisper_groq");
    const whisperOpenai = apiKeys.find((k: ApiKeySelect) => k.provider === "whisper_openai");
    const githubKey = apiKeys.find((k: ApiKeySelect) => k.provider === "github");

    return NextResponse.json({
      claude: !!claudeKey,
      claudeModel: claudeKey?.model,
      whisper: !!(whisperGroq || whisperOpenai),
      whisperService: whisperGroq ? "groq" : whisperOpenai ? "openai" : undefined,
      github: !!githubKey,
      githubOrg: githubKey?.org,
    });
  } catch (error) {
    console.error("Error fetching API status:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
