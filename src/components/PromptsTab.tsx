"use client";

import { useEffect, useState } from "react";
import {
  Sparkles,
  Loader2,
  Copy,
  Check,
  Save,
  Plus,
  Trash2,
  Film,
  Image as ImageIcon,
  Shuffle,
  SlidersHorizontal,
  Code2,
  Eye,
  Lock,
  Download,
} from "lucide-react";
import { ASPECT_RATIOS, BookProject, Chapter, FrameBeat } from "@/lib/types";
import {
  buildFullStyleLockedFramePrompt,
  extractPlaceholderKeys,
  resolvePromptTemplate,
} from "@/lib/prompts";

interface PromptsTabProps {
  project: BookProject;
  chapter: Chapter;
  defaultAspectRatio: string;
  onProjectUpdated: (project: BookProject) => void;
  onOpenSettings: () => void;
}

export default function PromptsTab({
  project,
  chapter,
  defaultAspectRatio,
  onProjectUpdated,
  onOpenSettings,
}: PromptsTabProps) {
  const [framesDraft, setFramesDraft] = useState<FrameBeat[]>(chapter.frames);
  const [beatCount, setBeatCount] = useState<number>(0); // 0 = Match Subscenes
  const [aspectRatio, setAspectRatio] = useState<string>(defaultAspectRatio || "16:9");
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [editModeFrames, setEditModeFrames] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setFramesDraft(chapter.frames);
  }, [chapter.id, chapter.frames]);

  async function handleGeneratePrompts() {
    setGenerating(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/projects/${project.id}/chapters/${chapter.id}/generate-prompts`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            beatCount: beatCount > 0 ? beatCount : undefined,
            aspectRatio,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate prompts");
      onProjectUpdated(data.project);
    } catch (err: any) {
      setError(err?.message || "Failed to generate prompts");
    } finally {
      setGenerating(false);
    }
  }

  async function handleSaveFrames(nextFrames = framesDraft) {
    setSaving(true);
    try {
      const res = await fetch(`/api/projects/${project.id}/chapters/${chapter.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ frames: nextFrames }),
      });
      const data = await res.json();
      if (res.ok && data.project) {
        onProjectUpdated(data.project);
        setSavedToast(true);
        setTimeout(() => setSavedToast(false), 1400);
      }
    } finally {
      setSaving(false);
    }
  }

  function updateFrame(frameId: string, updater: (f: FrameBeat) => FrameBeat) {
    setFramesDraft((prev) => prev.map((f) => (f.id === frameId ? updater(f) : f)));
  }

  function addManualBeat() {
    const idx = framesDraft.length + 1;
    const newBeat: FrameBeat = {
      id: crypto.randomUUID(),
      index: idx,
      sceneNumber: 1,
      sceneTitle: "Scene 1",
      subsceneCode: `1${String.fromCharCode(64 + ((idx - 1) % 26) + 1)}`,
      title: `Frame ${idx}`,
      storylineBeat: "",
      rhymeLine: "",
      durationSeconds: 5,
      aspectRatio,
      cameraMovement: "Slow gentle push-in",
      transitionType: "Soft watercolor dissolve",
      framePromptTemplate:
        "2D children's picture-book illustration of {{subject_action}} in {{setting_detail}}, with {{lighting_mood}} lighting, preserving the book's exact hand-illustrated art style.",
      scenePromptTemplate:
        "Starting from this generated frame, animate gently in 2D picture-book style: {{camera_move}} as {{subject_action}}, with subtle ambient environmental motion while keeping every brushstroke and character design locked to the frame.",
      transitionPromptTemplate:
        "Soft painterly dissolve over 1.2s carrying warm paper grain and {{transition_bridge}} into the next subscene's frame.",
      placeholders: {
        subject_action: "the main character smiling warmly",
        setting_detail: "a sunlit clearing",
        lighting_mood: "golden afternoon glow",
        camera_move: "slow 3% push-in",
        transition_bridge: "drifting leaves",
      },
    };
    const next = [...framesDraft, newBeat];
    setFramesDraft(next);
    setEditModeFrames((prev) => ({ ...prev, [newBeat.id]: true }));
  }

  function removeBeat(frameId: string) {
    const next = framesDraft
      .filter((f) => f.id !== frameId)
      .map((f, i) => ({ ...f, index: i + 1 }));
    setFramesDraft(next);
    handleSaveFrames(next);
  }

  async function copyText(key: string, text: string) {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1300);
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          <span>{error}</span>
          {error.toLowerCase().includes("api key") && (
            <button
              onClick={onOpenSettings}
              className="rounded-lg bg-red-600 px-3 py-1 font-semibold text-white hover:bg-red-700"
            >
              Open Settings
            </button>
          )}
        </div>
      )}

      {/* Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6DDD0] bg-white p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-xs">
            <label className="font-semibold text-[#5D5247]">Frames:</label>
            <select
              value={beatCount}
              onChange={(e) => setBeatCount(Number(e.target.value))}
              className="rounded-lg border border-[#DDD2C2] bg-[#FAF7F2] px-2.5 py-1.5 text-xs font-medium text-[#1E1A16]"
            >
              <option value={0}>Auto (match Scenes &amp; Subscenes)</option>
              <option value={4}>4 Frames</option>
              <option value={6}>6 Frames</option>
              <option value={8}>8 Frames</option>
              <option value={10}>10 Frames</option>
            </select>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <label className="font-semibold text-[#5D5247]">Aspect:</label>
            <select
              value={aspectRatio}
              onChange={(e) => setAspectRatio(e.target.value)}
              className="rounded-lg border border-[#DDD2C2] bg-[#FAF7F2] px-2.5 py-1.5 font-mono text-xs text-[#1E1A16]"
            >
              {ASPECT_RATIOS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={addManualBeat}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD2C2] bg-white px-3 py-2 text-xs font-semibold text-[#4A4036] hover:bg-[#FAF7F2]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Frame
          </button>
          {framesDraft.length > 0 && (
            <button
              onClick={() => handleSaveFrames(framesDraft)}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD2C2] bg-[#FAF7F2] px-3.5 py-2 text-xs font-semibold text-[#1E1A16] hover:bg-[#EFE8DC]"
            >
              {savedToast ? (
                <Check className="h-3.5 w-3.5 text-[#2B6E52]" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              {savedToast ? "Saved" : "Save All Changes"}
            </button>
          )}
          <button
            onClick={handleGeneratePrompts}
            disabled={generating}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#D45530] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#BA4624] disabled:opacity-50"
          >
            {generating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            {generating
              ? "Generating Frame & Scene Prompts..."
              : framesDraft.length > 0
              ? "Regenerate All Prompts"
              : "Generate Frame & Scene Prompts"}
          </button>
          {framesDraft.length > 0 && (
            <a
              href={`/api/projects/${project.id}/chapters/${chapter.id}/export?format=md`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2B6E52] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#225841]"
            >
              <Download className="h-3.5 w-3.5" />
              Export Full Script
            </a>
          )}
        </div>
      </div>

      {/* Frames List */}
      {framesDraft.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D8CCBA] bg-white/70 p-12 text-center space-y-2.5">
          <Film className="mx-auto h-8 w-8 text-[#B0A291]" />
          <h3 className="font-serif text-lg font-semibold text-[#1E1A16]">
            No frame or scene prompts generated for {chapter.title} yet
          </h3>
          <p className="mx-auto max-w-lg text-xs text-[#6E6256]">
            Click <strong>Generate Frame &amp; Scene Prompts</strong> to generate per-subscene{" "}
            <strong>Frame Generation Prompts</strong> (still image with 1-to-1 art style lock),{" "}
            <strong>Scene Generation Prompts from that Frame</strong> (image-to-video), and{" "}
            <strong>Transition Prompts</strong> with live-editable{" "}
            <code className="font-mono">{"{{placeholders}}"}</code>.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {framesDraft.map((frame) => {
            const isEditingTemplate = Boolean(editModeFrames[frame.id]);
            const placeholderKeys = extractPlaceholderKeys(
              frame.framePromptTemplate,
              frame.scenePromptTemplate,
              frame.transitionPromptTemplate
            );
            const allKeys = Array.from(
              new Set([...placeholderKeys, ...Object.keys(frame.placeholders || {})])
            );

            const resolvedFrame = resolvePromptTemplate(
              frame.framePromptTemplate,
              frame.placeholders
            );
            const fullStyleLockedFrame = buildFullStyleLockedFramePrompt(frame, project.styleBible);
            const resolvedScene = resolvePromptTemplate(
              frame.scenePromptTemplate,
              frame.placeholders
            );
            const resolvedTransition = resolvePromptTemplate(
              frame.transitionPromptTemplate,
              frame.placeholders
            );

            return (
              <div
                key={frame.id}
                className="rounded-2xl border border-[#E6DDD0] bg-white shadow-2xs overflow-hidden"
              >
                {/* Frame Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1EAE0] bg-[#FAF7F2]/80 px-5 py-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-[#1E1A16] px-2.5 py-1 font-mono text-xs font-bold text-white">
                      Frame #{String(frame.index).padStart(2, "0")}
                    </span>
                    {frame.subsceneCode && (
                      <span className="rounded-lg bg-[#D45530]/12 px-2.5 py-1 font-mono text-[11px] font-bold text-[#B34020]">
                        Scene {frame.sceneNumber || 1} · Subscene {frame.subsceneCode}
                      </span>
                    )}
                    <input
                      type="text"
                      value={frame.title}
                      onChange={(e) =>
                        updateFrame(frame.id, (f) => ({ ...f, title: e.target.value }))
                      }
                      className="bg-transparent font-serif text-base font-semibold text-[#1E1A16] focus:bg-white focus:px-2 focus:rounded-md focus:outline-none"
                    />
                    <span className="rounded-full border border-[#E6DDD0] bg-white px-2.5 py-0.5 font-mono text-[11px] text-[#5D5247]">
                      {frame.durationSeconds}s
                    </span>
                    <span className="rounded-full border border-[#E6DDD0] bg-white px-2.5 py-0.5 text-[11px] text-[#5D5247]">
                      {frame.cameraMovement}
                    </span>
                    <span className="rounded-full border border-[#C98A2E]/30 bg-[#C98A2E]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#8C5B12]">
                      → {frame.transitionType}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() =>
                        setEditModeFrames((prev) => ({
                          ...prev,
                          [frame.id]: !prev[frame.id],
                        }))
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-[#DDD2C2] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#4A4036] hover:bg-[#F3EDE3]"
                    >
                      {isEditingTemplate ? (
                        <>
                          <Eye className="h-3.5 w-3.5 text-[#2B6E52]" />
                          Resolved View
                        </>
                      ) : (
                        <>
                          <Code2 className="h-3.5 w-3.5 text-[#D45530]" />
                          Edit Templates
                        </>
                      )}
                    </button>
                    <button
                      onClick={() => removeBeat(frame.id)}
                      className="rounded-lg p-1.5 text-[#9C8E7E] hover:bg-red-50 hover:text-red-600"
                      title="Delete frame"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="p-5 space-y-4">
                  {/* Storyline & Rhyme Row */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="rounded-xl border border-[#EFE7DB] bg-[#FAF7F2]/60 px-4 py-2.5">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-[#7D7063] block mb-1">
                        Subscene Storyline Beat
                      </label>
                      <input
                        type="text"
                        value={frame.storylineBeat || ""}
                        onChange={(e) =>
                          updateFrame(frame.id, (f) => ({ ...f, storylineBeat: e.target.value }))
                        }
                        placeholder="What happens in this subscene..."
                        className="w-full bg-transparent text-xs text-[#1E1A16] focus:outline-none"
                      />
                    </div>
                    <div className="rounded-xl border border-[#EFE7DB] bg-[#FAF7F2]/60 px-4 py-2.5">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-[#7D7063] block mb-1">
                        Rhyme / Narration Line
                      </label>
                      <input
                        type="text"
                        value={frame.rhymeLine}
                        onChange={(e) =>
                          updateFrame(frame.id, (f) => ({ ...f, rhymeLine: e.target.value }))
                        }
                        placeholder="Rhyme line or narration for this frame..."
                        className="w-full bg-transparent font-serif text-sm italic text-[#1E1A16] focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Editable Placeholders Strip */}
                  {allKeys.length > 0 && (
                    <div className="rounded-xl border border-[#D45530]/20 bg-[#D45530]/4 p-3.5 space-y-2.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#B34020]">
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        Editable Placeholders (updates all prompts live)
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {allKeys.map((key) => (
                          <div
                            key={key}
                            className="flex flex-col rounded-lg border border-[#E6DDD0] bg-white px-2.5 py-1.5"
                          >
                            <span className="font-mono text-[10px] font-semibold text-[#D45530]">
                              {`{{${key}}}`}
                            </span>
                            <input
                              type="text"
                              value={frame.placeholders?.[key] || ""}
                              onChange={(e) =>
                                updateFrame(frame.id, (f) => ({
                                  ...f,
                                  placeholders: {
                                    ...(f.placeholders || {}),
                                    [key]: e.target.value,
                                  },
                                }))
                              }
                              className="mt-0.5 text-xs text-[#1E1A16] focus:outline-none"
                              placeholder={`Set ${key}...`}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 3 Prompt Cards: Frame Generation, Scene-from-Frame Generation, Transition */}
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                    {/* 1. Frame Generation Prompt (Image) */}
                    <div className="flex flex-col rounded-xl border border-[#E6DDD0] bg-[#FAF7F2]/50 p-3.5 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E1A16]">
                          <ImageIcon className="h-3.5 w-3.5 text-[#D45530]" />
                          1. Frame Generation Prompt
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => copyText(`${frame.id}-frame`, resolvedFrame)}
                            className="inline-flex items-center gap-1 rounded-md border border-[#DDD2C2] bg-white px-2 py-0.5 text-[10px] font-medium text-[#5D5247] hover:text-[#1E1A16]"
                            title="Copy frame prompt"
                          >
                            {copiedKey === `${frame.id}-frame` ? (
                              <Check className="h-3 w-3 text-[#2B6E52]" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            Copy
                          </button>
                          {project.styleBible && (
                            <button
                              onClick={() => copyText(`${frame.id}-locked`, fullStyleLockedFrame)}
                              className="inline-flex items-center gap-1 rounded-md border border-[#2B6E52]/30 bg-[#2B6E52]/10 px-2 py-0.5 text-[10px] font-semibold text-[#1F543D] hover:bg-[#2B6E52]/15"
                              title="Copy frame prompt + full 1-to-1 Art Style Bible & Characters"
                            >
                              {copiedKey === `${frame.id}-locked` ? (
                                <Check className="h-3 w-3 text-[#2B6E52]" />
                              ) : (
                                <Lock className="h-3 w-3" />
                              )}
                              + Style Lock
                            </button>
                          )}
                        </div>
                      </div>
                      {isEditingTemplate ? (
                        <textarea
                          rows={6}
                          value={frame.framePromptTemplate}
                          onChange={(e) =>
                            updateFrame(frame.id, (f) => ({
                              ...f,
                              framePromptTemplate: e.target.value,
                            }))
                          }
                          className="w-full flex-1 rounded-lg border border-[#DDD2C2] bg-white p-2.5 font-mono text-[11px] leading-relaxed text-[#1E1A16] focus:border-[#D45530] focus:outline-none"
                        />
                      ) : (
                        <p className="flex-1 text-xs leading-relaxed text-[#3E362E] whitespace-pre-wrap">
                          {resolvedFrame}
                        </p>
                      )}
                    </div>

                    {/* 2. Scene Generation Prompt (Image-to-Video FROM this Frame) */}
                    <div className="flex flex-col rounded-xl border border-[#E6DDD0] bg-[#FAF7F2]/50 p-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E1A16]">
                          <Film className="h-3.5 w-3.5 text-[#2B6E52]" />
                          2. Scene Prompt (From This Frame)
                        </span>
                        <button
                          onClick={() => copyText(`${frame.id}-scene`, resolvedScene)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#DDD2C2] bg-white px-2 py-0.5 text-[10px] font-medium text-[#5D5247] hover:text-[#1E1A16]"
                        >
                          {copiedKey === `${frame.id}-scene` ? (
                            <Check className="h-3 w-3 text-[#2B6E52]" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          Copy
                        </button>
                      </div>
                      {isEditingTemplate ? (
                        <textarea
                          rows={6}
                          value={frame.scenePromptTemplate}
                          onChange={(e) =>
                            updateFrame(frame.id, (f) => ({
                              ...f,
                              scenePromptTemplate: e.target.value,
                            }))
                          }
                          className="w-full flex-1 rounded-lg border border-[#DDD2C2] bg-white p-2.5 font-mono text-[11px] leading-relaxed text-[#1E1A16] focus:border-[#D45530] focus:outline-none"
                        />
                      ) : (
                        <p className="flex-1 text-xs leading-relaxed text-[#3E362E] whitespace-pre-wrap">
                          {resolvedScene}
                        </p>
                      )}
                    </div>

                    {/* 3. Transition Prompt */}
                    <div className="flex flex-col rounded-xl border border-[#E6DDD0] bg-[#FAF7F2]/50 p-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E1A16]">
                          <Shuffle className="h-3.5 w-3.5 text-[#C98A2E]" />
                          3. Transition Prompt
                        </span>
                        <button
                          onClick={() => copyText(`${frame.id}-trans`, resolvedTransition)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#DDD2C2] bg-white px-2 py-0.5 text-[10px] font-medium text-[#5D5247] hover:text-[#1E1A16]"
                        >
                          {copiedKey === `${frame.id}-trans` ? (
                            <Check className="h-3 w-3 text-[#2B6E52]" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          Copy
                        </button>
                      </div>
                      {isEditingTemplate ? (
                        <textarea
                          rows={6}
                          value={frame.transitionPromptTemplate}
                          onChange={(e) =>
                            updateFrame(frame.id, (f) => ({
                              ...f,
                              transitionPromptTemplate: e.target.value,
                            }))
                          }
                          className="w-full flex-1 rounded-lg border border-[#DDD2C2] bg-white p-2.5 font-mono text-[11px] leading-relaxed text-[#1E1A16] focus:border-[#D45530] focus:outline-none"
                        />
                      ) : (
                        <p className="flex-1 text-xs leading-relaxed text-[#3E362E] whitespace-pre-wrap">
                          {resolvedTransition}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
