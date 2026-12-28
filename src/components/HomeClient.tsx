"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Settings,
  Plus,
  Sparkles,
  Upload,
  Film,
  MessageSquare,
  ArrowRight,
  Trash2,
  User,
  Palette,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { BookProject, PublicAppSettings } from "@/lib/types";
import SettingsModal from "./SettingsModal";

const MEMBER_STORAGE_KEY = "storyframe_member_name";

interface HomeClientProps {
  initialProjects: BookProject[];
  initialSettings: PublicAppSettings;
}

export default function HomeClient({
  initialProjects,
  initialSettings,
}: HomeClientProps) {
  const router = useRouter();
  const [projects, setProjects] = useState<BookProject[]>(initialProjects);
  const [settings, setSettings] = useState<PublicAppSettings>(initialSettings);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [memberName, setMemberName] = useState("");
  const [bookTitle, setBookTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [firstChapterTitle, setFirstChapterTitle] = useState("Chapter 1");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem(MEMBER_STORAGE_KEY);
    if (saved) setMemberName(saved);
  }, []);

  function updateMemberName(val: string) {
    setMemberName(val);
    window.localStorage.setItem(MEMBER_STORAGE_KEY, val);
  }

  async function handleCreateBook(e: React.FormEvent) {
    e.preventDefault();
    if (!bookTitle.trim()) {
      setError("Please enter a picture book title.");
      return;
    }
    const effectiveMember = memberName.trim() || "Creative Director";
    updateMemberName(effectiveMember);

    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: bookTitle.trim(),
          author: author.trim(),
          firstChapterTitle: firstChapterTitle.trim() || "Chapter 1",
          createdBy: effectiveMember,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create book");
      router.push(`/projects/${data.project.id}`);
    } catch (err: any) {
      setError(err?.message || "Failed to create book");
      setCreating(false);
    }
  }

  async function handleDeleteProject(id: string, title: string) {
    if (!window.confirm(`Delete "${title}" and all its chapters?`)) return;
    const res = await fetch(`/api/projects/${id}`, { method: "DELETE" });
    if (res.ok) {
      setProjects((prev) => prev.filter((p) => p.id !== id));
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-[#E6DDD0] bg-[#FAF7F2]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1E1A16] text-[#FAF7F2] shadow-xs">
              <BookOpen className="h-4.5 w-4.5" />
            </div>
            <div>
              <div className="font-serif text-lg font-semibold leading-tight tracking-tight text-[#1E1A16]">
                Storyframe
              </div>
              <div className="text-[11px] font-medium tracking-wide text-[#7D7063]">
                Picture books → video prompts
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {memberName.trim() && (
              <div className="hidden sm:flex items-center gap-1.5 rounded-full border border-[#E6DDD0] bg-white px-3 py-1.5 text-xs font-medium text-[#4A4036]">
                <User className="h-3.5 w-3.5 text-[#D45530]" />
                {memberName}
              </div>
            )}
            <button
              onClick={() => setSettingsOpen(true)}
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                settings.hasApiKey
                  ? "border-[#E6DDD0] bg-white text-[#1E1A16] hover:bg-[#F3EDE3]"
                  : "border-[#D45530] bg-[#D45530]/10 text-[#B34020] hover:bg-[#D45530]/15"
              }`}
            >
              {settings.hasApiKey ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-[#2B6E52]" />
              ) : (
                <AlertCircle className="h-3.5 w-3.5 text-[#D45530]" />
              )}
              <span>{settings.hasApiKey ? "OpenRouter Ready" : "Connect OpenRouter"}</span>
              <Settings className="h-3.5 w-3.5 opacity-70" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-10 space-y-14">
        {/* Hero + Start Book Card */}
        <section className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#D45530]/25 bg-[#D45530]/8 px-3.5 py-1 text-xs font-semibold text-[#B34020]">
              <Sparkles className="h-3.5 w-3.5" />
              For digitizing picture books
            </div>
            <h1 className="font-serif text-4xl sm:text-5xl font-semibold tracking-tight text-[#1E1A16] leading-[1.08]">
              Your book&apos;s art style,{" "}
              <span className="italic text-[#D45530]">kept 1-to-1</span> in every frame.
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-[#5D5247]">
              Upload reference pages from any chapter, digitize storylines and rhymes, decode
              palette, linework, texture, and characters, generate full frame, scene, and
              transition prompts with editable placeholders — and render style-locked frames
              directly via OpenRouter.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-[#6E6256]">
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-[#E6DDD0] px-2.5 py-1">
                <Palette className="h-3.5 w-3.5 text-[#D45530]" /> 1-to-1 Art Style Lock
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-[#E6DDD0] px-2.5 py-1">
                <Film className="h-3.5 w-3.5 text-[#2B6E52]" /> Frame + Scene + Transition Prompts
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-[#E6DDD0] px-2.5 py-1">
                <MessageSquare className="h-3.5 w-3.5 text-[#C98A2E]" /> Shared AI Director Chat
              </span>
            </div>
          </div>

          {/* Start a Book Form Card */}
          <div className="lg:col-span-5">
            <form
              onSubmit={handleCreateBook}
              className="rounded-2xl border border-[#E6DDD0] bg-white p-6 shadow-sm space-y-4"
            >
              <div>
                <h2 className="font-serif text-xl font-semibold text-[#1E1A16]">
                  Get started
                </h2>
                <p className="mt-0.5 text-xs text-[#7D7063]">
                  Tell the team who you are, then start a book. Your name appears on uploads and
                  chat messages.
                </p>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="text-xs font-semibold text-[#4A4036] block mb-1">
                    Your name
                  </label>
                  <input
                    type="text"
                    value={memberName}
                    onChange={(e) => updateMemberName(e.target.value)}
                    placeholder="e.g. Maya (Art Director)"
                    className="w-full rounded-xl border border-[#DDD2C2] bg-[#FAF7F2]/60 px-3.5 py-2.5 text-sm text-[#1E1A16] placeholder:text-[#A39688] focus:border-[#D45530] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#4A4036] block mb-1">
                    Picture book title *
                  </label>
                  <input
                    type="text"
                    value={bookTitle}
                    onChange={(e) => setBookTitle(e.target.value)}
                    placeholder="e.g. The Moonlit Fox & The Paper Boat"
                    className="w-full rounded-xl border border-[#DDD2C2] bg-[#FAF7F2]/60 px-3.5 py-2.5 text-sm text-[#1E1A16] placeholder:text-[#A39688] focus:border-[#D45530] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-[#4A4036] block mb-1">
                      Author / Illustrator
                    </label>
                    <input
                      type="text"
                      value={author}
                      onChange={(e) => setAuthor(e.target.value)}
                      placeholder="Optional"
                      className="w-full rounded-xl border border-[#DDD2C2] bg-[#FAF7F2]/60 px-3 py-2 text-sm text-[#1E1A16] placeholder:text-[#A39688] focus:border-[#D45530] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#4A4036] block mb-1">
                      First chapter
                    </label>
                    <input
                      type="text"
                      value={firstChapterTitle}
                      onChange={(e) => setFirstChapterTitle(e.target.value)}
                      placeholder="Chapter 1"
                      className="w-full rounded-xl border border-[#DDD2C2] bg-[#FAF7F2]/60 px-3 py-2 text-sm text-[#1E1A16] placeholder:text-[#A39688] focus:border-[#D45530] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={creating}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#D45530] px-4 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-[#BA4624] disabled:opacity-60"
              >
                <Plus className="h-4 w-4" />
                {creating ? "Creating book workspace..." : "Start Book Project"}
              </button>
            </form>
          </div>
        </section>

        {/* 4-Step Process Strip */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              num: "01",
              title: "Upload pages",
              desc: "Up to 10 photos of illustrations and story pages per batch, 25MB each.",
              icon: Upload,
            },
            {
              num: "02",
              title: "Decode the style",
              desc: "Palette, linework, texture, characters, plus digitized rhymes & storylines.",
              icon: Palette,
            },
            {
              num: "03",
              title: "Frame-by-frame prompts",
              desc: "Frame, scene & transition prompts with editable {{placeholders}} for every beat.",
              icon: Film,
            },
            {
              num: "04",
              title: "Generate & refine",
              desc: "Create 1-to-1 style-preserved frames and collaborate in one AI director chat.",
              icon: MessageSquare,
            },
          ].map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.num}
                className="rounded-2xl border border-[#E6DDD0] bg-white/80 p-5 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold tracking-wider text-[#D45530]">
                    {step.num}
                  </span>
                  <Icon className="h-4 w-4 text-[#7D7063]" />
                </div>
                <h3 className="font-serif text-base font-semibold text-[#1E1A16]">
                  {step.title}
                </h3>
                <p className="text-xs leading-relaxed text-[#6E6256]">{step.desc}</p>
              </div>
            );
          })}
        </section>

        {/* Shared Team Projects */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-serif text-2xl font-semibold text-[#1E1A16]">
                Shared Book Projects
              </h2>
              <p className="text-xs text-[#7D7063]">
                {projects.length === 0
                  ? "No books yet — start your first picture book above."
                  : `${projects.length} active book project${projects.length === 1 ? "" : "s"} stored locally`}
              </p>
            </div>
          </div>

          {projects.length > 0 && (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {projects.map((project) => {
                const totalPages = project.chapters.reduce(
                  (sum, c) => sum + c.referencePages.length,
                  0
                );
                const totalFrames = project.chapters.reduce((sum, c) => sum + c.frames.length, 0);
                const generatedCount = project.chapters.reduce(
                  (sum, c) =>
                    sum + c.frames.filter((f) => f.generatedImages.length > 0).length,
                  0
                );
                const previewImgs = project.chapters
                  .flatMap((c) => c.referencePages)
                  .slice(0, 3);

                return (
                  <div
                    key={project.id}
                    className="group flex flex-col justify-between rounded-2xl border border-[#E6DDD0] bg-white p-5 shadow-2xs transition hover:border-[#D45530]/40 hover:shadow-md"
                  >
                    <div className="space-y-3.5">
                      {/* Thumbnails strip */}
                      <div className="flex h-24 items-center gap-2 overflow-hidden rounded-xl bg-[#FAF7F2] p-2 border border-[#EFE7DB]">
                        {previewImgs.length > 0 ? (
                          previewImgs.map((pg) => (
                            <img
                              key={pg.id}
                              src={pg.url}
                              alt={pg.originalName}
                              className="h-full w-1/3 rounded-lg object-cover border border-[#E6DDD0]"
                            />
                          ))
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-xs text-[#9C8E7E]">
                            No pages uploaded yet
                          </div>
                        )}
                      </div>

                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-serif text-lg font-semibold text-[#1E1A16] line-clamp-1">
                            {project.title}
                          </h3>
                          {project.styleBible && (
                            <span className="shrink-0 rounded-full bg-[#2B6E52]/10 px-2 py-0.5 text-[10px] font-semibold text-[#2B6E52]">
                              Style Locked
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#7D7063]">
                          {project.author ? `by ${project.author} · ` : ""}
                          Started by {project.createdBy}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2 text-[11px] text-[#5D5247]">
                        <span className="rounded-md bg-[#FAF7F2] px-2 py-1 border border-[#EFE7DB]">
                          {project.chapters.length} chapter{project.chapters.length === 1 ? "" : "s"}
                        </span>
                        <span className="rounded-md bg-[#FAF7F2] px-2 py-1 border border-[#EFE7DB]">
                          {totalPages} ref page{totalPages === 1 ? "" : "s"}
                        </span>
                        <span className="rounded-md bg-[#FAF7F2] px-2 py-1 border border-[#EFE7DB]">
                          {totalFrames} beats · {generatedCount} frames
                        </span>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-[#F1EAE0] pt-3.5">
                      <button
                        onClick={() => handleDeleteProject(project.id, project.title)}
                        className="rounded-lg p-1.5 text-[#9C8E7E] hover:bg-red-50 hover:text-red-600 transition"
                        title="Delete book project"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => router.push(`/projects/${project.id}`)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E1A16] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#D45530]"
                      >
                        Open Studio
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onSaved={setSettings}
      />
    </div>
  );
}
