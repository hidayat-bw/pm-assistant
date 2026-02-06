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

    const brds = await prisma.brd.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        status: true,
        clientName: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({ brds });
  } catch (error) {
    console.error("Error fetching BRDs:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
