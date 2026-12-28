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
  ArrowRight,
  Code2,
  Eye,
} from "lucide-react";
import { ASPECT_RATIOS, BookProject, Chapter, FrameBeat } from "@/lib/types";
import { extractPlaceholderKeys, resolvePromptTemplate } from "@/lib/prompts";

interface PromptsTabProps {
  project: BookProject;
  chapter: Chapter;
  defaultAspectRatio: string;
  onProjectUpdated: (project: BookProject) => void;
  onGoToGenerateFrames: () => void;
  onOpenSettings: () => void;
}

export default function PromptsTab({
  project,
  chapter,
  defaultAspectRatio,
  onProjectUpdated,
  onGoToGenerateFrames,
  onOpenSettings,
}: PromptsTabProps) {
  const [framesDraft, setFramesDraft] = useState<FrameBeat[]>(chapter.frames);
  const [beatCount, setBeatCount] = useState<number>(0); // 0 = Auto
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
      title: `Beat ${idx}`,
      rhymeLine: "",
      durationSeconds: 5,
      aspectRatio,
      cameraMovement: "Slow gentle push-in",
      transitionType: "Soft watercolor dissolve",
      framePromptTemplate:
        "Picture-book illustration of {{subject_action}} in {{setting_detail}}, with {{lighting_mood}} lighting, matching the book's exact hand-illustrated art style.",
      scenePromptTemplate:
        "Gentle 2D illustrated animation: {{camera_move}} as {{subject_action}}, subtle atmospheric movement while keeping painterly brush strokes intact.",
      transitionPromptTemplate:
        "Soft painterly dissolve over 1.2s carrying warm paper grain and {{transition_bridge}} into the next frame.",
      placeholders: {
        subject_action: "the main character smiling warmly",
        setting_detail: "a sunlit meadow",
        lighting_mood: "golden afternoon glow",
        camera_move: "slow 3% push-in",
        transition_bridge: "drifting autumn leaves",
      },
      referencePageIds: chapter.referencePages.slice(0, 3).map((p) => p.id),
      generatedImages: [],
      activeImageId: null,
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
            <label className="font-semibold text-[#5D5247]">Beats:</label>
            <select
              value={beatCount}
              onChange={(e) => setBeatCount(Number(e.target.value))}
              className="rounded-lg border border-[#DDD2C2] bg-[#FAF7F2] px-2.5 py-1.5 text-xs font-medium text-[#1E1A16]"
            >
              <option value={0}>Auto (match rhymes)</option>
              <option value={4}>4 Beats</option>
              <option value={6}>6 Beats</option>
              <option value={8}>8 Beats</option>
              <option value={10}>10 Beats</option>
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
            Add Beat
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
              ? "Generating Chapter Prompts..."
              : framesDraft.length > 0
              ? "Regenerate All Prompts"
              : "Generate Chapter Prompts"}
          </button>
          {framesDraft.length > 0 && (
            <button
              onClick={async () => {
                await handleSaveFrames(framesDraft);
                onGoToGenerateFrames();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2B6E52] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#225841]"
            >
              Generate Frames (1-to-1)
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Beats List */}
      {framesDraft.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D8CCBA] bg-white/70 p-12 text-center space-y-2.5">
          <Film className="mx-auto h-8 w-8 text-[#B0A291]" />
          <h3 className="font-serif text-lg font-semibold text-[#1E1A16]">
            No frame beats generated for {chapter.title} yet
          </h3>
          <p className="mx-auto max-w-md text-xs text-[#6E6256]">
            Click <strong>Generate Chapter Prompts</strong> to create beat-by-beat Frame
            Generation Prompts, Scene/Video Prompts, and Transition Prompts with editable{" "}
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
                {/* Beat Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1EAE0] bg-[#FAF7F2]/80 px-5 py-3.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="rounded-lg bg-[#1E1A16] px-2.5 py-1 font-mono text-xs font-bold text-white">
                      #{String(frame.index).padStart(2, "0")}
                    </span>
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
                      title="Delete beat"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="p-5 space-y-4">
                  {/* Rhyme Line */}
                  <div className="rounded-xl border border-[#EFE7DB] bg-[#FAF7F2]/60 px-4 py-2.5">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-[#7D7063] block mb-1">
                      Rhyme / Story Beat
                    </label>
                    <input
                      type="text"
                      value={frame.rhymeLine}
                      onChange={(e) =>
                        updateFrame(frame.id, (f) => ({ ...f, rhymeLine: e.target.value }))
                      }
                      placeholder="Rhyme line or story narration for this frame..."
                      className="w-full bg-transparent font-serif text-sm italic text-[#1E1A16] focus:outline-none"
                    />
                  </div>

                  {/* Editable Placeholders Strip */}
                  {allKeys.length > 0 && (
                    <div className="rounded-xl border border-[#D45530]/20 bg-[#D45530]/4 p-3.5 space-y-2.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#B34020]">
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        Editable Placeholders (updates prompts live)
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

                  {/* 3 Prompt Cards: Frame, Scene, Transition */}
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                    {/* 1. Frame Generation Prompt */}
                    <div className="flex flex-col rounded-xl border border-[#E6DDD0] bg-[#FAF7F2]/50 p-3.5 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E1A16]">
                          <ImageIcon className="h-3.5 w-3.5 text-[#D45530]" />
                          Frame Generation Prompt
                        </span>
                        <button
                          onClick={() => copyText(`${frame.id}-frame`, resolvedFrame)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#DDD2C2] bg-white px-2 py-0.5 text-[10px] font-medium text-[#5D5247] hover:text-[#1E1A16]"
                        >
                          {copiedKey === `${frame.id}-frame` ? (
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

                    {/* 2. Scene Generation Prompt */}
                    <div className="flex flex-col rounded-xl border border-[#E6DDD0] bg-[#FAF7F2]/50 p-3.5 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E1A16]">
                          <Film className="h-3.5 w-3.5 text-[#2B6E52]" />
                          Scene Generation Prompt (Video)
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
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E1A16]">
                          <Shuffle className="h-3.5 w-3.5 text-[#C98A2E]" />
                          Transition Prompt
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
