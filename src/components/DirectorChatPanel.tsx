"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp, X, Loader2, Mic, MicOff } from "lucide-react";
import { BookProject, Chapter } from "@/lib/types";

interface DirectorChatPanelProps {
  project: BookProject;
  chapter: Chapter;
  memberName: string;
  onProjectUpdated: (project: BookProject) => void;
  onClose: () => void;
}

const QUICK_DIRECTIONS = [
  "Tighten subscene transitions for smoother pacing",
  "Check character & palette consistency across frames",
  "Make Frame 1 scene motion more subtle and painterly",
];

export default function DirectorChatPanel({
  project,
  chapter,
  memberName,
  onProjectUpdated,
  onClose,
}: DirectorChatPanelProps) {
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [project.chatMessages.length]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }
    };
  }, []);

  function toggleVoiceDictation() {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError("Voice dictation is not supported in this browser. Try Chrome or Edge.");
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    setError(null);
    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.continuous = false;

    recognition.onresult = (event: any) => {
      const transcript = event?.results?.[0]?.[0]?.transcript || "";
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);

    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  }

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setSending(true);
    setError(null);
    setInput("");

    try {
      const res = await fetch(`/api/projects/${project.id}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: trimmed,
          authorName: memberName || "Team Member",
          chapterId: chapter.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Chat failed");
      onProjectUpdated(data.project);
    } catch (err: any) {
      setError(err?.message || "Chat failed");
      setInput(trimmed);
    } finally {
      setSending(false);
    }
  }

  return (
    <aside className="flex h-full w-full flex-col border-l border-[#E5E0D8] bg-white">
      <div className="flex h-[46px] shrink-0 items-center justify-between border-b border-[#E5E0D8] px-4">
        <div className="flex items-center gap-2 min-w-0">
          <span className="h-1.5 w-1.5 rounded-full bg-[#245E45]" />
          <h3 className="text-xs font-semibold text-[#161412]">AI Director</h3>
          <span className="truncate font-mono text-[10px] text-[#8A8278]">
            · {chapter.title}
          </span>
        </div>
        <button
          onClick={onClose}
          className="rounded-md p-1 text-[#8A8278] hover:bg-[#F2EFE9] hover:text-[#161412] transition"
          aria-label="Close director chat"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Message Stream */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {project.chatMessages.map((msg) => {
          const isUser = msg.role === "user";
          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
            >
              <span className="mb-1 text-[10px] font-medium text-[#8A8278]">
                {isUser ? msg.authorName : "Director"}
              </span>
              <div
                className={`max-w-[92%] whitespace-pre-wrap rounded-xl px-3.5 py-2.5 text-[12.5px] leading-[1.55] ${
                  isUser
                    ? "bg-[#161412] text-[#F8F6F1]"
                    : "border border-[#ECE7DF] bg-[#FAF9F6] text-[#161412]"
                }`}
              >
                {msg.content}
              </div>
            </div>
          );
        })}

        {sending && (
          <div className="flex items-center gap-2 text-xs text-[#8A8278]">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#C84B28]" />
            <span>Reviewing chapter context...</span>
          </div>
        )}
      </div>

      {/* Subtle Quick Prompts */}
      <div className="border-t border-[#F0ECE4] px-4 pt-2.5 pb-1.5 flex flex-wrap gap-1.5">
        {QUICK_DIRECTIONS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => sendMessage(prompt)}
            disabled={sending}
            className="rounded-md border border-[#E5E0D8] bg-[#FAF9F6] px-2 py-1 text-[10.5px] text-[#57514A] transition hover:border-[#161412]/35 hover:text-[#161412]"
          >
            {prompt}
          </button>
        ))}
      </div>

      {error && (
        <div className="mx-4 mt-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-[11px] text-red-700">
          {error}
        </div>
      )}

      {/* Composer with Voice Dictation */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage(input);
        }}
        className="p-3 border-t border-[#E5E0D8] bg-white"
      >
        <div className="rounded-xl border border-[#E5E0D8] bg-[#FAF9F6] p-2 transition focus-within:border-[#161412] focus-within:bg-white">
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                sendMessage(input);
              }
            }}
            placeholder={listening ? "Listening..." : `Direct as ${memberName}...`}
            className="w-full resize-none bg-transparent px-1.5 py-0.5 text-xs text-[#161412] placeholder:text-[#9A9186] focus:outline-none"
          />
          <div className="mt-1 flex items-center justify-between">
            <button
              type="button"
              onClick={toggleVoiceDictation}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition ${
                listening
                  ? "bg-[#C84B28] text-white"
                  : "text-[#8A8278] hover:bg-[#F2EFE9] hover:text-[#161412]"
              }`}
              title="Dictate note with voice"
            >
              {listening ? <MicOff className="h-3 w-3" /> : <Mic className="h-3 w-3" />}
              <span>{listening ? "Stop" : "Voice"}</span>
            </button>
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#161412] text-white transition hover:bg-[#C84B28] disabled:opacity-35"
              aria-label="Send message"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </form>
    </aside>
  );
}
