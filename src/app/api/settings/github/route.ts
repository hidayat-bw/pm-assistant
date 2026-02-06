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

    const { token, org } = await request.json();

    if (!token || typeof token !== "string") {
      return NextResponse.json({ error: "Invalid GitHub token" }, { status: 400 });
    }

    // Validate token format
    if (!token.startsWith("ghp_") && !token.startsWith("github_pat_")) {
      return NextResponse.json({ error: "Invalid GitHub token format" }, { status: 400 });
    }

    // Test the token
    try {
      const testUrl = org
        ? `https://api.github.com/orgs/${org}/repos?per_page=1`
        : "https://api.github.com/user";

      const testResponse = await fetch(testUrl, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github+json",
        },
      });

      if (!testResponse.ok) {
        if (testResponse.status === 401) {
          return NextResponse.json({ error: "Invalid GitHub token" }, { status: 400 });
        }
        if (testResponse.status === 404 && org) {
          return NextResponse.json({ error: `Organization "${org}" not found or not accessible` }, { status: 400 });
        }
        return NextResponse.json({ error: "Failed to verify GitHub token" }, { status: 400 });
      }
    } catch {
      return NextResponse.json({ error: "Failed to verify GitHub token" }, { status: 400 });
    }

    // Encrypt and save
    const { encrypted, iv } = encrypt(token);

    await prisma.apiKey.upsert({
      where: {
        userId_provider: {
          userId: user.id,
          provider: "github",
        },
      },
      update: {
        key: encrypted,
        iv,
        org: org || null,
      },
      create: {
        userId: user.id,
        provider: "github",
        key: encrypted,
        iv,
        org: org || null,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error saving GitHub settings:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
