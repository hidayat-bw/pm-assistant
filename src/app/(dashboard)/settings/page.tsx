"use client";

import { useState, useEffect } from "react";
import {
  KeyIcon,
  SaveIcon,
  MicrophoneIcon,
  GithubIcon,
  EyeIcon,
  EyeOffIcon,
  CheckCircleIcon,
  XCircleIcon,
  LayoutIcon,
  TrashIcon,
  DownloadIcon,
} from "@/components/ui/icons";

type ApiKeyStatus = {
  claude: boolean;
  whisper: boolean;
  github: boolean;
  claudeModel?: string;
  whisperService?: string;
  githubOrg?: string;
};

export default function SettingsPage() {
  // Claude settings
  const [claudeKey, setClaudeKey] = useState("");
  const [claudeModel, setClaudeModel] = useState("claude-sonnet-4-20250514");
  const [showClaudeKey, setShowClaudeKey] = useState(false);
  const [claudeSaving, setClaudeSaving] = useState(false);

  // Whisper settings
  const [whisperService, setWhisperService] = useState("groq");
  const [whisperKey, setWhisperKey] = useState("");
  const [showWhisperKey, setShowWhisperKey] = useState(false);
  const [whisperSaving, setWhisperSaving] = useState(false);

  // GitHub settings
  const [githubToken, setGithubToken] = useState("");
  const [githubOrg, setGithubOrg] = useState("");
  const [showGithubToken, setShowGithubToken] = useState(false);
  const [githubSaving, setGithubSaving] = useState(false);

  // Status
  const [apiStatus, setApiStatus] = useState<ApiKeyStatus>({
    claude: false,
    whisper: false,
    github: false,
  });
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    fetchApiStatus();
  }, []);

  const fetchApiStatus = async () => {
    try {
      const res = await fetch("/api/settings/status");
      if (res.ok) {
        const data = await res.json();
        setApiStatus(data);
        if (data.claudeModel) setClaudeModel(data.claudeModel);
        if (data.whisperService) setWhisperService(data.whisperService);
        if (data.githubOrg) setGithubOrg(data.githubOrg);
      }
    } catch {
      // Failed to fetch API status
    }
  };

  const showMessage = (type: "success" | "error", text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 5000);
  };

  const saveClaudeSettings = async () => {
    if (!claudeKey.trim()) {
      showMessage("error", "Please enter a Claude API key");
      return;
    }

    setClaudeSaving(true);
    try {
      const res = await fetch("/api/settings/claude", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: claudeKey, model: claudeModel }),
      });

      if (res.ok) {
        showMessage("success", "Claude API settings saved");
        setClaudeKey("");
        fetchApiStatus();
      } else {
        const data = await res.json();
        showMessage("error", data.error || "Failed to save Claude settings");
      }
    } catch {
      showMessage("error", "Failed to save Claude settings");
    } finally {
      setClaudeSaving(false);
    }
  };

  const saveWhisperSettings = async () => {
    if (!whisperKey.trim()) {
      showMessage("error", "Please enter a Whisper API key");
      return;
    }

    setWhisperSaving(true);
    try {
      const res = await fetch("/api/settings/whisper", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: whisperKey, service: whisperService }),
      });

      if (res.ok) {
        showMessage("success", "Whisper settings saved");
        setWhisperKey("");
        fetchApiStatus();
      } else {
        const data = await res.json();
        showMessage("error", data.error || "Failed to save Whisper settings");
      }
    } catch {
      showMessage("error", "Failed to save Whisper settings");
    } finally {
      setWhisperSaving(false);
    }
  };

  const saveGithubSettings = async () => {
    if (!githubToken.trim()) {
      showMessage("error", "Please enter a GitHub token");
      return;
    }

    setGithubSaving(true);
    try {
      const res = await fetch("/api/settings/github", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: githubToken, org: githubOrg }),
      });

      if (res.ok) {
        showMessage("success", "GitHub settings saved and verified");
        setGithubToken("");
        fetchApiStatus();
      } else {
        const data = await res.json();
        showMessage("error", data.error || "Failed to save GitHub settings");
      }
    } catch {
      showMessage("error", "Failed to save GitHub settings");
    } finally {
      setGithubSaving(false);
    }
  };

  const exportData = async () => {
    try {
      const res = await fetch("/api/settings/export");
      if (res.ok) {
        const data = await res.json();
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `pm-assistant-export-${new Date().toISOString().split("T")[0]}.json`;
        a.click();
        URL.revokeObjectURL(url);
        showMessage("success", "Data exported successfully");
      }
    } catch {
      showMessage("error", "Failed to export data");
    }
  };

  const clearAllData = async () => {
    if (!confirm("Are you sure you want to delete all your data? This cannot be undone.")) {
      return;
    }

    try {
      const res = await fetch("/api/settings/clear", { method: "DELETE" });
      if (res.ok) {
        showMessage("success", "All data cleared");
        fetchApiStatus();
      } else {
        showMessage("error", "Failed to clear data");
      }
    } catch {
      showMessage("error", "Failed to clear data");
    }
  };

  const StatusBadge = ({ configured, label }: { configured: boolean; label?: string }) => (
    <span className={`badge ${configured ? "badge-success" : "badge-warning"}`}>
      {configured ? (
        <>
          <CheckCircleIcon className="w-3 h-3" />
          {label || "Configured"}
        </>
      ) : (
        "Not Configured"
      )}
    </span>
  );

  return (
    <>
      <header className="bg-bg-card border-b border-border px-8 py-4 sticky top-0 z-50">
        <h1 className="text-xl font-semibold">Settings</h1>
      </header>

      <div className="p-8 max-w-3xl">
        {message && (
          <div className={`alert ${message.type === "success" ? "alert-success" : "alert-error"} mb-6`}>
            {message.type === "success" ? (
              <CheckCircleIcon className="w-5 h-5 flex-shrink-0" />
            ) : (
              <XCircleIcon className="w-5 h-5 flex-shrink-0" />
            )}
            <span>{message.text}</span>
          </div>
        )}

        {/* Claude API */}
        <div className="card mb-6">
          <div className="card-header">
            <div className="card-title">
              <KeyIcon className="w-[18px] h-[18px]" />
              Claude API
            </div>
            <StatusBadge configured={apiStatus.claude} label={apiStatus.claudeModel} />
          </div>
          <div className="card-body">
            <div className="form-group">
              <label className="form-label">API Key</label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <input
                    type={showClaudeKey ? "text" : "password"}
                    value={claudeKey}
                    onChange={(e) => setClaudeKey(e.target.value)}
                    placeholder={apiStatus.claude ? "••••••••••••••••" : "sk-ant-api03-..."}
                    className="form-input pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowClaudeKey(!showClaudeKey)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text"
                  >
                    {showClaudeKey ? <EyeOffIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <p className="input-hint">
                Get your API key from{" "}
                <a href="https://console.anthropic.com/" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                  console.anthropic.com
                </a>
              </p>
            </div>

            <div className="form-group">
              <label className="form-label">Model</label>
              <select
                value={claudeModel}
                onChange={(e) => setClaudeModel(e.target.value)}
                className="form-input"
              >
                <option value="claude-sonnet-4-20250514">Claude Sonnet 4 (Recommended)</option>
                <option value="claude-3-5-haiku-20241022">Claude 3.5 Haiku (Cheaper, faster)</option>
              </select>
              <p className="input-hint">Haiku is ~10x cheaper but may produce less detailed BRDs</p>
            </div>

            <button onClick={saveClaudeSettings} disabled={claudeSaving} className="btn btn-primary">
              <SaveIcon className="w-4 h-4" />
              {claudeSaving ? "Saving..." : "Save"}
            </button>
          </div>
        </div>

        {/* Whisper Transcription */}
        <div className="card mb-6">
          <div className="card-header">
            <div className="card-title">
              <MicrophoneIcon className="w-[18px] h-[18px]" />
              Transcription (Whisper)
            </div>
            <StatusBadge configured={apiStatus.whisper} label={apiStatus.whisperService?.toUpperCase()} />
          </div>
          <div className="card-body">
            <div className="form-group">
              <label className="form-label">Service</label>
              <select
                value={whisperService}
                onChange={(e) => setWhisperService(e.target.value)}
                className="form-input"
              >
                <option value="groq">Groq (FREE - Recommended)</option>
                <option value="openai">OpenAI ($0.006/min)</option>
              </select>
              <p className="input-hint">Groq offers free Whisper API access</p>
            </div>

            <div className="form-group">
              <label className="form-label">API Key</label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <input
                    type={showWhisperKey ? "text" : "password"}
                    value={whisperKey}
                    onChange={(e) => setWhisperKey(e.target.value)}
                    placeholder={apiStatus.whisper ? "••••••••••••••••" : whisperService === "groq" ? "gsk_..." : "sk-..."}
                    className="form-input pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowWhisperKey(!showWhisperKey)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text"
                  >
                    {showWhisperKey ? <EyeOffIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <p className="input-hint">
                {whisperService === "groq" ? (
                  <>
                    Get free key from{" "}
                    <a href="https://console.groq.com/keys" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                      console.groq.com/keys
                    </a>
                  </>
                ) : (
                  <>
                    Get key from{" "}
                    <a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                      platform.openai.com/api-keys
                    </a>
                  </>
                )}
              </p>
            </div>

            <button onClick={saveWhisperSettings} disabled={whisperSaving} className="btn btn-primary">
              <SaveIcon className="w-4 h-4" />
              {whisperSaving ? "Saving..." : "Save"}
            </button>
          </div>
        </div>

        {/* GitHub Integration */}
        <div className="card mb-6">
          <div className="card-header">
            <div className="card-title">
              <GithubIcon className="w-[18px] h-[18px]" />
              GitHub Integration
            </div>
            <StatusBadge configured={apiStatus.github} label={apiStatus.githubOrg || undefined} />
          </div>
          <div className="card-body">
            <div className="form-group">
              <label className="form-label">Personal Access Token</label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <input
                    type={showGithubToken ? "text" : "password"}
                    value={githubToken}
                    onChange={(e) => setGithubToken(e.target.value)}
                    placeholder={apiStatus.github ? "••••••••••••••••" : "ghp_..."}
                    className="form-input pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowGithubToken(!showGithubToken)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text"
                  >
                    {showGithubToken ? <EyeOffIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <p className="input-hint">
                Needs <code className="bg-bg-input px-1 rounded">repo</code> and{" "}
                <code className="bg-bg-input px-1 rounded">read:org</code> scopes.{" "}
                <a href="https://github.com/settings/tokens/new" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                  Create token
                </a>
              </p>
            </div>

            <div className="form-group">
              <label className="form-label">
                Organization <span className="form-hint">(optional)</span>
              </label>
              <input
                type="text"
                value={githubOrg}
                onChange={(e) => setGithubOrg(e.target.value)}
                placeholder="e.g., my-company"
                className="form-input"
              />
              <p className="input-hint">Leave empty to use your personal repositories</p>
            </div>

            <button onClick={saveGithubSettings} disabled={githubSaving} className="btn btn-primary">
              <SaveIcon className="w-4 h-4" />
              {githubSaving ? "Saving..." : "Save & Test Connection"}
            </button>
          </div>
        </div>

        {/* Data Storage */}
        <div className="card">
          <div className="card-header">
            <div className="card-title">
              <LayoutIcon className="w-[18px] h-[18px]" />
              Data Storage
            </div>
          </div>
          <div className="card-body">
            <p className="text-text-secondary mb-4">
              Your data is stored securely in the cloud. API keys are encrypted with AES-256-GCM encryption.
            </p>

            <div className="flex gap-3">
              <button onClick={exportData} className="btn btn-secondary">
                <DownloadIcon className="w-4 h-4" />
                Export All Data
              </button>
              <button onClick={clearAllData} className="btn btn-danger">
                <TrashIcon className="w-4 h-4" />
                Clear All Data
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
