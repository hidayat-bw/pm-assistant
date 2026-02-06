"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  GithubIcon,
  SparklesIcon,
  FileTextIcon,
  DownloadIcon,
  CheckCircleIcon,
  XCircleIcon,
} from "@/components/ui/icons";

type BrdData = {
  id: string;
  title: string;
  content: string;
  selectedRepos: string[];
};

type Repo = {
  full_name: string;
  name: string;
  description: string | null;
};

type CodeFile = {
  repo: string;
  path: string;
  content: string;
};

function GeneratePrdPageContent() {
  const searchParams = useSearchParams();
  const brdIdParam = searchParams.get("brdId");

  const [brd, setBrd] = useState<BrdData | null>(null);
  const [repos, setRepos] = useState<Repo[]>([]);
  const [selectedRepos, setSelectedRepos] = useState<string[]>([]);
  const [suggestedRepos, setSuggestedRepos] = useState<string[]>([]);
  const [hasGithub, setHasGithub] = useState(false);
  const [loadingRepos, setLoadingRepos] = useState(false);
  const [suggestingRepos, setSuggestingRepos] = useState(false);
  const [suggestionComplete, setSuggestionComplete] = useState(false);

  const [analyzingCode, setAnalyzingCode] = useState(false);
  const [codeFiles, setCodeFiles] = useState<CodeFile[]>([]);
  const [generatingPrd, setGeneratingPrd] = useState(false);
  const [prdContent, setPrdContent] = useState("");
  // prdId is stored for potential future use (e.g., linking to PRD detail page)
  const [, setPrdId] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [copySuccess, setCopySuccess] = useState(false);

  useEffect(() => {
    if (brdIdParam) {
      fetchBrd();
    }
    checkGithubStatus();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brdIdParam]);

  // Trigger AI suggestions when both BRD and repos are loaded
  useEffect(() => {
    if (brd?.content && repos.length > 0 && !suggestionComplete && !suggestingRepos) {
      suggestRelevantRepos(repos);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brd, repos]);

  const fetchBrd = async () => {
    try {
      const res = await fetch(`/api/brds/${brdIdParam}`);
      if (res.ok) {
        const data = await res.json();
        setBrd(data.brd);
        // Pre-select repos from BRD
        if (data.brd.selectedRepos?.length > 0) {
          setSelectedRepos(data.brd.selectedRepos);
        }
      } else {
        setError("Failed to load BRD");
      }
    } catch {
      setError("Failed to load BRD");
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
    if (!brd?.content) return;

    setSuggestingRepos(true);
    try {
      const res = await fetch("/api/github/suggest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript: brd.content.substring(0, 3000), // Re-use the suggest API with BRD content
          repos: repoList.map(r => ({ name: r.name, full_name: r.full_name, description: r.description })),
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setSuggestedRepos(data.suggested || []);
        // Merge AI suggestions with any pre-selected repos from BRD
        const combined = [...(brd.selectedRepos || []), ...(data.suggested || [])];
        const merged = combined.filter((repo, index) => combined.indexOf(repo) === index);
        setSelectedRepos(merged);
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

  const analyzeCodeAndGenerate = async () => {
    if (!brd) return;

    setError(null);

    // If repos selected, analyze code first
    if (selectedRepos.length > 0) {
      setAnalyzingCode(true);
      try {
        const res = await fetch("/api/github/analyze-repo", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            repos: selectedRepos,
            brdContent: brd.content,
            maxFiles: 15,
          }),
        });

        if (res.ok) {
          const data = await res.json();
          setCodeFiles(data.files);
        }
      } catch {
        // Failed to analyze repos
      } finally {
        setAnalyzingCode(false);
      }
    }

    // Generate PRD
    generatePRD();
  };

  const generatePRD = async () => {
    if (!brd) return;

    setGeneratingPrd(true);
    setError(null);

    try {
      const res = await fetch("/api/prds/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brdId: brd.id,
          brdContent: brd.content,
          codeContext: codeFiles,
          analyzedRepos: selectedRepos,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to generate PRD");
      }

      const data = await res.json();
      setPrdContent(data.content);
      setPrdId(data.prdId);
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Failed to generate PRD";
      setError(message);
    } finally {
      setGeneratingPrd(false);
    }
  };

  const downloadPRD = () => {
    if (!prdContent || !brd) return;

    const date = new Date().toISOString().split("T")[0];
    const slug = brd.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").substring(0, 50);
    const filename = `${date}-${slug}-prd.md`;

    const blob = new Blob([prdContent], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyPRD = async () => {
    await navigator.clipboard.writeText(prdContent);
    setCopySuccess(true);
    setTimeout(() => setCopySuccess(false), 3000);
  };

  if (!brdIdParam) {
    return (
      <div className="p-8">
        <div className="alert alert-error">
          No BRD ID provided. Please{" "}
          <Link href="/brds" className="underline">select a BRD</Link> first.
        </div>
      </div>
    );
  }

  return (
    <>
      <header className="bg-bg-card border-b border-border px-8 py-4 sticky top-0 z-50">
        <h1 className="text-xl font-semibold">Generate PRD</h1>
      </header>

      <div className="p-8 max-w-4xl">
        {error && (
          <div className="alert alert-error mb-6">
            <XCircleIcon className="w-5 h-5 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* BRD Summary */}
        {brd && !prdContent && (
          <div className="card mb-6">
            <div className="card-header">
              <div className="card-title">
                <FileTextIcon className="w-[18px] h-[18px]" />
                Source BRD
              </div>
            </div>
            <div className="card-body">
              <h3 className="font-semibold mb-2">{brd.title}</h3>
              <p className="text-text-secondary text-sm">
                {brd.content.substring(0, 200)}...
              </p>
            </div>
          </div>
        )}

        {/* Repo Selection for Code Analysis */}
        {hasGithub && !prdContent && (
          <div className="card mb-6">
            <div className="card-header">
              <div className="card-title">
                <GithubIcon className="w-[18px] h-[18px]" />
                Analyze Codebase for PRD Context
              </div>
            </div>
            <div className="card-body">
              <p className="text-text-secondary mb-4">
                Select repositories to analyze. The AI will read relevant code files to generate a more accurate PRD with proper technical specifications.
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
                      AI is analyzing BRD to suggest relevant repos...
                    </div>
                  )}

                  {suggestionComplete && suggestedRepos.length === 0 && !suggestingRepos && (
                    <div className="alert alert-info mb-4">
                      <span>No additional repos were suggested based on your BRD. You can manually select repos below, or proceed with the BRD-selected repos.</span>
                    </div>
                  )}

                  {suggestionComplete && suggestedRepos.length > 0 && !suggestingRepos && (
                    <div className="alert alert-success mb-4">
                      <span>AI suggested <strong>{suggestedRepos.length}</strong> relevant repo{suggestedRepos.length > 1 ? 's' : ''} based on your BRD content.</span>
                    </div>
                  )}

                  <div className="space-y-2 max-h-[250px] overflow-y-auto">
                    {[...repos].sort((a, b) => {
                      // Sort: suggested first, then from BRD, then alphabetically
                      const aIsSuggested = suggestedRepos.includes(a.full_name);
                      const bIsSuggested = suggestedRepos.includes(b.full_name);
                      const aFromBrd = brd?.selectedRepos?.includes(a.full_name);
                      const bFromBrd = brd?.selectedRepos?.includes(b.full_name);
                      if (aIsSuggested && !bIsSuggested) return -1;
                      if (!aIsSuggested && bIsSuggested) return 1;
                      if (aFromBrd && !bFromBrd) return -1;
                      if (!aFromBrd && bFromBrd) return 1;
                      return a.name.localeCompare(b.name);
                    }).map((repo) => {
                      const isSelected = selectedRepos.includes(repo.full_name);
                      const wasInBrd = brd?.selectedRepos?.includes(repo.full_name);
                      const isSuggested = suggestedRepos.includes(repo.full_name);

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
                              {wasInBrd && !isSuggested && (
                                <span className="ml-2 px-1.5 py-0.5 bg-success-light text-success text-[0.625rem] font-semibold rounded">
                                  From BRD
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

              {selectedRepos.length > 0 && (
                <div className="mt-4 p-3 bg-bg-input rounded-[var(--radius-sm)]">
                  <div className="text-sm text-text-secondary">
                    <strong>{selectedRepos.length}</strong> repositor{selectedRepos.length === 1 ? "y" : "ies"} selected for analysis.
                    The AI will fetch and analyze up to 15 relevant code files.
                  </div>
                </div>
              )}

              <div className="flex gap-3 mt-6">
                <button
                  onClick={analyzeCodeAndGenerate}
                  disabled={analyzingCode || generatingPrd}
                  className="btn btn-primary btn-lg"
                >
                  <SparklesIcon className="w-[18px] h-[18px]" />
                  {analyzingCode ? "Analyzing Code..." : generatingPrd ? "Generating PRD..." : "Generate PRD with Code Context"}
                </button>
                <button
                  onClick={() => { setSelectedRepos([]); generatePRD(); }}
                  disabled={generatingPrd}
                  className="btn btn-ghost"
                >
                  Skip Code Analysis
                </button>
              </div>
            </div>
          </div>
        )}

        {/* No GitHub - direct generate */}
        {!hasGithub && !prdContent && brd && (
          <div className="card mb-6">
            <div className="card-header">
              <div className="card-title">
                <SparklesIcon className="w-[18px] h-[18px]" />
                Generate PRD
              </div>
            </div>
            <div className="card-body">
              <div className="alert alert-info mb-4">
                Configure GitHub in{" "}
                <Link href="/settings" className="underline">Settings</Link> to include actual code context for more accurate technical specifications.
              </div>
              <button onClick={generatePRD} disabled={generatingPrd} className="btn btn-primary btn-lg">
                <SparklesIcon className="w-[18px] h-[18px]" />
                {generatingPrd ? "Generating..." : "Generate PRD"}
              </button>
            </div>
          </div>
        )}

        {/* Processing indicators */}
        {(analyzingCode || generatingPrd) && (
          <div className="card mb-6">
            <div className="card-body text-center py-12">
              <div className="spinner mx-auto mb-4" />
              <div className="text-text-secondary">
                {analyzingCode && "Analyzing codebase and fetching relevant files..."}
                {generatingPrd && !analyzingCode && "Generating PRD with Claude..."}
              </div>
              {codeFiles.length > 0 && (
                <div className="text-text-muted text-sm mt-2">
                  Analyzed {codeFiles.length} code files from {selectedRepos.length} repositories
                </div>
              )}
            </div>
          </div>
        )}

        {/* PRD Output */}
        {prdContent && (
          <div className="card">
            <div className="card-header">
              <div className="card-title">
                <FileTextIcon className="w-[18px] h-[18px]" />
                Generated PRD
              </div>
              <div className="flex items-center gap-2">
                {codeFiles.length > 0 && (
                  <span className="badge badge-success">
                    <GithubIcon className="w-3 h-3" />
                    Code Context
                  </span>
                )}
                <span className="badge badge-success">Technical Spec</span>
              </div>
            </div>
            <div className="card-body">
              {codeFiles.length > 0 && (
                <div className="alert alert-info mb-4">
                  <CheckCircleIcon className="w-5 h-5 flex-shrink-0" />
                  <div>
                    PRD generated with context from <strong>{codeFiles.length}</strong> code files across{" "}
                    <strong>{new Set(codeFiles.map(f => f.repo)).size}</strong> repositories.
                  </div>
                </div>
              )}

              <textarea
                value={prdContent}
                onChange={(e) => setPrdContent(e.target.value)}
                className="form-input textarea-mono min-h-[400px] mb-4"
              />

              <div className="flex gap-3 flex-wrap">
                <button onClick={downloadPRD} className="btn btn-success btn-lg">
                  <DownloadIcon className="w-[18px] h-[18px]" />
                  Download PRD
                </button>
                <button onClick={copyPRD} className="btn btn-secondary">
                  Copy to Clipboard
                </button>
                <Link href="/prds" className="btn btn-ghost">
                  View All PRDs
                </Link>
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

export default function GeneratePrdPage() {
  return (
    <Suspense fallback={
      <div className="p-8">
        <div className="spinner mx-auto" />
      </div>
    }>
      <GeneratePrdPageContent />
    </Suspense>
  );
}
