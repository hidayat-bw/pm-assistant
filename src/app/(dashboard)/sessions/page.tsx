"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  DocumentIcon,
  TrashIcon,
  ArrowRightIcon,
} from "@/components/ui/icons";

type Session = {
  id: string;
  clientName: string;
  projectName: string | null;
  startTime: string | null;
  endTime: string | null;
  wordCount: number;
  createdAt: string;
};

export default function SessionsPage() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSessions();
  }, []);

  const fetchSessions = async () => {
    try {
      const res = await fetch("/api/sessions");
      if (res.ok) {
        const data = await res.json();
        setSessions(data.sessions);
      }
    } catch {
      // Failed to fetch sessions
    } finally {
      setLoading(false);
    }
  };

  const deleteSession = async (id: string) => {
    if (!confirm("Delete this session?")) return;

    try {
      const res = await fetch(`/api/sessions/${id}`, { method: "DELETE" });
      if (res.ok) {
        setSessions(prev => prev.filter(s => s.id !== id));
      }
    } catch {
      // Failed to delete session
    }
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <>
      <header className="bg-bg-card border-b border-border px-8 py-4 sticky top-0 z-50">
        <h1 className="text-xl font-semibold">Past Sessions</h1>
      </header>

      <div className="p-8 max-w-4xl">
        {loading ? (
          <div className="text-center py-12">
            <div className="spinner mx-auto" />
          </div>
        ) : sessions.length === 0 ? (
          <div className="card">
            <div className="card-body text-center py-12">
              <DocumentIcon className="w-12 h-12 mx-auto mb-4 text-text-muted" />
              <h3 className="text-lg font-medium text-text-secondary mb-2">No sessions yet</h3>
              <p className="text-text-muted mb-4">Record your first discovery session to get started.</p>
              <Link href="/record" className="btn btn-primary">
                Start Recording
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {sessions.map((session) => (
              <div key={session.id} className="card">
                <div className="card-body">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h3 className="font-semibold text-lg">{session.clientName}</h3>
                      {session.projectName && (
                        <p className="text-text-secondary">{session.projectName}</p>
                      )}
                      <div className="flex gap-4 mt-2 text-sm text-text-muted">
                        <span>{formatDate(session.createdAt)}</span>
                        <span>{session.wordCount} words</span>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Link
                        href={`/brds/generate?sessionId=${session.id}`}
                        className="btn btn-primary"
                      >
                        <ArrowRightIcon className="w-4 h-4" />
                        Generate BRD
                      </Link>
                      <button
                        onClick={() => deleteSession(session.id)}
                        className="btn btn-ghost text-danger"
                      >
                        <TrashIcon className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
