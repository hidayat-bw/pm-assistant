import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Sidebar } from "@/components/layout/Sidebar";
import { prisma } from "@/lib/prisma";

// Force dynamic rendering - don't cache this layout
export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // Get API status
  let apiStatus: "configured" | "partial" | "not_configured" = "not_configured";

  try {
    const apiKeys = await prisma.apiKey.findMany({
      where: { userId: user.id },
      select: { provider: true },
    });

    console.log("User ID:", user.id);
    console.log("API Keys found:", apiKeys);

    const providers = apiKeys.map((k: { provider: string }) => k.provider);
    const hasClaude = providers.includes("claude");
    const hasWhisper = providers.includes("whisper_groq") || providers.includes("whisper_openai");

    if (hasClaude && hasWhisper) {
      apiStatus = "configured";
    } else if (hasClaude || hasWhisper) {
      apiStatus = "partial";
    }

    console.log("API Status:", apiStatus);
  } catch (error) {
    console.error("Error fetching API keys:", error);
  }

  return (
    <div className="flex min-h-screen">
      <Sidebar
        user={{
          email: user.email || "",
          name: user.user_metadata?.full_name || user.user_metadata?.name,
        }}
        apiStatus={apiStatus}
      />
      <main className="flex-1 ml-[260px] min-h-screen">{children}</main>
    </div>
  );
}
