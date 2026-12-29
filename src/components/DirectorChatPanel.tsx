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
    <aside className="flex h-full w-full flex-col border-l border-white/[0.06] bg-[#121215]">
      <div className="flex h-[46px] shrink-0 items-center justify-between border-b border-white/[0.06] px-4">
        <div className="flex items-center gap-2 min-w-0">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          <h3 className="text-xs font-semibold text-[#FAFAFA]">AI Director</h3>
          <span className="truncate font-mono text-[10px] text-[#71717A]">
            · {chapter.title}
          </span>
        </div>
        <button
          onClick={onClose}
          className="rounded-md p-1 text-[#71717A] hover:bg-white/[0.06] hover:text-[#F4F4F5] transition"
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
              <span className="mb-1 text-[10px] font-medium text-[#71717A]">
                {isUser ? msg.authorName : "Director"}
              </span>
              <div
                className={`max-w-[92%] whitespace-pre-wrap rounded-xl px-3.5 py-2.5 text-[12.5px] leading-[1.55] ${
                  isUser
                    ? "bg-[#FAFAFA] text-[#09090B]"
                    : "border border-white/[0.06] bg-white/[0.035] text-[#E4E4E7]"
                }`}
              >
                {msg.content}
              </div>
            </div>
          );
        })}

        {sending && (
          <div className="flex items-center gap-2 text-xs text-[#71717A]">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-400" />
            <span>Reviewing chapter context...</span>
          </div>
        )}
      </div>

      {/* Quick Prompts */}
      <div className="border-t border-white/[0.05] px-4 pt-2.5 pb-1.5 flex flex-wrap gap-1.5">
        {QUICK_DIRECTIONS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => sendMessage(prompt)}
            disabled={sending}
            className="rounded-md border border-white/[0.06] bg-white/[0.035] px-2 py-1 text-[10.5px] text-[#A1A1AA] transition hover:border-white/[0.14] hover:text-[#F4F4F5]"
          >
            {prompt}
          </button>
        ))}
      </div>

      {error && (
        <div className="mx-4 mt-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-[11px] text-rose-300">
          {error}
        </div>
      )}

      {/* Composer with Voice Dictation */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage(input);
        }}
        className="p-3 border-t border-white/[0.06] bg-[#121215]"
      >
        <div className="rounded-xl border border-white/[0.06] bg-white/[0.035] p-2 transition focus-within:border-sky-400/40">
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
            className="w-full resize-none bg-transparent px-1.5 py-0.5 text-xs text-[#F4F4F5] placeholder:text-[#52525B] focus:outline-none"
          />
          <div className="mt-1 flex items-center justify-between">
            <button
              type="button"
              onClick={toggleVoiceDictation}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition ${
                listening
                  ? "bg-sky-500 text-[#09090B] font-semibold"
                  : "text-[#71717A] hover:bg-[#26262C] hover:text-[#F4F4F5]"
              }`}
              title="Dictate note with voice"
            >
              {listening ? <MicOff className="h-3 w-3" /> : <Mic className="h-3 w-3" />}
              <span>{listening ? "Stop" : "Voice"}</span>
            </button>
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FAFAFA] text-[#09090B] transition hover:bg-[#E4E4E7] disabled:opacity-30"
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
