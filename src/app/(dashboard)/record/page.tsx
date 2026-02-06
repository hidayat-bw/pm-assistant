"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  MicrophoneIcon,
  StopIcon,
  WarningIcon,
  UserIcon,
  ArrowRightIcon,
  DownloadIcon,
  CheckCircleIcon,
  XCircleIcon,
} from "@/components/ui/icons";

type RecordingState = "idle" | "recording" | "processing" | "completed";
type ApiStatus = { claude: boolean; whisper: boolean; github: boolean };

export default function RecordPage() {
  const router = useRouter();

  // Form state
  const [clientName, setClientName] = useState("");
  const [projectName, setProjectName] = useState("");

  // Recording state
  const [recordingState, setRecordingState] = useState<RecordingState>("idle");
  const [transcript, setTranscript] = useState("");
  const [recordingTime, setRecordingTime] = useState(0);
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [endTime, setEndTime] = useState<Date | null>(null);
  const [wordCount, setWordCount] = useState(0);

  // Audio
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Status
  const [apiStatus, setApiStatus] = useState<ApiStatus>({ claude: false, whisper: false, github: false });
  const [error, setError] = useState<string | null>(null);
  const [isTranscribing, setIsTranscribing] = useState(false);

  useEffect(() => {
    fetchApiStatus();

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  const fetchApiStatus = async () => {
    try {
      const res = await fetch("/api/settings/status");
      if (res.ok) {
        const data = await res.json();
        setApiStatus(data);
      }
    } catch {
      // Failed to fetch API status
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        setAudioBlob(blob);
      };

      mediaRecorder.start(1000); // Capture in 1-second chunks

      setRecordingState("recording");
      setStartTime(new Date());
      setError(null);

      // Start timer
      timerRef.current = setInterval(() => {
        setRecordingTime(t => t + 1);
      }, 1000);

    } catch {
      setError("Failed to access microphone. Please grant permission and try again.");
    }
  };

  const stopRecording = async () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
    }

    if (timerRef.current) {
      clearInterval(timerRef.current);
    }

    setEndTime(new Date());
    setRecordingState("processing");

    // Wait for blob to be ready
    await new Promise(resolve => setTimeout(resolve, 500));

    // Auto-transcribe if Whisper is configured
    if (apiStatus.whisper && audioChunksRef.current.length > 0) {
      await transcribeAudio();
    } else {
      setRecordingState("completed");
    }
  };

  const transcribeAudio = async () => {
    const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
    setIsTranscribing(true);

    try {
      const formData = new FormData();
      formData.append("audio", blob, "recording.webm");

      const res = await fetch("/api/transcribe", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Transcription failed");
      }

      const data = await res.json();
      setTranscript(data.text);
      setWordCount(data.text.split(/\s+/).filter(Boolean).length);

    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Transcription failed";
      setError(message);
    } finally {
      setIsTranscribing(false);
      setRecordingState("completed");
    }
  };

  const downloadAudio = () => {
    if (!audioBlob) return;

    const date = new Date().toISOString().split("T")[0];
    const time = new Date().toTimeString().split(" ")[0].replace(/:/g, "-");
    const slug = clientName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "") || "recording";

    const url = URL.createObjectURL(audioBlob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${date}_${time}_${slug}.webm`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const toggleRecording = () => {
    if (recordingState === "idle") {
      if (!clientName.trim()) {
        setError("Please enter a client name before recording");
        return;
      }
      startRecording();
    } else if (recordingState === "recording") {
      stopRecording();
    }
  };

  const discardRecording = () => {
    if (confirm("Discard this recording?")) {
      resetState();
    }
  };

  const resetState = () => {
    setRecordingState("idle");
    setTranscript("");
    setRecordingTime(0);
    setStartTime(null);
    setEndTime(null);
    setWordCount(0);
    setAudioBlob(null);
    audioChunksRef.current = [];
  };

  const proceedToGenerate = async () => {
    if (!transcript.trim()) {
      setError("Please add a transcript before proceeding");
      return;
    }

    // Save session and navigate to BRD generation
    try {
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientName,
          projectName,
          transcript,
          startTime: startTime?.toISOString(),
          endTime: endTime?.toISOString(),
          wordCount,
        }),
      });

      if (res.ok) {
        const { sessionId } = await res.json();
        router.push(`/brds/generate?sessionId=${sessionId}`);
      } else {
        const data = await res.json();
        setError(data.error || "Failed to save session");
      }
    } catch {
      setError("Failed to save session");
    }
  };

  const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const formatTimeDisplay = (date: Date | null) => {
    if (!date) return "--:--:--";
    return date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  };

  // Keyboard shortcut for recording
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space" && e.target === document.body) {
        e.preventDefault();
        if (recordingState === "idle" || recordingState === "recording") {
          toggleRecording();
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recordingState, clientName]);

  const showSetupWarning = !apiStatus.claude || !apiStatus.whisper;

  return (
    <>
      <header className="bg-bg-card border-b border-border px-8 py-4 sticky top-0 z-50 flex items-center justify-between">
        <h1 className="text-xl font-semibold">Record Discovery Session</h1>
      </header>

      <div className="p-8 max-w-4xl">
        {/* Setup Warning */}
        {showSetupWarning && (
          <div className="alert alert-warning mb-6">
            <WarningIcon className="w-5 h-5 flex-shrink-0 mt-0.5" />
            <div>
              <strong>Setup required:</strong> Configure your API keys in{" "}
              <Link href="/settings" className="underline font-medium">Settings</Link>.
              <br />
              <span className="text-sm opacity-80">
                • Whisper (Groq) - FREE for transcription • Claude - for BRD generation
              </span>
            </div>
          </div>
        )}

        {error && (
          <div className="alert alert-error mb-6">
            <XCircleIcon className="w-5 h-5 flex-shrink-0" />
            <span>{error}</span>
            <button onClick={() => setError(null)} className="ml-auto hover:opacity-70">×</button>
          </div>
        )}

        {/* Session Details */}
        <div className="card mb-6">
          <div className="card-header">
            <div className="card-title">
              <UserIcon className="w-[18px] h-[18px]" />
              Session Details
            </div>
          </div>
          <div className="card-body">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="form-group">
                <label className="form-label">
                  Client Name <span className="form-hint">*required</span>
                </label>
                <input
                  type="text"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="e.g., Acme Corp"
                  className="form-input"
                  disabled={recordingState !== "idle"}
                />
              </div>
              <div className="form-group">
                <label className="form-label">
                  Project/Feature Name <span className="form-hint">(optional)</span>
                </label>
                <input
                  type="text"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  placeholder="e.g., Customer Portal Redesign"
                  className="form-input"
                  disabled={recordingState !== "idle"}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Recording */}
        <div className="card mb-6">
          <div className="card-header">
            <div className="card-title">
              <MicrophoneIcon className="w-[18px] h-[18px]" />
              Recording
            </div>
          </div>
          <div className="card-body">
            <div className="flex flex-col lg:flex-row gap-8">
              {/* Recorder */}
              <div className="flex-1">
                <div className="text-center py-10 px-4 bg-gradient-to-b from-bg-input to-bg-card rounded-[var(--radius)]">
                  {/* Waveform */}
                  {recordingState === "recording" && (
                    <div className="flex items-center justify-center gap-1 h-10 mb-4">
                      {[1, 2, 3, 4, 5, 6, 7].map((i) => (
                        <div
                          key={i}
                          className="w-1 bg-danger rounded-sm waveform-bar"
                          style={{ height: `${12 + (i % 4) * 8}px` }}
                        />
                      ))}
                    </div>
                  )}

                  {/* Timer */}
                  <div className="font-mono text-3xl font-semibold mb-4">
                    {formatTime(recordingTime)}
                  </div>

                  {/* Record Button */}
                  <button
                    onClick={toggleRecording}
                    disabled={recordingState === "processing" || recordingState === "completed"}
                    className={`w-[120px] h-[120px] rounded-full border-0 cursor-pointer transition-all duration-300 flex items-center justify-center mx-auto mb-6 ${
                      recordingState === "recording"
                        ? "bg-danger shadow-[0_8px_32px_rgba(220,38,38,0.35)] animate-pulse-recording"
                        : "bg-gradient-to-br from-primary to-purple-600 shadow-[0_8px_32px_rgba(37,99,235,0.35)] hover:scale-105 hover:shadow-[0_12px_40px_rgba(37,99,235,0.45)]"
                    } disabled:opacity-50 disabled:cursor-not-allowed`}
                  >
                    {recordingState === "recording" ? (
                      <StopIcon className="w-10 h-10 text-white" />
                    ) : (
                      <MicrophoneIcon className="w-10 h-10 text-white" />
                    )}
                  </button>

                  {/* Status */}
                  <div className={`text-base font-medium mb-1 ${recordingState === "recording" ? "text-danger" : "text-text"}`}>
                    {recordingState === "idle" && "Ready to Record"}
                    {recordingState === "recording" && "Recording..."}
                    {recordingState === "processing" && "Processing..."}
                    {recordingState === "completed" && "Recording Complete"}
                  </div>
                  <div className="text-sm text-text-muted">
                    {recordingState === "idle" && "Click the button or press Space to start"}
                    {recordingState === "recording" && "Click again or press Space to stop"}
                    {recordingState === "processing" && "Transcribing audio..."}
                    {recordingState === "completed" && "Review transcript below"}
                  </div>
                </div>
              </div>

              {/* Session Info */}
              <div className="w-full lg:w-[280px] flex-shrink-0">
                <div className="bg-bg-input rounded-[var(--radius-sm)] p-4 space-y-0">
                  <div className="flex justify-between py-2 border-b border-border text-sm">
                    <span className="text-text-muted">Status</span>
                    <span className={`badge ${
                      recordingState === "idle" ? "badge-warning" :
                      recordingState === "recording" ? "badge-error" :
                      "badge-success"
                    }`}>
                      {recordingState === "idle" ? "Not Started" :
                       recordingState === "recording" ? "Recording" :
                       recordingState === "processing" ? "Processing" :
                       "Complete"}
                    </span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-border text-sm">
                    <span className="text-text-muted">Started</span>
                    <span className="font-medium">{formatTimeDisplay(startTime)}</span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-border text-sm">
                    <span className="text-text-muted">Ended</span>
                    <span className="font-medium">{formatTimeDisplay(endTime)}</span>
                  </div>
                  <div className="flex justify-between py-2 text-sm">
                    <span className="text-text-muted">Word Count</span>
                    <span className="font-medium">{wordCount}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Post-Recording Actions */}
        {recordingState === "completed" && (
          <div className="card mb-6">
            <div className="card-header">
              <div className="card-title">
                <CheckCircleIcon className="w-[18px] h-[18px]" />
                Recording Complete
              </div>
            </div>
            <div className="card-body">
              {/* Audio download */}
              {audioBlob && (
                <div className="alert alert-info mb-4">
                  <div className="flex-1">
                    <strong>Audio recorded!</strong> Download to transcribe externally if needed.
                  </div>
                  <button onClick={downloadAudio} className="btn btn-secondary ml-4">
                    <DownloadIcon className="w-4 h-4" />
                    Download Audio
                  </button>
                </div>
              )}

              {/* Transcribing indicator */}
              {isTranscribing && (
                <div className="text-center py-8">
                  <div className="spinner mx-auto mb-4" />
                  <div className="text-text-secondary">Transcribing audio with Whisper...</div>
                  <div className="text-text-muted text-sm">This may take a moment for longer recordings</div>
                </div>
              )}

              {/* No Whisper configured */}
              {!apiStatus.whisper && !isTranscribing && (
                <div className="alert alert-info mb-4">
                  <strong>Auto-transcription not configured.</strong> Go to{" "}
                  <Link href="/settings" className="underline">Settings</Link> to add a free Groq API key,
                  or download the audio and transcribe manually.
                </div>
              )}

              {/* Transcript */}
              {!isTranscribing && (
                <>
                  <div className="form-group">
                    <label className="form-label">
                      Transcript <span className="form-hint">(paste or type here)</span>
                    </label>
                    <textarea
                      value={transcript}
                      onChange={(e) => {
                        setTranscript(e.target.value);
                        setWordCount(e.target.value.split(/\s+/).filter(Boolean).length);
                      }}
                      placeholder="Paste or type the conversation transcript here..."
                      className="form-input textarea-mono min-h-[200px]"
                    />
                  </div>

                  <div className="flex gap-3 mt-4">
                    <button onClick={proceedToGenerate} className="btn btn-primary btn-lg">
                      <ArrowRightIcon className="w-[18px] h-[18px]" />
                      Generate BRD
                    </button>
                    <button onClick={discardRecording} className="btn btn-ghost">
                      Discard
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
