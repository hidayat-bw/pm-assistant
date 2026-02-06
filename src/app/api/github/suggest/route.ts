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

    const { transcript, repos } = await request.json();

    if (!transcript || !repos) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    // Get Claude API key
    const claudeKey = await prisma.apiKey.findFirst({
      where: {
        userId: user.id,
        provider: "claude",
      },
    });

    if (!claudeKey) {
      return NextResponse.json({ suggested: [] });
    }

    const apiKey = decrypt(claudeKey.key, claudeKey.iv);
    const model = claudeKey.model || "claude-sonnet-4-20250514";

    const repoList = repos.map((r: { name: string; description: string | null }) =>
      `- ${r.name}: ${r.description || "No description"}`
    ).join("\n");

    const prompt = `Analyze this customer discovery transcript and identify which repositories are most relevant.

TRANSCRIPT:
"""
${transcript}
"""

AVAILABLE REPOSITORIES:
${repoList}

Based on the transcript content, identify which repositories would be relevant for implementing features or understanding existing systems mentioned in the conversation.

Return ONLY a JSON array of repository names that are relevant. Example: ["repo-name-1", "repo-name-2"]

If no repositories seem relevant, return an empty array: []

Return ONLY the JSON array, no other text.`;

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model,
        max_tokens: 500,
        messages: [{ role: "user", content: prompt }],
      }),
    });

    if (!response.ok) {
      console.error("Claude API error:", await response.text());
      return NextResponse.json({ suggested: [] });
    }

    const data = await response.json();
    const text = data.content[0].text.trim();

    // Parse JSON array from response
    const jsonMatch = text.match(/\[[\s\S]*?\]/);
    if (jsonMatch) {
      const suggestedNames: string[] = JSON.parse(jsonMatch[0]);
      // Convert repo names to full names
      const suggested = repos
        .filter((r: { name: string }) => suggestedNames.includes(r.name))
        .map((r: { full_name: string }) => r.full_name);

      console.log("AI suggested repo names:", suggestedNames);
      console.log("Matched full_names:", suggested);

      return NextResponse.json({ suggested });
    }

    return NextResponse.json({ suggested: [] });
  } catch (error) {
    console.error("Error suggesting repos:", error);
    return NextResponse.json({ suggested: [] });
  }
}
