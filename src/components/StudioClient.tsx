"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  Plus,
  Settings,
  Download,
  MessageSquare,
  Upload,
  Palette,
  Film,
  Image as ImageIcon,
  User,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { BookProject, PublicAppSettings } from "@/lib/types";
import SettingsModal from "./SettingsModal";
import UploadPagesTab from "./UploadPagesTab";
import StyleAndStoryTab from "./StyleAndStoryTab";
import PromptsTab from "./PromptsTab";
import FramesGeneratorTab from "./FramesGeneratorTab";
import DirectorChatPanel from "./DirectorChatPanel";

const MEMBER_STORAGE_KEY = "storyframe_member_name";

type StudioStep = "upload" | "decode" | "prompts" | "frames";

interface StudioClientProps {
  initialProject: BookProject;
  initialSettings: PublicAppSettings;
}

export default function StudioClient({
  initialProject,
  initialSettings,
}: StudioClientProps) {
  const [project, setProject] = useState<BookProject>(initialProject);
  const [settings, setSettings] = useState<PublicAppSettings>(initialSettings);
  const [activeChapterId, setActiveChapterId] = useState<string>(
    initialProject.chapters[0]?.id || ""
  );
  const [activeStep, setActiveStep] = useState<StudioStep>("upload");
  const [chatOpen, setChatOpen] = useState<boolean>(true);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [memberName, setMemberName] = useState<string>("Creative Director");
  const [addingChapter, setAddingChapter] = useState<boolean>(false);
  const [newChapterTitle, setNewChapterTitle] = useState<string>("");

  useEffect(() => {
    const saved = window.localStorage.getItem(MEMBER_STORAGE_KEY);
    if (saved && saved.trim()) setMemberName(saved);
  }, []);

  const activeChapter =
    project.chapters.find((c) => c.id === activeChapterId) || project.chapters[0];

  async function handleAddChapter(e: React.FormEvent) {
    e.preventDefault();
    const nextNum = project.chapters.length + 1;
    const title = newChapterTitle.trim() || `Chapter ${nextNum}`;
    const res = await fetch(`/api/projects/${project.id}/chapters`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, createdBy: memberName }),
    });
    const data = await res.json();
    if (res.ok && data.project && data.chapter) {
      setProject(data.project);
      setActiveChapterId(data.chapter.id);
      setActiveStep("upload");
      setNewChapterTitle("");
      setAddingChapter(false);
    }
  }

  function handleChangeMember() {
    const next = window.prompt("Enter your name (shown on uploads & team chat):", memberName);
    if (next && next.trim()) {
      setMemberName(next.trim());
      window.localStorage.setItem(MEMBER_STORAGE_KEY, next.trim());
    }
  }

  if (!activeChapter) {
    return (
      <div className="flex min-h-screen items-center justify-center p-8 text-sm text-[#6E6256]">
        No chapters found in this project.
      </div>
    );
  }

  const generatedFramesCount = activeChapter.frames.filter(
    (f) => f.generatedImages.length > 0
  ).length;

  const steps: Array<{
    id: StudioStep;
    num: string;
    label: string;
    badge: string;
    done: boolean;
    icon: typeof Upload;
  }> = [
    {
      id: "upload",
      num: "01",
      label: "Upload Pages",
      badge: `${activeChapter.referencePages.length} pages`,
      done: activeChapter.referencePages.length > 0,
      icon: Upload,
    },
    {
      id: "decode",
      num: "02",
      label: "Style Bible & Rhymes",
      badge:
        project.styleBible && activeChapter.digitizedContent
          ? "Ready"
          : project.styleBible
          ? "Style OK"
          : activeChapter.digitizedContent
          ? "Rhymes OK"
          : "Pending",
      done: Boolean(project.styleBible && activeChapter.digitizedContent),
      icon: Palette,
    },
    {
      id: "prompts",
      num: "03",
      label: "Frame, Scene & Transition Prompts",
      badge: `${activeChapter.frames.length} beats`,
      done: activeChapter.frames.length > 0,
      icon: Film,
    },
    {
      id: "frames",
      num: "04",
      label: "Generate Frames (1-to-1)",
      badge: `${generatedFramesCount}/${activeChapter.frames.length}`,
      done: activeChapter.frames.length > 0 && generatedFramesCount === activeChapter.frames.length,
      icon: ImageIcon,
    },
  ];

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#FAF7F2]">
      {/* Top Bar */}
      <header className="z-20 flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#E6DDD0] bg-white px-5 py-3">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-2.5 py-1.5 text-xs font-medium text-[#5D5247] hover:bg-[#EFE8DC] hover:text-[#1E1A16]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Library
          </Link>

          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1E1A16] text-white">
              <BookOpen className="h-4 w-4" />
            </div>
            <div>
              <h1 className="font-serif text-base font-semibold leading-tight text-[#1E1A16]">
                {project.title}
              </h1>
              <div className="text-[11px] text-[#7D7063]">
                {project.styleBible ? "1-to-1 Style Locked" : "Style Bible pending"}
              </div>
            </div>
          </div>

          {/* Chapter Switcher */}
          <div className="ml-2 flex items-center gap-1.5 border-l border-[#E6DDD0] pl-3">
            <select
              value={activeChapter.id}
              onChange={(e) => setActiveChapterId(e.target.value)}
              className="rounded-xl border border-[#DDD2C2] bg-[#FAF7F2] px-3 py-1.5 text-xs font-semibold text-[#1E1A16] focus:border-[#D45530] focus:outline-none"
            >
              {project.chapters.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  Ch. {ch.number}: {ch.title}
                </option>
              ))}
            </select>

            {addingChapter ? (
              <form onSubmit={handleAddChapter} className="flex items-center gap-1">
                <input
                  type="text"
                  autoFocus
                  value={newChapterTitle}
                  onChange={(e) => setNewChapterTitle(e.target.value)}
                  placeholder={`Chapter ${project.chapters.length + 1}`}
                  className="w-36 rounded-lg border border-[#D45530] bg-white px-2.5 py-1 text-xs focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-[#D45530] px-2.5 py-1 text-xs font-semibold text-white"
                >
                  Add
                </button>
                <button
                  type="button"
                  onClick={() => setAddingChapter(false)}
                  className="rounded-lg px-2 py-1 text-xs text-[#7D7063] hover:text-[#1E1A16]"
                >
                  Cancel
                </button>
              </form>
            ) : (
              <button
                onClick={() => setAddingChapter(true)}
                className="inline-flex items-center gap-1 rounded-xl border border-[#DDD2C2] bg-white px-2.5 py-1.5 text-xs font-medium text-[#5D5247] hover:bg-[#FAF7F2]"
              >
                <Plus className="h-3.5 w-3.5" />
                Chapter
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleChangeMember}
            className="hidden md:inline-flex items-center gap-1.5 rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] px-3 py-1.5 text-xs font-medium text-[#4A4036] hover:bg-[#EFE8DC]"
            title="Click to change your team name"
          >
            <User className="h-3.5 w-3.5 text-[#D45530]" />
            {memberName}
          </button>

          <a
            href={`/api/projects/${project.id}/chapters/${activeChapter.id}/export?format=md`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DDD0] bg-white px-3 py-1.5 text-xs font-semibold text-[#1E1A16] hover:bg-[#FAF7F2]"
            title="Download full chapter production script (.md)"
          >
            <Download className="h-3.5 w-3.5 text-[#2B6E52]" />
            Export Script
          </a>

          <button
            onClick={() => setSettingsOpen(true)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
              settings.hasApiKey
                ? "border-[#E6DDD0] bg-white text-[#1E1A16] hover:bg-[#FAF7F2]"
                : "border-[#D45530] bg-[#D45530]/10 text-[#B34020]"
            }`}
          >
            {settings.hasApiKey ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-[#2B6E52]" />
            ) : (
              <AlertCircle className="h-3.5 w-3.5 text-[#D45530]" />
            )}
            <Settings className="h-3.5 w-3.5" />
          </button>

          <button
            onClick={() => setChatOpen((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              chatOpen
                ? "bg-[#1E1A16] text-white"
                : "border border-[#E6DDD0] bg-white text-[#1E1A16] hover:bg-[#FAF7F2]"
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            AI Director
          </button>
        </div>
      </header>

      {/* Main Split Body */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left: Pipeline Steps + Content */}
        <div className="flex flex-1 flex-col overflow-hidden">
          {/* 4-Step Pipeline Tab Bar */}
          <nav className="flex shrink-0 items-center gap-2 overflow-x-auto border-b border-[#E6DDD0] bg-[#FAF7F2] px-5 py-2.5">
            {steps.map((step) => {
              const Icon = step.icon;
              const isActive = activeStep === step.id;
              return (
                <button
                  key={step.id}
                  onClick={() => setActiveStep(step.id)}
                  className={`flex shrink-0 items-center gap-2.5 rounded-xl border px-3.5 py-2 text-left transition ${
                    isActive
                      ? "border-[#1E1A16] bg-[#1E1A16] text-white shadow-xs"
                      : "border-[#E6DDD0] bg-white text-[#4A4036] hover:border-[#C9BCAA]"
                  }`}
                >
                  <span
                    className={`font-mono text-[11px] font-bold ${
                      isActive ? "text-[#F09A7E]" : "text-[#D45530]"
                    }`}
                  >
                    {step.num}
                  </span>
                  <Icon className="h-3.5 w-3.5 opacity-80" />
                  <span className="text-xs font-semibold">{step.label}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                      isActive
                        ? "bg-white/15 text-white"
                        : step.done
                        ? "bg-[#2B6E52]/12 text-[#2B6E52]"
                        : "bg-[#FAF7F2] text-[#7D7063]"
                    }`}
                  >
                    {step.badge}
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Active Step Canvas */}
          <main className="flex-1 overflow-y-auto p-6">
            <div className="mx-auto max-w-6xl">
              {activeStep === "upload" && (
                <UploadPagesTab
                  project={project}
                  chapter={activeChapter}
                  memberName={memberName}
                  onProjectUpdated={setProject}
                  onNextStep={() => setActiveStep("decode")}
                />
              )}
              {activeStep === "decode" && (
                <StyleAndStoryTab
                  project={project}
                  chapter={activeChapter}
                  memberName={memberName}
                  onProjectUpdated={setProject}
                  onNextStep={() => setActiveStep("prompts")}
                  onOpenSettings={() => setSettingsOpen(true)}
                />
              )}
              {activeStep === "prompts" && (
                <PromptsTab
                  project={project}
                  chapter={activeChapter}
                  defaultAspectRatio={settings.defaultAspectRatio}
                  onProjectUpdated={setProject}
                  onGoToGenerateFrames={() => setActiveStep("frames")}
                  onOpenSettings={() => setSettingsOpen(true)}
                />
              )}
              {activeStep === "frames" && (
                <FramesGeneratorTab
                  project={project}
                  chapter={activeChapter}
                  memberName={memberName}
                  imageModel={
                    settings.imageProvider === "pollinations"
                      ? `Free FLUX (No Card) · ${settings.pollinationsModel}`
                      : settings.imageProvider === "aihorde"
                      ? `AI Horde (Open-Source) · ${settings.aiHordeModel}`
                      : settings.imageProvider === "gemini"
                      ? `Google AI Studio · ${settings.geminiImageModel}`
                      : settings.imageProvider === "huggingface"
                      ? `Hugging Face · ${settings.hfImageModel}`
                      : `OpenRouter · ${settings.imageModel}`
                  }
                  onProjectUpdated={setProject}
                  onOpenSettings={() => setSettingsOpen(true)}
                />
              )}
            </div>
          </main>
        </div>

        {/* Right: AI Director Chat Drawer */}
        {chatOpen && (
          <div className="w-80 xl:w-96 shrink-0 h-full hidden lg:block">
            <DirectorChatPanel
              project={project}
              chapter={activeChapter}
              memberName={memberName}
              onProjectUpdated={setProject}
              onClose={() => setChatOpen(false)}
            />
          </div>
        )}
      </div>

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onSaved={setSettings}
      />
    </div>
  );
}
