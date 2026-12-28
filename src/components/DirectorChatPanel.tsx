"use client";

import { useEffect, useRef, useState } from "react";
import { Send, Sparkles, X, Loader2, User } from "lucide-react";
import { BookProject, Chapter } from "@/lib/types";

interface DirectorChatPanelProps {
  project: BookProject;
  chapter: Chapter;
  memberName: string;
  onProjectUpdated: (project: BookProject) => void;
  onClose: () => void;
}

const STARTER_PROMPTS = [
  "Check character & style consistency across all frames",
  "Make the transitions between rhymes smoother and more magical",
  "Suggest richer camera motion for the opening scene prompt",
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
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [project.chatMessages.length]);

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
    <aside className="flex h-full w-full flex-col border-l border-[#E6DDD0] bg-white">
      <div className="flex items-center justify-between border-b border-[#E6DDD0] px-4 py-3.5 bg-[#FAF7F2]">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#D45530] text-white">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h3 className="font-serif text-sm font-semibold text-[#1E1A16]">
              AI Director Chat
            </h3>
            <p className="text-[11px] text-[#7D7063]">
              Shared team room · Context: {chapter.title}
            </p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="rounded-lg p-1.5 text-[#7D7063] hover:bg-[#EFE8DC] hover:text-[#1E1A16]"
          aria-label="Close chat"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3.5">
        {project.chatMessages.map((msg) => {
          const isUser = msg.role === "user";
          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
            >
              <div className="mb-1 flex items-center gap-1 text-[10px] font-semibold text-[#7D7063]">
                {isUser ? (
                  <>
                    <User className="h-3 w-3 text-[#D45530]" />
                    <span>{msg.authorName}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3 w-3 text-[#2B6E52]" />
                    <span>AI Director</span>
                  </>
                )}
              </div>
              <div
                className={`max-w-[92%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                  isUser
                    ? "bg-[#1E1A16] text-[#FAF7F2]"
                    : "border border-[#E6DDD0] bg-[#FAF7F2] text-[#1E1A16]"
                }`}
              >
                {msg.content}
              </div>
            </div>
          );
        })}

        {sending && (
          <div className="flex items-center gap-2 text-xs text-[#7D7063]">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#D45530]" />
            AI Director is reviewing your chapter...
          </div>
        )}
      </div>

      {/* Quick Starters */}
      <div className="border-t border-[#F1EAE0] px-4 pt-2.5 pb-1 flex flex-wrap gap-1.5">
        {STARTER_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => sendMessage(prompt)}
            disabled={sending}
            className="rounded-lg border border-[#E6DDD0] bg-[#FAF7F2] px-2 py-1 text-[10px] text-[#5D5247] hover:border-[#D45530]/50 hover:text-[#1E1A16] transition"
          >
            {prompt}
          </button>
        ))}
      </div>

      {error && (
        <div className="mx-4 mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-[11px] text-red-700">
          {error}
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage(input);
        }}
        className="p-3.5 border-t border-[#E6DDD0] bg-white"
      >
        <div className="flex items-end gap-2">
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
            placeholder={`Message as ${memberName}...`}
            className="flex-1 resize-none rounded-xl border border-[#DDD2C2] bg-[#FAF7F2]/60 px-3 py-2 text-xs text-[#1E1A16] placeholder:text-[#A39688] focus:border-[#D45530] focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#D45530] text-white shadow-xs hover:bg-[#BA4624] disabled:opacity-50"
            aria-label="Send message"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </form>
    </aside>
  );
}
