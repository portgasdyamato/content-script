"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Plus,
  Settings,
  Trash2,
  User,
  BookOpen,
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
    <div className="min-h-screen flex flex-col bg-[#F8F6F1]">
      {/* Minimal Editorial Header */}
      <header className="sticky top-0 z-30 border-b border-[#E5E0D8] bg-[#F8F6F1]/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#161412] text-[#F8F6F1]">
              <BookOpen className="h-3.5 w-3.5" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-serif text-[17px] font-semibold tracking-tight text-[#161412]">
                Storyframe
              </span>
              <span className="hidden sm:inline font-mono text-[10px] uppercase tracking-[0.14em] text-[#8A8278]">
                Adaptation Studio
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {memberName.trim() && (
              <div className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[#E5E0D8] bg-white px-3 py-1 text-xs font-medium text-[#57514A]">
                <User className="h-3 w-3 text-[#8A8278]" />
                {memberName}
              </div>
            )}
            <button
              onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center gap-2 rounded-full border border-[#E5E0D8] bg-white px-3 py-1.5 text-xs font-medium text-[#161412] transition hover:border-[#D4CDC2] hover:bg-[#FAF8F4]"
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  settings.hasApiKey ? "bg-[#245E45]" : "bg-[#C84B28]"
                }`}
              />
              <span>{settings.hasApiKey ? "OpenRouter" : "Add API Key"}</span>
              <Settings className="h-3.5 w-3.5 text-[#8A8278]" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-12 lg:py-16 space-y-20">
        {/* Editorial Hero + New Book Atelier Card */}
        <section className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-7 space-y-8 lg:pt-2">
            <div className="space-y-4">
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-[#C84B28]">
                Picture Books → Storyboards &amp; Prompts
              </p>
              <h1 className="font-serif text-[40px] sm:text-[52px] font-medium tracking-[-0.03em] text-[#161412] leading-[1.06]">
                Your book&apos;s art style,{" "}
                <span className="italic font-normal text-[#C84B28]">kept 1-to-1</span> in every
                frame prompt.
              </h1>
              <p className="max-w-lg text-[15px] leading-[1.65] text-[#57514A]">
                Upload illustrations and story pages, decode a reusable Art Style Bible, write the
                storyline by scenes and subscenes, and export copy-ready frame and image-to-video
                scene prompts.
              </p>
            </div>

            {/* Clean Typographic 3-Step Index */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 border-t border-[#E5E0D8] pt-7">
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
                  <div className="font-mono text-[11px] font-medium text-[#8A8278]">{step.num}</div>
                  <div className="text-sm font-semibold text-[#161412]">{step.title}</div>
                  <p className="text-xs leading-relaxed text-[#6E665D]">{step.desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Start a New Book Card */}
          <div className="lg:col-span-5">
            <form
              onSubmit={handleCreateBook}
              className="rounded-2xl border border-[#E5E0D8] bg-white p-6 sm:p-7 shadow-[0_1px_2px_rgba(22,20,18,0.04)] space-y-5"
            >
              <div className="space-y-1">
                <h2 className="font-serif text-xl font-medium tracking-tight text-[#161412]">
                  Start a book
                </h2>
                <p className="text-xs leading-relaxed text-[#6E665D]">
                  Your name tags uploads and team notes in the AI Director chat.
                </p>
              </div>

              <div className="space-y-3.5">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#57514A] mb-1.5">
                    Your Name
                  </label>
                  <input
                    type="text"
                    value={memberName}
                    onChange={(e) => updateMemberName(e.target.value)}
                    placeholder="e.g. Maya"
                    className="w-full rounded-lg border border-[#E5E0D8] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#161412] placeholder:text-[#A8A095] transition focus:border-[#161412] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#57514A] mb-1.5">
                    Book Title <span className="text-[#C84B28]">*</span>
                  </label>
                  <input
                    type="text"
                    value={bookTitle}
                    onChange={(e) => setBookTitle(e.target.value)}
                    placeholder="e.g. The Moonlit Fox"
                    className="w-full rounded-lg border border-[#E5E0D8] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#161412] placeholder:text-[#A8A095] transition focus:border-[#161412] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#57514A] mb-1.5">
                      Author
                    </label>
                    <input
                      type="text"
                      value={author}
                      onChange={(e) => setAuthor(e.target.value)}
                      placeholder="Optional"
                      className="w-full rounded-lg border border-[#E5E0D8] bg-[#FAF9F6] px-3 py-2 text-sm text-[#161412] placeholder:text-[#A8A095] transition focus:border-[#161412] focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#57514A] mb-1.5">
                      First Chapter
                    </label>
                    <input
                      type="text"
                      value={firstChapterTitle}
                      onChange={(e) => setFirstChapterTitle(e.target.value)}
                      placeholder="Chapter 1"
                      className="w-full rounded-lg border border-[#E5E0D8] bg-[#FAF9F6] px-3 py-2 text-sm text-[#161412] placeholder:text-[#A8A095] transition focus:border-[#161412] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50/80 px-3 py-2 text-xs text-red-700">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={creating}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#161412] px-4 py-2.5 text-sm font-medium text-[#F8F6F1] transition hover:bg-[#C84B28] disabled:opacity-55"
              >
                <Plus className="h-4 w-4" />
                {creating ? "Creating workspace..." : "Create Book Workspace"}
              </button>
            </form>
          </div>
        </section>

        {/* Shared Projects Library */}
        <section className="space-y-6 border-t border-[#E5E0D8] pt-12">
          <div className="flex items-end justify-between">
            <div>
              <h2 className="font-serif text-2xl font-medium tracking-tight text-[#161412]">
                Library
              </h2>
              <p className="mt-0.5 text-xs text-[#6E665D]">
                {projects.length === 0
                  ? "No books yet. Create your first workspace above."
                  : `${projects.length} shared book${projects.length === 1 ? "" : "s"}`}
              </p>
            </div>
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
                    className="group cursor-pointer rounded-xl border border-[#E5E0D8] bg-white p-4 transition hover:border-[#161412]/35 hover:shadow-[0_6px_20px_rgba(22,20,18,0.06)] flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3.5">
                      {/* Contact-sheet preview */}
                      <div className="grid h-28 grid-cols-3 gap-1.5 overflow-hidden rounded-lg bg-[#F2EFE9] p-1.5">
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
                          <div className="col-span-3 flex h-full items-center justify-center font-mono text-[11px] text-[#9A9186]">
                            No reference pages
                          </div>
                        )}
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-serif text-lg font-medium tracking-tight text-[#161412] line-clamp-1 group-hover:text-[#C84B28] transition-colors">
                            {project.title}
                          </h3>
                          <ArrowUpRight className="h-4 w-4 shrink-0 text-[#9A9186] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#161412]" />
                        </div>
                        <p className="text-xs text-[#6E665D]">
                          {project.author ? `${project.author} · ` : ""}
                          {project.createdBy}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-[#F0ECE4] pt-3">
                      <div className="flex items-center gap-3 font-mono text-[11px] text-[#6E665D] tabular-nums">
                        <span>{totalPages} pg</span>
                        <span>·</span>
                        <span>{totalScenes} sc</span>
                        <span>·</span>
                        <span>{totalFrames} fr</span>
                        {project.styleBible && (
                          <>
                            <span>·</span>
                            <span className="text-[#245E45] font-medium">Style</span>
                          </>
                        )}
                      </div>
                      <button
                        onClick={(e) => handleDeleteProject(e, project.id, project.title)}
                        className="rounded-md p-1 text-[#A8A095] opacity-0 group-hover:opacity-100 hover:bg-red-50 hover:text-red-600 transition"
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
