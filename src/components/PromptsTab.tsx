"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Loader2,
  Copy,
  Check,
  Save,
  Plus,
  Trash2,
  Code2,
  Eye,
  Lock,
  Download,
  RefreshCw,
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
  const [beatCount, setBeatCount] = useState<number>(0);
  const [aspectRatio, setAspectRatio] = useState<string>(defaultAspectRatio || "16:9");
  const [sceneFilter, setSceneFilter] = useState<number | "all">("all");
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [editModeFrames, setEditModeFrames] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setFramesDraft(chapter.frames);
    setSceneFilter("all");
  }, [chapter.id, chapter.frames]);

  const availableScenes = useMemo(() => {
    const set = new Set<number>();
    for (const f of framesDraft) {
      if (f.sceneNumber) set.add(f.sceneNumber);
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [framesDraft]);

  const visibleFrames = useMemo(() => {
    if (sceneFilter === "all") return framesDraft;
    return framesDraft.filter((f) => (f.sceneNumber || 1) === sceneFilter);
  }, [framesDraft, sceneFilter]);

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
      sceneNumber: sceneFilter === "all" ? 1 : sceneFilter,
      sceneTitle: `Scene ${sceneFilter === "all" ? 1 : sceneFilter}`,
      subsceneCode: `${sceneFilter === "all" ? 1 : sceneFilter}${String.fromCharCode(
        64 + ((idx - 1) % 26) + 1
      )}`,
      title: `Frame ${idx}`,
      storylineBeat: "",
      rhymeLine: "",
      durationSeconds: 5,
      aspectRatio,
      cameraMovement: "Slow push-in",
      transitionType: "Soft dissolve",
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
    <div className="space-y-7">
      {/* Header Row */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#8A8278]">
            Step 03 · Production Shot Deck
          </p>
          <h2 className="font-serif text-2xl font-medium tracking-tight text-[#161412]">
            Frame &amp; Scene-from-Frame Prompts
          </h2>
          <p className="text-xs text-[#6E665D]">
            Copy-ready prompts for generating each still frame, animating the scene from that
            frame, and transitioning to the next subscene.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleGeneratePrompts}
            disabled={generating}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#C84B28] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#AE3E1F] disabled:opacity-45"
          >
            {generating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            {generating
              ? "Generating Prompts..."
              : framesDraft.length > 0
              ? "Regenerate Prompts"
              : "Generate Prompts"}
          </button>

          {framesDraft.length > 0 && (
            <a
              href={`/api/projects/${project.id}/chapters/${chapter.id}/export?format=md`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#161412] px-3.5 py-2 text-xs font-medium text-white transition hover:bg-[#2F2B27]"
            >
              <Download className="h-3.5 w-3.5" />
              Export Script
            </a>
          )}
        </div>
      </div>

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
          <span>{error}</span>
          {error.toLowerCase().includes("api key") && (
            <button
              onClick={onOpenSettings}
              className="rounded-md bg-red-600 px-3 py-1 font-medium text-white hover:bg-red-700"
            >
              Open Settings
            </button>
          )}
        </div>
      )}

      {/* Slim Control & Scene Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5E0D8] bg-white px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {availableScenes.length > 1 && (
            <div className="flex items-center gap-1 pr-3 mr-2 border-r border-[#EFECE6]">
              <button
                onClick={() => setSceneFilter("all")}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  sceneFilter === "all"
                    ? "bg-[#161412] text-white"
                    : "text-[#6E665D] hover:bg-[#F2EFE9] hover:text-[#161412]"
                }`}
              >
                All ({framesDraft.length})
              </button>
              {availableScenes.map((num) => (
                <button
                  key={num}
                  onClick={() => setSceneFilter(num)}
                  className={`rounded-md px-2.5 py-1 font-mono text-[11px] transition ${
                    sceneFilter === num
                      ? "bg-[#161412] text-white"
                      : "text-[#6E665D] hover:bg-[#F2EFE9] hover:text-[#161412]"
                  }`}
                >
                  Sc {num}
                </button>
              ))}
            </div>
          )}

          <select
            value={beatCount}
            onChange={(e) => setBeatCount(Number(e.target.value))}
            className="rounded-md border border-[#E5E0D8] bg-[#FAF9F6] px-2.5 py-1 text-xs text-[#161412]"
          >
            <option value={0}>Auto (match subscenes)</option>
            <option value={4}>4 Frames</option>
            <option value={6}>6 Frames</option>
            <option value={8}>8 Frames</option>
            <option value={10}>10 Frames</option>
          </select>

          <select
            value={aspectRatio}
            onChange={(e) => setAspectRatio(e.target.value)}
            className="rounded-md border border-[#E5E0D8] bg-[#FAF9F6] px-2.5 py-1 font-mono text-xs text-[#161412]"
          >
            {ASPECT_RATIOS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={addManualBeat}
            className="inline-flex items-center gap-1 rounded-md border border-[#E5E0D8] bg-white px-2.5 py-1 text-xs font-medium text-[#57514A] hover:border-[#161412] hover:text-[#161412]"
          >
            <Plus className="h-3.5 w-3.5" />
            Frame
          </button>
          {framesDraft.length > 0 && (
            <button
              onClick={() => handleSaveFrames(framesDraft)}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E0D8] bg-[#FAF9F6] px-2.5 py-1 text-xs font-medium text-[#161412] hover:border-[#161412]"
            >
              {savedToast ? (
                <Check className="h-3.5 w-3.5 text-[#245E45]" />
              ) : (
                <Save className="h-3 w-3 text-[#8A8278]" />
              )}
              {savedToast ? "Saved" : "Save"}
            </button>
          )}
        </div>
      </div>

      {/* Production Shot Cards */}
      {framesDraft.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#D4CDC2] bg-white px-6 py-14 text-center space-y-2">
          <p className="font-serif text-lg font-medium text-[#161412]">
            No prompts generated for {chapter.title} yet
          </p>
          <p className="mx-auto max-w-md text-xs leading-relaxed text-[#6E665D]">
            Click <strong>Generate Prompts</strong> above to create per-subscene Frame Generation
            Prompts, Image-to-Video Scene Prompts from each frame, and Transition Prompts.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {visibleFrames.map((frame) => {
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
              <article
                key={frame.id}
                className="rounded-xl border border-[#E5E0D8] bg-white overflow-hidden shadow-[0_1px_2px_rgba(22,20,18,0.03)]"
              >
                {/* Shot Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFECE6] bg-[#FAF9F6] px-5 py-3">
                  <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                    <span className="rounded bg-[#161412] px-2 py-0.5 font-mono text-[10.5px] font-medium text-white tabular-nums">
                      FR {String(frame.index).padStart(2, "0")}
                    </span>
                    {frame.subsceneCode && (
                      <span className="rounded bg-[#C84B28]/10 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[#C84B28]">
                        SC {frame.sceneNumber || 1} · {frame.subsceneCode}
                      </span>
                    )}
                    <input
                      type="text"
                      value={frame.title}
                      onChange={(e) =>
                        updateFrame(frame.id, (f) => ({ ...f, title: e.target.value }))
                      }
                      className="bg-transparent font-serif text-[16px] font-medium text-[#161412] focus:bg-white focus:px-2 focus:rounded focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="hidden sm:inline font-mono text-[11px] text-[#8A8278] tabular-nums">
                      {frame.durationSeconds}s · {frame.cameraMovement} · → {frame.transitionType}
                    </span>

                    <button
                      onClick={() =>
                        setEditModeFrames((prev) => ({
                          ...prev,
                          [frame.id]: !prev[frame.id],
                        }))
                      }
                      className="inline-flex items-center gap-1 rounded-md border border-[#E5E0D8] bg-white px-2 py-1 text-[11px] font-medium text-[#57514A] hover:border-[#161412] hover:text-[#161412]"
                    >
                      {isEditingTemplate ? (
                        <>
                          <Eye className="h-3 w-3 text-[#245E45]" />
                          Resolved
                        </>
                      ) : (
                        <>
                          <Code2 className="h-3 w-3 text-[#8A8278]" />
                          Template
                        </>
                      )}
                    </button>

                    <button
                      onClick={() => removeBeat(frame.id)}
                      className="rounded-md p-1 text-[#A8A095] hover:bg-red-50 hover:text-red-600"
                      title="Delete frame"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="p-5 space-y-5">
                  {/* Storyline & Rhyme Strip */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-4 border-b border-[#F0ECE4]">
                    <div className="space-y-1">
                      <label className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[#8A8278]">
                        Subscene Storyline
                      </label>
                      <input
                        type="text"
                        value={frame.storylineBeat || ""}
                        onChange={(e) =>
                          updateFrame(frame.id, (f) => ({ ...f, storylineBeat: e.target.value }))
                        }
                        placeholder="Storyline beat for this subscene..."
                        className="w-full bg-transparent text-xs leading-relaxed text-[#161412] placeholder:text-[#A8A095] focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[#8A8278]">
                        Rhyme / Narration
                      </label>
                      <input
                        type="text"
                        value={frame.rhymeLine}
                        onChange={(e) =>
                          updateFrame(frame.id, (f) => ({ ...f, rhymeLine: e.target.value }))
                        }
                        placeholder="Rhyme line or voiceover..."
                        className="w-full bg-transparent font-serif text-[13.5px] italic text-[#3E3731] placeholder:text-[#A8A095] focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Live Placeholders Strip */}
                  {allKeys.length > 0 && (
                    <div className="space-y-2">
                      <span className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[#8A8278]">
                        Live Placeholders
                      </span>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                        {allKeys.map((key) => (
                          <div
                            key={key}
                            className="rounded-lg border border-[#E5E0D8] bg-[#FAF9F6] px-2.5 py-1.5 transition focus-within:border-[#161412] focus-within:bg-white"
                          >
                            <span className="block font-mono text-[10px] text-[#C84B28]">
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
                              className="mt-0.5 w-full bg-transparent text-xs text-[#161412] focus:outline-none"
                              placeholder={`Set ${key}...`}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 3-Column Prompt Deck */}
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                    {/* 01 Frame Generation Prompt */}
                    <div className="flex flex-col rounded-lg border border-[#E5E0D8] bg-[#FAF9F6]/70 p-4 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#161412]">
                          01 · Frame Prompt
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => copyText(`${frame.id}-frame`, resolvedFrame)}
                            className="inline-flex items-center gap-1 rounded border border-[#E5E0D8] bg-white px-2 py-0.5 text-[10.5px] font-medium text-[#57514A] hover:border-[#161412] hover:text-[#161412]"
                          >
                            {copiedKey === `${frame.id}-frame` ? (
                              <Check className="h-3 w-3 text-[#245E45]" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            Copy
                          </button>
                          {project.styleBible && (
                            <button
                              onClick={() => copyText(`${frame.id}-locked`, fullStyleLockedFrame)}
                              className="inline-flex items-center gap-1 rounded border border-[#245E45]/25 bg-[#245E45]/8 px-2 py-0.5 text-[10.5px] font-medium text-[#245E45] hover:bg-[#245E45]/15"
                              title="Copy prompt with full 1-to-1 Art Style Bible & Characters"
                            >
                              {copiedKey === `${frame.id}-locked` ? (
                                <Check className="h-3 w-3" />
                              ) : (
                                <Lock className="h-2.5 w-2.5" />
                              )}
                              + Style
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
                          className="w-full flex-1 rounded-md border border-[#E5E0D8] bg-white p-2.5 font-mono text-[11px] leading-relaxed text-[#161412] focus:border-[#161412] focus:outline-none"
                        />
                      ) : (
                        <p className="flex-1 text-[12.5px] leading-[1.6] text-[#2F2B27] whitespace-pre-wrap">
                          {resolvedFrame}
                        </p>
                      )}
                    </div>

                    {/* 02 Scene Prompt (From This Frame) */}
                    <div className="flex flex-col rounded-lg border border-[#E5E0D8] bg-[#FAF9F6]/70 p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#245E45]">
                          02 · Scene From Frame
                        </span>
                        <button
                          onClick={() => copyText(`${frame.id}-scene`, resolvedScene)}
                          className="inline-flex items-center gap-1 rounded border border-[#E5E0D8] bg-white px-2 py-0.5 text-[10.5px] font-medium text-[#57514A] hover:border-[#161412] hover:text-[#161412]"
                        >
                          {copiedKey === `${frame.id}-scene` ? (
                            <Check className="h-3 w-3 text-[#245E45]" />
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
                          className="w-full flex-1 rounded-md border border-[#E5E0D8] bg-white p-2.5 font-mono text-[11px] leading-relaxed text-[#161412] focus:border-[#161412] focus:outline-none"
                        />
                      ) : (
                        <p className="flex-1 text-[12.5px] leading-[1.6] text-[#2F2B27] whitespace-pre-wrap">
                          {resolvedScene}
                        </p>
                      )}
                    </div>

                    {/* 03 Transition Prompt */}
                    <div className="flex flex-col rounded-lg border border-[#E5E0D8] bg-[#FAF9F6]/70 p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#8A8278]">
                          03 · Transition
                        </span>
                        <button
                          onClick={() => copyText(`${frame.id}-trans`, resolvedTransition)}
                          className="inline-flex items-center gap-1 rounded border border-[#E5E0D8] bg-white px-2 py-0.5 text-[10.5px] font-medium text-[#57514A] hover:border-[#161412] hover:text-[#161412]"
                        >
                          {copiedKey === `${frame.id}-trans` ? (
                            <Check className="h-3 w-3 text-[#245E45]" />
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
                          className="w-full flex-1 rounded-md border border-[#E5E0D8] bg-white p-2.5 font-mono text-[11px] leading-relaxed text-[#161412] focus:border-[#161412] focus:outline-none"
                        />
                      ) : (
                        <p className="flex-1 text-[12.5px] leading-[1.6] text-[#2F2B27] whitespace-pre-wrap">
                          {resolvedTransition}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
