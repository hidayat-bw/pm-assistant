import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { decrypt } from "@/lib/encryption";

export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get GitHub token
    const githubKey = await prisma.apiKey.findFirst({
      where: {
        userId: user.id,
        provider: "github",
      },
    });

    if (!githubKey) {
      return NextResponse.json({ error: "GitHub not configured" }, { status: 400 });
    }

    const token = decrypt(githubKey.key, githubKey.iv);
    const org = githubKey.org;

    // Fetch repositories
    const url = org
      ? `https://api.github.com/orgs/${org}/repos?per_page=50&sort=updated`
      : "https://api.github.com/user/repos?per_page=50&sort=updated";

    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
      },
    });

    if (!response.ok) {
      return NextResponse.json({ error: "Failed to fetch repositories" }, { status: response.status });
    }

    const data = await response.json();

    const repos = data.map((repo: { full_name: string; name: string; description: string | null }) => ({
      full_name: repo.full_name,
      name: repo.name,
      description: repo.description,
    }));

    return NextResponse.json({ repos });
  } catch (error) {
    console.error("Error fetching repositories:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
