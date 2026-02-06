import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { decrypt } from "@/lib/encryption";

const BRD_TEMPLATE = `# BRD: [Feature/Initiative Name]

> **Status:** Draft
> **Client:** [Client Name]
> **Author:** Auto-generated from discovery session
> **Created:** [Date]
> **Recording:** [Start Time] - [End Time]

---

## Business Context

[Summarize the background and current situation discussed]

---

## Problem Statement

### The Problem

[Clear, concise statement of the problem being discussed]

### Who is Affected

- **[User type 1]**: [How they are affected]

### Impact of Inaction

[What happens if we don't solve this problem?]

---

## Proposed Solution (High-Level)

[2-3 paragraphs describing the proposed solution from a business perspective]

---

## Success Metrics

| Metric | Current State | Target | Measurement Method |
|--------|--------------|--------|-------------------|
| [Metric 1] | [Current value] | [Target value] | [How measured] |

---

## Stakeholders

### Decision Makers

| Role | Name | Responsibility |
|------|------|----------------|
| Product Owner | [Name] | Final approval |
| Engineering Lead | [Name] | Technical feasibility |

---

## Constraints

### Technical

[Known technical constraints mentioned in the conversation]

### Timeline

[Timeline constraints if mentioned]

---

## Risks and Mitigations

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| [Risk 1] | Low/Med/High | Low/Med/High | [Mitigation strategy] |

---

## Open Questions

1. [Question from the conversation]

---

## Raw Transcript Notes

Key points extracted from the discovery session:
- [Key point 1]
- [Key point 2]

---

*This BRD will be used to create a Product Requirement Document (PRD) with technical specifications.*`;

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const {
      sessionId,
      clientName,
      projectName,
      transcript,
      startTime,
      endTime,
      selectedRepos,
    } = await request.json();

    if (!transcript) {
      return NextResponse.json({ error: "Transcript is required" }, { status: 400 });
    }

    // Get Claude API key
    const claudeKey = await prisma.apiKey.findFirst({
      where: {
        userId: user.id,
        provider: "claude",
      },
    });

    if (!claudeKey) {
      return NextResponse.json({ error: "Claude API key not configured" }, { status: 400 });
    }

    const apiKey = decrypt(claudeKey.key, claudeKey.iv);
    const model = claudeKey.model || "claude-sonnet-4-20250514";

    const startTimeStr = startTime ? new Date(startTime).toLocaleString() : "N/A";
    const endTimeStr = endTime ? new Date(endTime).toLocaleString() : "N/A";

    let repoContext = "";
    if (selectedRepos && selectedRepos.length > 0) {
      repoContext = `

Relevant repositories to consider for existing features:
${selectedRepos.map((r: string) => `- ${r}`).join("\n")}

Before suggesting new features, consider whether similar functionality might already exist in these repositories.`;
    }

    const prompt = `You are a Product Manager assistant. Convert the following customer discovery session transcript into a Business Requirement Document (BRD).

Session Information:
- Client: ${clientName || "Unknown"}
- Project: ${projectName || "TBD"}
- Recording Start: ${startTimeStr}
- Recording End: ${endTimeStr}
${repoContext}

Use this exact markdown format for the BRD:

${BRD_TEMPLATE}

Replace all placeholder text with actual content extracted from the transcript. Be comprehensive but concise.

IMPORTANT GUIDELINES:
1. Extract actual information from the transcript - don't make up details
2. If information is not available in the transcript, mark it as "TBD" or "To be determined"
3. Capture the main business problem and proposed solution
4. Note any constraints, timeline expectations, or risks mentioned
5. Include any open questions that came up during the discussion
6. The "Raw Transcript Notes" section should contain key bullet points from the conversation

TRANSCRIPT:
"""
${transcript}
"""

Generate the complete BRD now:`;

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model,
        max_tokens: 4096,
        messages: [{ role: "user", content: prompt }],
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      console.error("Claude API error:", errorData);
      return NextResponse.json(
        { error: errorData.error?.message || "Failed to generate BRD" },
        { status: response.status }
      );
    }

    const data = await response.json();
    const brdContent = data.content[0].text;

    // Extract title from generated BRD
    const titleMatch = brdContent.match(/^# BRD: (.+)$/m);
    const title = titleMatch ? titleMatch[1].trim() : `${clientName || "Unknown"} - Discovery Session`;

    // Save to database
    const brd = await prisma.brd.create({
      data: {
        userId: user.id,
        sessionId: sessionId || null,
        title,
        content: brdContent,
        status: "draft",
        clientName: clientName || null,
        selectedRepos: selectedRepos || [],
      },
    });

    return NextResponse.json({ content: brdContent, brdId: brd.id });
  } catch (error) {
    console.error("Error generating BRD:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
