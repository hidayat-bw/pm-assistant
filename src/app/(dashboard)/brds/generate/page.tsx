"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  GithubIcon,
  SparklesIcon,
  FileTextIcon,
  DownloadIcon,
  ArrowRightIcon,
  CheckCircleIcon,
  XCircleIcon,
} from "@/components/ui/icons";

type Repo = {
  full_name: string;
  name: string;
  description: string | null;
};

type SessionData = {
  id: string;
  clientName: string;
  projectName: string | null;
  transcript: string;
  startTime: string | null;
  endTime: string | null;
};

function GeneratePageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const sessionId = searchParams.get("sessionId");

  const [session, setSession] = useState<SessionData | null>(null);
  const [repos, setRepos] = useState<Repo[]>([]);
  const [selectedRepos, setSelectedRepos] = useState<string[]>([]);
  const [suggestedRepos, setSuggestedRepos] = useState<string[]>([]);
  const [loadingRepos, setLoadingRepos] = useState(false);
  const [suggestingRepos, setSuggestingRepos] = useState(false);
  const [suggestionComplete, setSuggestionComplete] = useState(false);
  const [hasGithub, setHasGithub] = useState(false);

  const [generatingBrd, setGeneratingBrd] = useState(false);
  const [brdContent, setBrdContent] = useState("");
  const [brdId, setBrdId] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [copySuccess, setCopySuccess] = useState(false);

  useEffect(() => {
    if (sessionId) {
      fetchSession();
    }
    checkGithubStatus();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  // Trigger AI suggestions when both session and repos are loaded
  useEffect(() => {
    if (session?.transcript && repos.length > 0 && !suggestionComplete && !suggestingRepos) {
      suggestRelevantRepos(repos);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, repos]);

  const fetchSession = async () => {
    try {
      const res = await fetch(`/api/sessions/${sessionId}`);
      if (res.ok) {
        const data = await res.json();
        setSession(data.session);
      } else {
        setError("Failed to load session");
      }
    } catch {
      setError("Failed to load session");
    }
  };

  const checkGithubStatus = async () => {
    try {
      const res = await fetch("/api/settings/status");
      if (res.ok) {
        const data = await res.json();
        setHasGithub(data.github);
        if (data.github) {
          loadRepositories();
        }
      }
    } catch {
      // Failed to check GitHub status
    }
  };

  const loadRepositories = async () => {
    setLoadingRepos(true);
    try {
      const res = await fetch("/api/github/repos");
      if (res.ok) {
        const data = await res.json();
        setRepos(data.repos);
      }
    } catch {
      // Failed to load repositories
    } finally {
      setLoadingRepos(false);
    }
  };

  const suggestRelevantRepos = async (repoList: Repo[]) => {
    if (!session?.transcript) return;

    setSuggestingRepos(true);
    try {
      const res = await fetch("/api/github/suggest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript: session.transcript.substring(0, 3000),
          repos: repoList.map(r => ({ name: r.name, full_name: r.full_name, description: r.description })),
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setSuggestedRepos(data.suggested || []);
        setSelectedRepos(data.suggested || []);
      }
    } catch {
      // Failed to get repo suggestions
    } finally {
      setSuggestingRepos(false);
      setSuggestionComplete(true);
    }
  };

  const toggleRepo = (repoFullName: string) => {
    setSelectedRepos(prev =>
      prev.includes(repoFullName)
        ? prev.filter(r => r !== repoFullName)
        : [...prev, repoFullName]
    );
  };

  const generateBRD = async () => {
    if (!session) return;

    setGeneratingBrd(true);
    setError(null);

    try {
      const res = await fetch("/api/brds/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: session.id,
          clientName: session.clientName,
          projectName: session.projectName,
          transcript: session.transcript,
          startTime: session.startTime,
          endTime: session.endTime,
          selectedRepos,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to generate BRD");
      }

      const data = await res.json();
      setBrdContent(data.content);
      setBrdId(data.brdId);
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Failed to generate BRD";
      setError(message);
    } finally {
      setGeneratingBrd(false);
    }
  };

  const downloadBRD = () => {
    if (!brdContent || !session) return;

    const date = new Date().toISOString().split("T")[0];
    const slug = session.clientName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const filename = `${date}-${slug}-brd.md`;

    const blob = new Blob([brdContent], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyBRD = async () => {
    await navigator.clipboard.writeText(brdContent);
    setCopySuccess(true);
    setTimeout(() => setCopySuccess(false), 3000);
  };

  const proceedToPRD = () => {
    if (brdId) {
      router.push(`/prds/generate?brdId=${brdId}`);
    }
  };

  // Sort repos: suggested first
  const sortedRepos = [...repos].sort((a, b) => {
    const aIsSuggested = suggestedRepos.includes(a.full_name);
    const bIsSuggested = suggestedRepos.includes(b.full_name);
    if (aIsSuggested && !bIsSuggested) return -1;
    if (!aIsSuggested && bIsSuggested) return 1;
    return a.name.localeCompare(b.name);
  });

  if (!sessionId) {
    return (
      <div className="p-8">
        <div className="alert alert-error">
          No session ID provided. Please{" "}
          <Link href="/record" className="underline">record a session</Link> first.
        </div>
      </div>
    );
  }

  return (
    <>
      <header className="bg-bg-card border-b border-border px-8 py-4 sticky top-0 z-50">
        <h1 className="text-xl font-semibold">Generate BRD</h1>
      </header>

      <div className="p-8 max-w-4xl">
        {error && (
          <div className="alert alert-error mb-6">
            <XCircleIcon className="w-5 h-5 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Repo Selection */}
        {hasGithub && !brdContent && (
          <div className="card mb-6">
            <div className="card-header">
              <div className="card-title">
                <GithubIcon className="w-[18px] h-[18px]" />
                Check Relevant Repositories
              </div>
            </div>
            <div className="card-body">
              <p className="text-text-secondary mb-4">
                Select repositories to check for existing features that may relate to this request:
              </p>

              {loadingRepos ? (
                <div className="text-center py-8">
                  <div className="spinner mx-auto mb-4" />
                  <span className="text-text-muted">Loading repositories...</span>
                </div>
              ) : (
                <>
                  {suggestingRepos && (
                    <div className="text-center py-4 text-sm text-text-secondary">
                      <span className="inline-block w-4 h-4 border-2 border-border border-t-primary rounded-full animate-spin mr-2 align-middle" />
                      AI is analyzing transcript to suggest relevant repos...
                    </div>
                  )}

                  {suggestionComplete && suggestedRepos.length === 0 && !suggestingRepos && (
                    <div className="alert alert-info mb-4">
                      <span>No repos were automatically suggested based on your transcript. You can manually select relevant repos below, or proceed without selecting any.</span>
                    </div>
                  )}

                  {suggestionComplete && suggestedRepos.length > 0 && !suggestingRepos && (
                    <div className="alert alert-success mb-4">
                      <span>AI suggested <strong>{suggestedRepos.length}</strong> relevant repo{suggestedRepos.length > 1 ? 's' : ''} based on your transcript.</span>
                    </div>
                  )}

                  <div className="space-y-2 max-h-[300px] overflow-y-auto">
                    {sortedRepos.map((repo) => {
                      const isSuggested = suggestedRepos.includes(repo.full_name);
                      const isSelected = selectedRepos.includes(repo.full_name);

                      return (
                        <label
                          key={repo.full_name}
                          className={`flex items-center gap-3 p-3 border rounded-[var(--radius-sm)] cursor-pointer transition-all ${
                            isSelected
                              ? "border-primary bg-primary-light"
                              : isSuggested
                              ? "border-success bg-success-light"
                              : "border-border hover:bg-bg-input"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleRepo(repo.full_name)}
                            className="w-[18px] h-[18px] accent-primary"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="font-medium text-sm">
                              {repo.name}
                              {isSuggested && (
                                <span className="ml-2 px-1.5 py-0.5 bg-gradient-to-r from-primary-light to-purple-100 text-indigo-600 text-[0.625rem] font-semibold rounded">
                                  AI Suggested
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-text-muted truncate">
                              {repo.description || "No description"}
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </>
              )}

              <div className="flex gap-3 mt-6">
                <button onClick={generateBRD} disabled={generatingBrd} className="btn btn-primary btn-lg">
                  <SparklesIcon className="w-[18px] h-[18px]" />
                  {generatingBrd ? "Generating..." : "Generate BRD"}
                </button>
                <button onClick={() => { setSelectedRepos([]); generateBRD(); }} className="btn btn-ghost">
                  Skip & Generate
                </button>
              </div>
            </div>
          </div>
        )}

        {/* No GitHub - direct generate */}
        {!hasGithub && !brdContent && (
          <div className="card mb-6">
            <div className="card-header">
              <div className="card-title">
                <SparklesIcon className="w-[18px] h-[18px]" />
                Generate BRD
              </div>
            </div>
            <div className="card-body">
              <p className="text-text-secondary mb-4">
                Ready to generate a Business Requirement Document from your recording session.
              </p>
              <div className="alert alert-info mb-4">
                Tip: Configure GitHub in{" "}
                <Link href="/settings" className="underline">Settings</Link> to check for existing features in your codebase.
              </div>
              <button onClick={generateBRD} disabled={generatingBrd} className="btn btn-primary btn-lg">
                <SparklesIcon className="w-[18px] h-[18px]" />
                {generatingBrd ? "Generating..." : "Generate BRD"}
              </button>
            </div>
          </div>
        )}

        {/* Generating indicator */}
        {generatingBrd && (
          <div className="card mb-6">
            <div className="card-body text-center py-12">
              <div className="spinner mx-auto mb-4" />
              <div className="text-text-secondary">Generating BRD with Claude...</div>
            </div>
          </div>
        )}

        {/* BRD Output */}
        {brdContent && (
          <div className="card">
            <div className="card-header">
              <div className="card-title">
                <FileTextIcon className="w-[18px] h-[18px]" />
                Generated BRD
              </div>
              <span className="badge badge-success">Draft</span>
            </div>
            <div className="card-body">
              <textarea
                value={brdContent}
                onChange={(e) => setBrdContent(e.target.value)}
                className="form-input textarea-mono min-h-[400px] mb-4"
              />

              <div className="flex gap-3 flex-wrap">
                <button onClick={proceedToPRD} className="btn btn-primary btn-lg">
                  <ArrowRightIcon className="w-[18px] h-[18px]" />
                  Generate PRD
                </button>
                <button onClick={downloadBRD} className="btn btn-success">
                  <DownloadIcon className="w-[18px] h-[18px]" />
                  Download BRD
                </button>
                <button onClick={copyBRD} className="btn btn-ghost">
                  Copy
                </button>
              </div>

              {copySuccess && (
                <div className="alert alert-success mt-4">
                  <CheckCircleIcon className="w-5 h-5" />
                  Copied to clipboard!
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
}

export default function GeneratePage() {
  return (
    <Suspense fallback={
      <div className="p-8">
        <div className="spinner mx-auto" />
      </div>
    }>
      <GeneratePageContent />
    </Suspense>
  );
}
