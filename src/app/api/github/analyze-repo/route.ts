import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { decrypt } from "@/lib/encryption";

// File extensions to include in analysis
const CODE_EXTENSIONS = [
  ".ts", ".tsx", ".js", ".jsx", ".py", ".go", ".rs", ".java", ".kt",
  ".rb", ".php", ".cs", ".swift", ".vue", ".svelte"
];

// Files/directories to ignore
const IGNORE_PATTERNS = [
  "node_modules", ".git", "dist", "build", ".next", "__pycache__",
  "vendor", "coverage", ".cache", "test", "tests", "__tests__",
  ".d.ts", ".min.js", ".map", "package-lock.json", "yarn.lock"
];

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { repos, brdContent, maxFiles = 15 } = await request.json();

    if (!repos || !Array.isArray(repos) || repos.length === 0) {
      return NextResponse.json({ error: "No repositories specified" }, { status: 400 });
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

    // Analyze each repo and collect relevant files
    const allFiles: { repo: string; path: string; content: string }[] = [];

    for (const repoFullName of repos) {
      try {
        // Get repo tree
        const treeResponse = await fetch(
          `https://api.github.com/repos/${repoFullName}/git/trees/main?recursive=1`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: "application/vnd.github+json",
            },
          }
        );

        // Try HEAD branch if main doesn't exist
        let treeData;
        if (!treeResponse.ok) {
          const headResponse = await fetch(
            `https://api.github.com/repos/${repoFullName}/git/trees/HEAD?recursive=1`,
            {
              headers: {
                Authorization: `Bearer ${token}`,
                Accept: "application/vnd.github+json",
              },
            }
          );
          if (!headResponse.ok) continue;
          treeData = await headResponse.json();
        } else {
          treeData = await treeResponse.json();
        }

        if (!treeData.tree) continue;

        // Filter to relevant code files
        const codeFiles = treeData.tree
          .filter((item: { type: string; path: string; size?: number }) => {
            if (item.type !== "blob") return false;
            if (item.size && item.size > 100000) return false; // Skip files > 100KB

            // Check extension
            const hasCodeExtension = CODE_EXTENSIONS.some(ext => item.path.endsWith(ext));
            if (!hasCodeExtension) return false;

            // Check ignore patterns
            const isIgnored = IGNORE_PATTERNS.some(pattern =>
              item.path.toLowerCase().includes(pattern.toLowerCase())
            );
            if (isIgnored) return false;

            return true;
          })
          .map((item: { path: string }) => item.path);

        // Score files by relevance to BRD if provided
        let relevantFiles = codeFiles;
        if (brdContent) {
          // Extract keywords from BRD
          const keywords = extractKeywords(brdContent);

          // Score each file
          const scoredFiles = codeFiles.map((path: string) => {
            const score = scoreFileRelevance(path, keywords);
            return { path, score };
          });

          // Sort by score and take top files
          scoredFiles.sort((a: { score: number }, b: { score: number }) => b.score - a.score);
          relevantFiles = scoredFiles
            .filter((f: { score: number }) => f.score > 0)
            .slice(0, Math.ceil(maxFiles / repos.length))
            .map((f: { path: string }) => f.path);
        } else {
          // Take first N files from important directories
          relevantFiles = prioritizeFiles(codeFiles).slice(0, Math.ceil(maxFiles / repos.length));
        }

        // Fetch file contents
        for (const filePath of relevantFiles) {
          try {
            const contentResponse = await fetch(
              `https://api.github.com/repos/${repoFullName}/contents/${filePath}`,
              {
                headers: {
                  Authorization: `Bearer ${token}`,
                  Accept: "application/vnd.github.raw+json",
                },
              }
            );

            if (contentResponse.ok) {
              const content = await contentResponse.text();
              // Truncate if too long
              const truncatedContent = content.length > 5000
                ? content.substring(0, 5000) + "\n... [truncated]"
                : content;

              allFiles.push({
                repo: repoFullName,
                path: filePath,
                content: truncatedContent,
              });
            }
          } catch {
            // Skip files that fail to fetch
          }

          // Rate limiting
          await new Promise(resolve => setTimeout(resolve, 100));
        }
      } catch {
        // Skip repos that fail to analyze
      }
    }

    return NextResponse.json({
      files: allFiles,
      totalFiles: allFiles.length,
    });
  } catch (error) {
    console.error("Error analyzing repos:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

function extractKeywords(brdContent: string): string[] {
  // Extract potential keywords from BRD content
  const commonWords = new Set([
    "the", "a", "an", "and", "or", "but", "is", "are", "was", "were",
    "be", "been", "being", "have", "has", "had", "do", "does", "did",
    "will", "would", "could", "should", "may", "might", "must", "can",
    "for", "of", "to", "from", "by", "with", "at", "in", "on", "as",
    "this", "that", "these", "those", "it", "its", "they", "them",
    "we", "our", "you", "your", "user", "users", "system", "feature",
    "need", "needs", "want", "wants", "should", "must", "will"
  ]);

  const words = brdContent.toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(word => word.length > 3 && !commonWords.has(word));

  // Count frequency
  const frequency: Record<string, number> = {};
  for (const word of words) {
    frequency[word] = (frequency[word] || 0) + 1;
  }

  // Return top keywords
  return Object.entries(frequency)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 30)
    .map(([word]) => word);
}

function scoreFileRelevance(filePath: string, keywords: string[]): number {
  const pathLower = filePath.toLowerCase();
  let score = 0;

  for (const keyword of keywords) {
    if (pathLower.includes(keyword)) {
      score += 2;
    }
  }

  // Boost important file types
  if (pathLower.includes("api")) score += 1;
  if (pathLower.includes("service")) score += 1;
  if (pathLower.includes("controller")) score += 1;
  if (pathLower.includes("model")) score += 1;
  if (pathLower.includes("schema")) score += 1;
  if (pathLower.includes("route")) score += 1;

  return score;
}

function prioritizeFiles(files: string[]): string[] {
  // Prioritize files that are likely important
  const priorities = [
    "api", "route", "controller", "service", "model",
    "schema", "handler", "middleware", "utils", "lib",
    "src/app", "src/pages", "src/components"
  ];

  return files.sort((a, b) => {
    const aScore = priorities.findIndex(p => a.toLowerCase().includes(p));
    const bScore = priorities.findIndex(p => b.toLowerCase().includes(p));

    // Higher priority (lower index) comes first
    if (aScore !== -1 && bScore !== -1) return aScore - bScore;
    if (aScore !== -1) return -1;
    if (bScore !== -1) return 1;
    return 0;
  });
}
