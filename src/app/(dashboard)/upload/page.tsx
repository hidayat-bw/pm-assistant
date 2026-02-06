"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  UploadIcon,
  FileTextIcon,
  XCircleIcon,
  TrashIcon,
  ArrowRightIcon,
} from "@/components/ui/icons";

export default function UploadPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [brdContent, setBrdContent] = useState("");
  const [title, setTitle] = useState("");
  const [clientName, setClientName] = useState("");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const handleFileSelect = async (selectedFile: File) => {
    if (!selectedFile.name.endsWith(".md") && !selectedFile.name.endsWith(".txt")) {
      setError("Please select a Markdown (.md) or text (.txt) file");
      return;
    }

    setFile(selectedFile);
    setError(null);

    // Read file content
    const text = await selectedFile.text();
    setBrdContent(text);

    // Extract title from content
    const titleMatch = text.match(/^#\s*BRD:\s*(.+)$/m);
    if (titleMatch) {
      setTitle(titleMatch[1].trim());
    } else {
      // Use filename as title
      setTitle(selectedFile.name.replace(/\.(md|txt)$/, ""));
    }

    // Try to extract client name
    const clientMatch = text.match(/\*\*Client:\*\*\s*(.+)$/m);
    if (clientMatch) {
      setClientName(clientMatch[1].trim());
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);

    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile) {
      handleFileSelect(droppedFile);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      handleFileSelect(selectedFile);
    }
  };

  const removeFile = () => {
    setFile(null);
    setBrdContent("");
    setTitle("");
    setClientName("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const uploadBrd = async () => {
    if (!brdContent.trim()) {
      setError("Please provide BRD content");
      return;
    }

    if (!title.trim()) {
      setError("Please provide a title");
      return;
    }

    setUploading(true);
    setError(null);

    try {
      const res = await fetch("/api/brds/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          content: brdContent,
          clientName: clientName || null,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to upload BRD");
      }

      const data = await res.json();
      router.push(`/prds/generate?brdId=${data.brdId}`);
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Failed to upload BRD";
      setError(message);
    } finally {
      setUploading(false);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <>
      <header className="bg-bg-card border-b border-border px-8 py-4 sticky top-0 z-50">
        <h1 className="text-xl font-semibold">Upload BRD</h1>
      </header>

      <div className="p-8 max-w-3xl">
        {error && (
          <div className="alert alert-error mb-6">
            <XCircleIcon className="w-5 h-5 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Dropzone */}
        {!file && (
          <div className="card mb-6">
            <div className="card-header">
              <div className="card-title">
                <UploadIcon className="w-[18px] h-[18px]" />
                Upload BRD File
              </div>
            </div>
            <div className="card-body">
              <div
                className={`border-2 border-dashed rounded-[var(--radius)] p-12 text-center cursor-pointer transition-all ${
                  dragOver
                    ? "border-primary bg-primary-light scale-[1.01]"
                    : "border-border bg-bg-input hover:border-primary hover:bg-primary-light"
                }`}
                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
              >
                <UploadIcon className="w-12 h-12 mx-auto mb-4 text-text-muted" />
                <p className="text-text-secondary mb-2">
                  Drop your BRD file here, or click to browse
                </p>
                <p className="text-xs text-text-muted">
                  Supports Markdown (.md) and text (.txt) files
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".md,.txt"
                  onChange={handleInputChange}
                  className="hidden"
                />
              </div>
            </div>
          </div>
        )}

        {/* File Preview */}
        {file && (
          <>
            <div className="card mb-6">
              <div className="card-header">
                <div className="card-title">
                  <FileTextIcon className="w-[18px] h-[18px]" />
                  Uploaded File
                </div>
              </div>
              <div className="card-body">
                <div className="flex items-center gap-4 p-4 bg-bg-input rounded-[var(--radius-sm)]">
                  <div className="w-10 h-10 bg-primary-light rounded-[var(--radius-sm)] flex items-center justify-center text-primary">
                    <FileTextIcon className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium truncate">{file.name}</div>
                    <div className="text-xs text-text-muted">{formatFileSize(file.size)}</div>
                  </div>
                  <button
                    onClick={removeFile}
                    className="p-2 rounded-[var(--radius-sm)] text-text-muted hover:bg-danger-light hover:text-danger transition-colors"
                  >
                    <TrashIcon className="w-5 h-5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Edit Details */}
            <div className="card mb-6">
              <div className="card-header">
                <div className="card-title">BRD Details</div>
              </div>
              <div className="card-body">
                <div className="form-group">
                  <label className="form-label">Title</label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="BRD Title"
                    className="form-input"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">
                    Client Name <span className="form-hint">(optional)</span>
                  </label>
                  <input
                    type="text"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="e.g., Acme Corp"
                    className="form-input"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Content</label>
                  <textarea
                    value={brdContent}
                    onChange={(e) => setBrdContent(e.target.value)}
                    className="form-input textarea-mono min-h-[300px]"
                  />
                </div>

                <button
                  onClick={uploadBrd}
                  disabled={uploading}
                  className="btn btn-primary btn-lg"
                >
                  <ArrowRightIcon className="w-[18px] h-[18px]" />
                  {uploading ? "Uploading..." : "Upload & Generate PRD"}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
}
