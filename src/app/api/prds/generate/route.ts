import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { decrypt } from "@/lib/encryption";

const PRD_TEMPLATE = `# PRD: [Feature/Initiative Name]

> **Status:** Draft
> **Author:** Auto-generated from BRD
> **Created:** [Date]
> **Source BRD:** [BRD Reference]

---

## Overview

### Business Context
[From BRD - 2-3 sentences]

### Problem Statement
[From BRD - Clear, concise problem statement]

### Solution Summary
[1-2 paragraphs describing the solution at a product level]

---

## User Stories

### [Story Category]

#### US-1: [User Story Title]

**As a** [user type]
**I want** [capability]
**So that** [benefit]

**Acceptance Criteria:**
- [ ] [Criterion 1]
- [ ] [Criterion 2]

**Priority:** Must Have | Should Have | Nice to Have

---

## Functional Requirements

### FR-1: [Requirement Name]
[Description]

**Validation:**
- [How to verify]

---

## Technical Requirements

### TR-1: [Requirement Name]
[Description]

**Rationale:** [Why this approach]

---

## API Contracts

### [Endpoint Name]

**Endpoint:** \`METHOD /api/v1/resource\`

**Description:** [What this endpoint does]

**Request:**
\`\`\`json
{
  "field": "value"
}
\`\`\`

**Response (200 OK):**
\`\`\`json
{
  "id": "uuid",
  "status": "created"
}
\`\`\`

---

## Data Models

### [Model Name]

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| id | UUID | Yes | Primary identifier |

---

## Epic Breakdown

| ID | Type | Title | Estimate | Dependencies |
|----|------|-------|----------|--------------|
| E1-S1 | Story | [Title] | S/M/L | - |

**Estimate Key:** S = <1 day, M = 1-3 days, L = 3-5 days

---

## Out of Scope
- [Feature] - [Reason]

---

## Dependencies

| Dependency | Type | Status | Notes |
|------------|------|--------|-------|
| [Dep] | Blocker/Related | [Status] | [Notes] |

---

## Success Metrics

| Metric | Target | Measurement |
|--------|--------|-------------|
| [Metric] | [Target] | [How measured] |

---

## Risks and Mitigations

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| [Risk] | Low/Med/High | Low/Med/High | [Strategy] |

---

## Open Questions

| # | Question | Status | Answer |
|---|----------|--------|--------|
| 1 | [Question] | Open | |

---

*This PRD generates GitHub Issues for implementation.*`;

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { brdId, brdContent, codeContext, analyzedRepos } = await request.json();

    if (!brdContent) {
      return NextResponse.json({ error: "BRD content is required" }, { status: 400 });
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

    // Build code context section
    let codeContextSection = "";
    if (codeContext && codeContext.length > 0) {
      codeContextSection = `

## CODEBASE CONTEXT

The following code files from the existing codebase are relevant to this PRD. Use these to understand existing patterns, APIs, and data models:

${codeContext.map((file: { repo: string; path: string; content: string }) => `
### ${file.repo} - ${file.path}
\`\`\`
${file.content}
\`\`\`
`).join("\n")}

IMPORTANT: When generating the PRD, reference existing:
- API patterns and naming conventions
- Data models and field naming
- Service layer architecture
- Error handling patterns
- Authentication/authorization patterns

Ensure the new feature integrates well with the existing codebase.
`;
    }

    const prompt = `You are a Product Manager assistant. Convert the following Business Requirement Document (BRD) into a detailed Product Requirement Document (PRD).

## SOURCE BRD

${brdContent}
${codeContextSection}

## OUTPUT FORMAT

Generate a comprehensive PRD using this template structure:

${PRD_TEMPLATE}

## GUIDELINES

1. Extract and expand information from the BRD
2. Create specific, actionable user stories with clear acceptance criteria
3. Define technical requirements based on the solution described
4. If code context was provided, reference existing patterns:
   - Use existing API naming conventions
   - Match existing data model patterns
   - Follow existing service architecture
5. Create realistic API contracts with proper request/response structures
6. Break down work into epics, stories, and tasks with size estimates
7. Include proper error handling in API contracts
8. Flag dependencies and risks
9. Mark unknowns as "TBD" rather than making up details

Generate the complete PRD now:`;

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model,
        max_tokens: 8192,
        messages: [{ role: "user", content: prompt }],
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      console.error("Claude API error:", errorData);
      return NextResponse.json(
        { error: errorData.error?.message || "Failed to generate PRD" },
        { status: response.status }
      );
    }

    const data = await response.json();
    const prdContent = data.content[0].text;

    // Extract title from generated PRD
    const titleMatch = prdContent.match(/^# PRD: (.+)$/m);
    const title = titleMatch ? titleMatch[1].trim() : "Generated PRD";

    // Save to database
    const prd = await prisma.prd.create({
      data: {
        userId: user.id,
        brdId: brdId || null,
        title,
        content: prdContent,
        status: "draft",
        analyzedRepos: analyzedRepos || [],
        codeContextUsed: codeContext && codeContext.length > 0,
      },
    });

    return NextResponse.json({ content: prdContent, prdId: prd.id });
  } catch (error) {
    console.error("Error generating PRD:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
