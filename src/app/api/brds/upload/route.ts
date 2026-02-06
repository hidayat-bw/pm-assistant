import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { title, content, clientName } = await request.json();

    if (!title || !content) {
      return NextResponse.json({ error: "Title and content are required" }, { status: 400 });
    }

    const brd = await prisma.brd.create({
      data: {
        userId: user.id,
        title,
        content,
        clientName: clientName || null,
        status: "draft",
        selectedRepos: [],
      },
    });

    return NextResponse.json({ brdId: brd.id });
  } catch (error) {
    console.error("Error uploading BRD:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
