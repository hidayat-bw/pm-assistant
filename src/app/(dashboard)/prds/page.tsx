"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  FileTextIcon,
  TrashIcon,
  GithubIcon,
} from "@/components/ui/icons";

type Prd = {
  id: string;
  title: string;
  status: string;
  codeContextUsed: boolean;
  createdAt: string;
  updatedAt: string;
};

export default function PrdsPage() {
  const [prds, setPrds] = useState<Prd[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPrds();
  }, []);

  const fetchPrds = async () => {
    try {
      const res = await fetch("/api/prds");
      if (res.ok) {
        const data = await res.json();
        setPrds(data.prds);
      }
    } catch {
      // Failed to fetch PRDs
    } finally {
      setLoading(false);
    }
  };

  const deletePrd = async (id: string) => {
    if (!confirm("Delete this PRD?")) return;

    try {
      const res = await fetch(`/api/prds/${id}`, { method: "DELETE" });
      if (res.ok) {
        setPrds(prev => prev.filter(p => p.id !== id));
      }
    } catch {
      // Failed to delete PRD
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
      in_development: "badge-success",
      complete: "badge-success",
    };
    return styles[status] || "badge-warning";
  };

  return (
    <>
      <header className="bg-bg-card border-b border-border px-8 py-4 sticky top-0 z-50">
        <h1 className="text-xl font-semibold">PRD Drafts</h1>
      </header>

      <div className="p-8 max-w-4xl">
        {loading ? (
          <div className="text-center py-12">
            <div className="spinner mx-auto" />
          </div>
        ) : prds.length === 0 ? (
          <div className="card">
            <div className="card-body text-center py-12">
              <FileTextIcon className="w-12 h-12 mx-auto mb-4 text-text-muted" />
              <h3 className="text-lg font-medium text-text-secondary mb-2">No PRDs yet</h3>
              <p className="text-text-muted mb-4">Generate a PRD from a BRD.</p>
              <Link href="/brds" className="btn btn-primary">
                View BRDs
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {prds.map((prd) => (
              <div key={prd.id} className="card">
                <div className="card-body">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-semibold text-lg">{prd.title}</h3>
                        <span className={`badge ${statusBadge(prd.status)}`}>
                          {prd.status.replace("_", " ")}
                        </span>
                        {prd.codeContextUsed && (
                          <span className="badge badge-success">
                            <GithubIcon className="w-3 h-3" />
                            Code Context
                          </span>
                        )}
                      </div>
                      <div className="flex gap-4 mt-2 text-sm text-text-muted">
                        <span>Created {formatDate(prd.createdAt)}</span>
                        <span>Updated {formatDate(prd.updatedAt)}</span>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Link
                        href={`/prds/${prd.id}`}
                        className="btn btn-primary"
                      >
                        View
                      </Link>
                      <button
                        onClick={() => deletePrd(prd.id)}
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
