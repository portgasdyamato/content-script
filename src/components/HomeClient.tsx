"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Plus, Settings, Trash2, User, BookOpen } from "lucide-react";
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
      setError("Enter a picture book title to begin.");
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

  async function handleDeleteProject(e: React.MouseEvent, id: string, title: string) {
    e.stopPropagation();
    if (!window.confirm(`Delete "${title}" and all its chapters?`)) return;
    const res = await fetch(`/api/projects/${id}`, { method: "DELETE" });
    if (res.ok) {
      setProjects((prev) => prev.filter((p) => p.id !== id));
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#09090B] text-[#F4F4F5]">
      {/* Minimal Dark Studio Header */}
      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#09090B]/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#F4F4F5] text-[#09090B]">
              <BookOpen className="h-3.5 w-3.5" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-serif text-[17px] font-medium tracking-tight text-[#F4F4F5]">
                Storyframe
              </span>
              <span className="hidden sm:inline font-mono text-[10px] uppercase tracking-[0.14em] text-[#71717A]">
                Adaptation Studio
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {memberName.trim() && (
              <div className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-white/[0.06] bg-[#121215] px-3 py-1 text-xs font-medium text-[#A1A1AA]">
                <User className="h-3 w-3 text-[#71717A]" />
                {memberName}
              </div>
            )}
            <button
              onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center gap-2 rounded-full border border-white/[0.06] bg-[#121215] px-3 py-1.5 text-xs font-medium text-[#E4E4E7] transition hover:border-white/[0.14] hover:bg-white/[0.035]"
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  settings.hasApiKey ? "bg-emerald-400" : "bg-sky-400"
                }`}
              />
              <span>{settings.hasApiKey ? "OpenRouter" : "Add API Key"}</span>
              <Settings className="h-3.5 w-3.5 text-[#71717A]" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-12 lg:py-16 space-y-20">
        {/* Hero + New Book Card */}
        <section className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-7 space-y-8 lg:pt-2">
            <div className="space-y-4">
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-sky-400">
                Picture Books → Storyboards &amp; Prompts
              </p>
              <h1 className="font-serif text-[40px] sm:text-[52px] font-medium tracking-[-0.03em] text-[#FAFAFA] leading-[1.06]">
                Your book&apos;s art style,{" "}
                <span className="italic font-normal text-sky-400">kept 1-to-1</span> in every
                frame prompt.
              </h1>
              <p className="max-w-lg text-[15px] leading-[1.65] text-[#A1A1AA]">
                Upload illustrations and story pages, decode a reusable Art Style Bible, write the
                storyline by scenes and subscenes, and export copy-ready frame and image-to-video
                scene prompts.
              </p>
            </div>

            {/* Typographic 3-Step Index */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 border-t border-white/[0.06] pt-7">
              {[
                {
                  num: "01",
                  title: "Upload pages",
                  desc: "Drop reference spreads & story pages per chapter.",
                },
                {
                  num: "02",
                  title: "Style & Storyline",
                  desc: "Decode the 1-to-1 style bible and scenes / subscenes.",
                },
                {
                  num: "03",
                  title: "Frame → Scene",
                  desc: "Copy-ready frame prompts, video prompts & transitions.",
                },
              ].map((step) => (
                <div key={step.num} className="space-y-1.5">
                  <div className="font-mono text-[11px] font-medium text-[#71717A]">{step.num}</div>
                  <div className="text-sm font-semibold text-[#F4F4F5]">{step.title}</div>
                  <p className="text-xs leading-relaxed text-[#8E8E98]">{step.desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Start a Book Card */}
          <div className="lg:col-span-5">
            <form
              onSubmit={handleCreateBook}
              className="rounded-2xl border border-white/[0.06] bg-[#121215] p-6 sm:p-7 space-y-5"
            >
              <div className="space-y-1">
                <h2 className="font-serif text-xl font-medium tracking-tight text-[#FAFAFA]">
                  Start a book
                </h2>
                <p className="text-xs leading-relaxed text-[#8E8E98]">
                  Your name tags uploads and team notes in the AI Director chat.
                </p>
              </div>

              <div className="space-y-3.5">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#A1A1AA] mb-1.5">
                    Your Name
                  </label>
                  <input
                    type="text"
                    value={memberName}
                    onChange={(e) => updateMemberName(e.target.value)}
                    placeholder="e.g. Maya"
                    className="w-full rounded-lg border border-white/[0.06] bg-white/[0.035] px-3.5 py-2.5 text-sm text-[#F4F4F5] placeholder:text-[#52525B] transition focus:border-sky-400/40 focus:bg-[#141418] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#A1A1AA] mb-1.5">
                    Book Title <span className="text-sky-400">*</span>
                  </label>
                  <input
                    type="text"
                    value={bookTitle}
                    onChange={(e) => setBookTitle(e.target.value)}
                    placeholder="e.g. The Moonlit Fox"
                    className="w-full rounded-lg border border-white/[0.06] bg-white/[0.035] px-3.5 py-2.5 text-sm text-[#F4F4F5] placeholder:text-[#52525B] transition focus:border-sky-400/40 focus:bg-[#141418] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#A1A1AA] mb-1.5">
                      Author
                    </label>
                    <input
                      type="text"
                      value={author}
                      onChange={(e) => setAuthor(e.target.value)}
                      placeholder="Optional"
                      className="w-full rounded-lg border border-white/[0.06] bg-white/[0.035] px-3 py-2 text-sm text-[#F4F4F5] placeholder:text-[#52525B] transition focus:border-sky-400/40 focus:bg-[#141418] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#A1A1AA] mb-1.5">
                      First Chapter
                    </label>
                    <input
                      type="text"
                      value={firstChapterTitle}
                      onChange={(e) => setFirstChapterTitle(e.target.value)}
                      placeholder="Chapter 1"
                      className="w-full rounded-lg border border-white/[0.06] bg-white/[0.035] px-3 py-2 text-sm text-[#F4F4F5] placeholder:text-[#52525B] transition focus:border-sky-400/40 focus:bg-[#141418] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {error && (
                <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={creating}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#FAFAFA] px-4 py-2.5 text-sm font-semibold text-[#09090B] transition hover:bg-[#E4E4E7] disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                {creating ? "Creating workspace..." : "Create Book Workspace"}
              </button>
            </form>
          </div>
        </section>

        {/* Shared Projects Library */}
        <section className="space-y-6 border-t border-white/[0.06] pt-12">
          <div>
            <h2 className="font-serif text-2xl font-medium tracking-tight text-[#FAFAFA]">
              Library
            </h2>
            <p className="mt-0.5 text-xs text-[#8E8E98]">
              {projects.length === 0
                ? "No books yet. Create your first workspace above."
                : `${projects.length} shared book${projects.length === 1 ? "" : "s"}`}
            </p>
          </div>

          {projects.length > 0 && (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {projects.map((project) => {
                const totalPages = project.chapters.reduce(
                  (sum, c) => sum + c.referencePages.length,
                  0
                );
                const totalScenes = project.chapters.reduce(
                  (sum, c) => sum + (c.digitizedContent?.scenes?.length || 0),
                  0
                );
                const totalFrames = project.chapters.reduce((sum, c) => sum + c.frames.length, 0);
                const previewImgs = project.chapters
                  .flatMap((c) => c.referencePages)
                  .slice(0, 3);

                return (
                  <div
                    key={project.id}
                    onClick={() => router.push(`/projects/${project.id}`)}
                    className="group cursor-pointer rounded-xl border border-white/[0.06] bg-[#121215] p-4 transition hover:border-white/[0.14] hover:bg-white/[0.02] flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3.5">
                      <div className="grid h-28 grid-cols-3 gap-1.5 overflow-hidden rounded-lg bg-white/[0.035] p-1.5">
                        {previewImgs.length > 0 ? (
                          previewImgs.map((pg) => (
                            <img
                              key={pg.id}
                              src={pg.url}
                              alt={pg.originalName}
                              className="h-full w-full rounded object-cover"
                            />
                          ))
                        ) : (
                          <div className="col-span-3 flex h-full items-center justify-center font-mono text-[11px] text-[#52525B]">
                            No reference pages
                          </div>
                        )}
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-serif text-lg font-medium tracking-tight text-[#FAFAFA] line-clamp-1 group-hover:text-sky-400 transition-colors">
                            {project.title}
                          </h3>
                          <ArrowUpRight className="h-4 w-4 shrink-0 text-[#52525B] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#F4F4F5]" />
                        </div>
                        <p className="text-xs text-[#8E8E98]">
                          {project.author ? `${project.author} · ` : ""}
                          {project.createdBy}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-white/[0.05] pt-3">
                      <div className="flex items-center gap-3 font-mono text-[11px] text-[#8E8E98] tabular-nums">
                        <span>{totalPages} pg</span>
                        <span>·</span>
                        <span>{totalScenes} sc</span>
                        <span>·</span>
                        <span>{totalFrames} fr</span>
                        {project.styleBible && (
                          <>
                            <span>·</span>
                            <span className="text-emerald-400 font-medium">Style</span>
                          </>
                        )}
                      </div>
                      <button
                        onClick={(e) => handleDeleteProject(e, project.id, project.title)}
                        className="rounded-md p-1 text-[#52525B] opacity-0 group-hover:opacity-100 hover:bg-rose-500/15 hover:text-rose-400 transition"
                        title="Delete book"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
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
