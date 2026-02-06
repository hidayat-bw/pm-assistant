import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";

export async function DELETE() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Delete all user data in order (respecting foreign key constraints)
    await prisma.$transaction([
      prisma.prd.deleteMany({ where: { userId: user.id } }),
      prisma.brd.deleteMany({ where: { userId: user.id } }),
      prisma.session.deleteMany({ where: { userId: user.id } }),
      prisma.apiKey.deleteMany({ where: { userId: user.id } }),
    ]);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error clearing data:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
