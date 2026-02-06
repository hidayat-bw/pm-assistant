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

    const { key, model } = await request.json();

    if (!key || typeof key !== "string") {
      return NextResponse.json({ error: "Invalid API key" }, { status: 400 });
    }

    // Validate key format
    if (!key.startsWith("sk-ant-")) {
      return NextResponse.json({ error: "Invalid Claude API key format" }, { status: 400 });
    }

    // Test the key with a simple API call
    try {
      const testResponse = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": key,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: model || "claude-sonnet-4-20250514",
          max_tokens: 10,
          messages: [{ role: "user", content: "test" }],
        }),
      });

      if (!testResponse.ok && testResponse.status !== 400) {
        // 400 might be content filter, which is fine
        const errorData = await testResponse.json().catch(() => ({}));
        if (testResponse.status === 401) {
          return NextResponse.json({ error: "Invalid API key" }, { status: 400 });
        }
        console.error("Claude API test failed:", errorData);
      }
    } catch {
      // Continue anyway - network issues shouldn't block saving
    }

    // Encrypt and save
    const { encrypted, iv } = encrypt(key);

    await prisma.apiKey.upsert({
      where: {
        userId_provider: {
          userId: user.id,
          provider: "claude",
        },
      },
      update: {
        key: encrypted,
        iv,
        model: model || "claude-sonnet-4-20250514",
      },
      create: {
        userId: user.id,
        provider: "claude",
        key: encrypted,
        iv,
        model: model || "claude-sonnet-4-20250514",
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error saving Claude settings:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
