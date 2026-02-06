"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  MicrophoneIcon,
  DocumentIcon,
  SettingsIcon,
  FileTextIcon,
  UploadIcon,
  LogOutIcon,
} from "@/components/ui/icons";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
};

type NavSection = {
  title: string;
  items: NavItem[];
};

const navigation: NavSection[] = [
  {
    title: "Discovery",
    items: [
      { href: "/record", label: "Record Session", icon: MicrophoneIcon },
      { href: "/sessions", label: "Past Sessions", icon: DocumentIcon },
    ],
  },
  {
    title: "Documents",
    items: [
      { href: "/upload", label: "Upload BRD", icon: UploadIcon },
      { href: "/brds", label: "BRD Drafts", icon: FileTextIcon },
      { href: "/prds", label: "PRD Drafts", icon: FileTextIcon },
    ],
  },
  {
    title: "Configuration",
    items: [{ href: "/settings", label: "Settings", icon: SettingsIcon }],
  },
];

interface SidebarProps {
  user: {
    email: string;
    name?: string | null;
  } | null;
  apiStatus?: "configured" | "partial" | "not_configured";
}

export function Sidebar({ user, apiStatus = "not_configured" }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
  };

  const statusConfig = {
    configured: { dot: "bg-success", text: "API configured" },
    partial: { dot: "bg-warning", text: "Partial setup" },
    not_configured: { dot: "bg-danger", text: "API not configured" },
  };

  const status = statusConfig[apiStatus];
  const userInitial = user?.name?.[0] || user?.email?.[0]?.toUpperCase() || "U";

  return (
    <aside className="w-[260px] bg-bg-sidebar text-text-sidebar flex flex-col fixed h-screen z-[100]">
      {/* Header */}
      <div className="p-5 border-b border-white/10">
        <Link href="/record" className="flex items-center gap-3 no-underline text-text-sidebar">
          <div className="w-9 h-9 bg-gradient-to-br from-primary to-purple-600 rounded-[var(--radius-sm)] flex items-center justify-center">
            <MicrophoneIcon className="w-5 h-5 text-white" />
          </div>
          <span className="font-semibold text-base">PM Assistant</span>
        </Link>
      </div>

      {/* Navigation */}
      <nav className="flex-1 py-4 overflow-y-auto">
        {navigation.map((section) => (
          <div key={section.title} className="px-3 mb-6">
            <div className="text-[0.6875rem] font-semibold uppercase tracking-wider text-text-sidebar-muted px-3 py-2">
              {section.title}
            </div>
            {section.items.map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-[var(--radius-sm)] text-sm font-medium transition-all duration-150 no-underline ${
                    isActive
                      ? "bg-primary text-white"
                      : "text-text-sidebar-muted hover:bg-bg-sidebar-hover hover:text-text-sidebar"
                  }`}
                >
                  <item.icon className="w-[18px] h-[18px] flex-shrink-0" />
                  {item.label}
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="ml-auto bg-white/15 px-2 py-0.5 rounded-full text-xs">
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div className="p-4 border-t border-white/10">
        <div className="flex items-center gap-3 p-2 rounded-[var(--radius-sm)]">
          <div className="w-9 h-9 bg-bg-sidebar-hover rounded-full flex items-center justify-center text-sm font-semibold">
            {userInitial}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium truncate">
              {user?.name || user?.email?.split("@")[0] || "User"}
            </div>
            <div className="text-xs text-text-sidebar-muted flex items-center gap-1.5">
              <span className={`w-1.5 h-1.5 rounded-full ${status.dot}`} />
              <span>{status.text}</span>
            </div>
          </div>
          <button
            onClick={handleSignOut}
            className="p-2 rounded-[var(--radius-sm)] text-text-sidebar-muted hover:bg-bg-sidebar-hover hover:text-text-sidebar transition-colors"
            title="Sign out"
          >
            <LogOutIcon className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
