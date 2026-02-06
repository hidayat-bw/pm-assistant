"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  FileTextIcon,
  TrashIcon,
  ArrowRightIcon,
} from "@/components/ui/icons";

type Brd = {
  id: string;
  title: string;
  status: string;
  clientName: string | null;
  createdAt: string;
  updatedAt: string;
};

export default function BrdsPage() {
  const [brds, setBrds] = useState<Brd[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchBrds();
  }, []);

  const fetchBrds = async () => {
    try {
      const res = await fetch("/api/brds");
      if (res.ok) {
        const data = await res.json();
        setBrds(data.brds);
      }
    } catch {
      // Failed to fetch BRDs
    } finally {
      setLoading(false);
    }
  };

  const deleteBrd = async (id: string) => {
    if (!confirm("Delete this BRD?")) return;

    try {
      const res = await fetch(`/api/brds/${id}`, { method: "DELETE" });
      if (res.ok) {
        setBrds(prev => prev.filter(b => b.id !== id));
      }
    } catch {
      // Failed to delete BRD
    }
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const statusBadge = (status: string) => {
    const styles: Record<string, string> = {
      draft: "badge-warning",
      in_review: "badge-warning",
      approved: "badge-success",
    };
    return styles[status] || "badge-warning";
  };

  return (
    <>
      <header className="bg-bg-card border-b border-border px-8 py-4 sticky top-0 z-50 flex items-center justify-between">
        <h1 className="text-xl font-semibold">BRD Drafts</h1>
        <Link href="/upload" className="btn btn-primary">
          Upload BRD
        </Link>
      </header>

      <div className="p-8 max-w-4xl">
        {loading ? (
          <div className="text-center py-12">
            <div className="spinner mx-auto" />
          </div>
        ) : brds.length === 0 ? (
          <div className="card">
            <div className="card-body text-center py-12">
              <FileTextIcon className="w-12 h-12 mx-auto mb-4 text-text-muted" />
              <h3 className="text-lg font-medium text-text-secondary mb-2">No BRDs yet</h3>
              <p className="text-text-muted mb-4">Generate a BRD from a recording session.</p>
              <Link href="/record" className="btn btn-primary">
                Start Recording
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {brds.map((brd) => (
              <div key={brd.id} className="card">
                <div className="card-body">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-semibold text-lg">{brd.title}</h3>
                        <span className={`badge ${statusBadge(brd.status)}`}>
                          {brd.status.replace("_", " ")}
                        </span>
                      </div>
                      {brd.clientName && (
                        <p className="text-text-secondary">{brd.clientName}</p>
                      )}
                      <div className="flex gap-4 mt-2 text-sm text-text-muted">
                        <span>Created {formatDate(brd.createdAt)}</span>
                        <span>Updated {formatDate(brd.updatedAt)}</span>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Link
                        href={`/prds/generate?brdId=${brd.id}`}
                        className="btn btn-primary"
                      >
                        <ArrowRightIcon className="w-4 h-4" />
                        Generate PRD
                      </Link>
                      <Link
                        href={`/brds/${brd.id}`}
                        className="btn btn-secondary"
                      >
                        View
                      </Link>
                      <button
                        onClick={() => deleteBrd(brd.id)}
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
