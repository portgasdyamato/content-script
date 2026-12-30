"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  Plus,
  Settings,
  Download,
  PanelRight,
  User,
  Check,
} from "lucide-react";
import { BookProject, PublicAppSettings } from "@/lib/types";
import SettingsModal, { SettingsTab } from "./SettingsModal";
import UploadPagesTab from "./UploadPagesTab";
import StyleAndStoryTab from "./StyleAndStoryTab";
import PromptsTab from "./PromptsTab";
import DirectorChatPanel from "./DirectorChatPanel";

const MEMBER_STORAGE_KEY = "storyframe_member_name";

type StudioStep = "upload" | "decode" | "prompts";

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
  const [settingsTab, setSettingsTab] = useState<SettingsTab>("api");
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
    const next = window.prompt("Your name (appears on uploads & chat):", memberName);
    if (next && next.trim()) {
      setMemberName(next.trim());
      window.localStorage.setItem(MEMBER_STORAGE_KEY, next.trim());
    }
  }

  if (!activeChapter) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#09090B] p-8 text-sm text-[#A1A1AA]">
        No chapters found in this project.
      </div>
    );
  }

  const sceneCount = activeChapter.digitizedContent?.scenes?.length || 0;
  const subsceneCount = (activeChapter.digitizedContent?.scenes || []).reduce(
    (sum, s) => sum + (s.subscenes?.length || 0),
    0
  );

  const steps: Array<{
    id: StudioStep;
    num: string;
    label: string;
    meta: string;
    done: boolean;
  }> = [
    {
      id: "upload",
      num: "01",
      label: "Reference Pages",
      meta: `${activeChapter.referencePages.length}`,
      done: activeChapter.referencePages.length > 0,
    },
    {
      id: "decode",
      num: "02",
      label: "Style Bible & Storyline",
      meta:
        sceneCount > 0
          ? `${sceneCount}sc · ${subsceneCount}sub`
          : project.styleBible
          ? "Style"
          : "—",
      done: Boolean(project.styleBible && sceneCount > 0),
    },
    {
      id: "prompts",
      num: "03",
      label: "Frame & Scene Prompts",
      meta: `${activeChapter.frames.length}`,
      done: activeChapter.frames.length > 0,
    },
  ];

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#09090B] text-[#F4F4F5]">
      {/* Slim Dark Topbar */}
      <header className="z-20 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-white/[0.06] bg-[#121215] px-4 sm:px-5">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href="/"
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#A1A1AA] transition hover:bg-white/[0.06] hover:text-[#FAFAFA]"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Library</span>
          </Link>

          <span className="text-[#3A3A44]">/</span>

          <h1 className="truncate font-serif text-[16px] font-medium tracking-tight text-[#FAFAFA]">
            {project.title}
          </h1>

          {/* Chapter Switcher */}
          <div className="ml-1 flex items-center gap-1.5 border-l border-white/[0.06] pl-3">
            <select
              value={activeChapter.id}
              onChange={(e) => setActiveChapterId(e.target.value)}
              className="rounded-md border border-white/[0.06] bg-white/[0.035] px-2.5 py-1 text-xs font-medium text-[#F4F4F5] transition hover:border-white/[0.14] focus:border-sky-400/40 focus:outline-none"
            >
              {project.chapters.map((ch) => (
                <option key={ch.id} value={ch.id} className="bg-white/[0.035] text-[#F4F4F5]">
                  Ch. {ch.number} — {ch.title}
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
                  className="w-32 rounded-md border border-sky-400/70 bg-white/[0.035] px-2 py-1 text-xs text-[#F4F4F5] focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-md bg-[#FAFAFA] px-2.5 py-1 text-xs font-semibold text-[#09090B] hover:bg-[#E4E4E7]"
                >
                  Add
                </button>
                <button
                  type="button"
                  onClick={() => setAddingChapter(false)}
                  className="rounded-md px-1.5 py-1 text-xs text-[#71717A] hover:text-[#F4F4F5]"
                >
                  Cancel
                </button>
              </form>
            ) : (
              <button
                onClick={() => setAddingChapter(true)}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#A1A1AA] transition hover:bg-white/[0.06] hover:text-[#FAFAFA]"
                title="Add new chapter"
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Chapter</span>
              </button>
            )}
          </div>
        </div>

        {/* Utilities */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={handleChangeMember}
            className="hidden lg:inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-[#A1A1AA] transition hover:bg-white/[0.06] hover:text-[#FAFAFA]"
            title="Change your team name"
          >
            <User className="h-3.5 w-3.5 text-[#71717A]" />
            {memberName}
          </button>

          <a
            href={`/api/projects/${project.id}/chapters/${activeChapter.id}/export?format=md`}
            className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.06] bg-white/[0.035] px-2.5 py-1.5 text-xs font-medium text-[#E4E4E7] transition hover:border-white/[0.14] hover:bg-white/[0.06]"
            title="Export chapter production script (.md)"
          >
            <Download className="h-3.5 w-3.5 text-[#A1A1AA]" />
            <span className="hidden sm:inline">Export</span>
          </a>

          <button
            onClick={() => {
              setSettingsTab("api");
              setSettingsOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.06] bg-white/[0.035] px-2.5 py-1.5 text-xs font-medium text-[#E4E4E7] transition hover:border-white/[0.14] hover:bg-white/[0.06]"
            title="Studio Settings"
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                settings.hasApiKey ? "bg-emerald-400" : "bg-sky-400"
              }`}
            />
            <Settings className="h-3.5 w-3.5 text-[#A1A1AA]" />
          </button>

          <button
            onClick={() => setChatOpen((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition ${
              chatOpen
                ? "border-[#FAFAFA] bg-[#FAFAFA] text-[#09090B] font-semibold"
                : "border-white/[0.06] bg-white/[0.035] text-[#E4E4E7] hover:border-white/[0.14] hover:bg-white/[0.06]"
            }`}
            title="Toggle AI Director"
          >
            <PanelRight className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Director</span>
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex flex-1 overflow-hidden">
        <div className="flex flex-1 flex-col overflow-hidden">
          {/* Connected Workflow Rail */}
          <nav className="flex shrink-0 items-center gap-6 overflow-x-auto border-b border-white/[0.06] bg-[#0D0D10] px-6">
            {steps.map((step) => {
              const isActive = activeStep === step.id;
              return (
                <button
                  key={step.id}
                  onClick={() => setActiveStep(step.id)}
                  className={`relative flex shrink-0 items-center gap-2.5 py-3 text-xs transition ${
                    isActive
                      ? "font-semibold text-[#FAFAFA]"
                      : "font-medium text-[#71717A] hover:text-[#D4D4D8]"
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full font-mono text-[10px] transition ${
                      step.done
                        ? "bg-emerald-400/15 text-emerald-400"
                        : isActive
                        ? "bg-[#FAFAFA] text-[#09090B]"
                        : "bg-white/[0.035] text-[#71717A]"
                    }`}
                  >
                    {step.done ? <Check className="h-3 w-3" /> : step.num}
                  </span>
                  <span>{step.label}</span>
                  <span className="font-mono text-[10px] text-[#52525B] tabular-nums">
                    {step.meta}
                  </span>
                  {isActive && (
                    <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#FAFAFA]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Active Step Canvas */}
          <main className="flex-1 overflow-y-auto px-5 py-7 sm:px-8">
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
                  onOpenSettings={() => {
                    setSettingsTab("api");
                    setSettingsOpen(true);
                  }}
                  onOpenTuning={() => {
                    setSettingsTab("tuning");
                    setSettingsOpen(true);
                  }}
                />
              )}
            </div>
          </main>
        </div>

        {/* Docked AI Director Panel */}
        {chatOpen && (
          <div className="w-80 xl:w-[360px] shrink-0 h-full hidden lg:block">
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
        initialTab={settingsTab}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onSaved={setSettings}
      />
    </div>
  );
}
