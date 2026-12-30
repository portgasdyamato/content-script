"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Loader2,
  Copy,
  Check,
  Save,
  Plus,
  Trash2,
  Lock,
  Download,
  RefreshCw,
  ChevronDown,
  ChevronRight,
  Sparkles,
  X,
  ChevronsDownUp,
  ChevronsUpDown,
  Sliders,
  Volume2,
} from "lucide-react";
import { ASPECT_RATIOS, BookProject, Chapter, FrameBeat } from "@/lib/types";
import {
  buildFullChapterAudioScript,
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
  onOpenTuning: () => void;
}

type PromptField = "frame" | "scene" | "audio";

interface SelectionPolishState {
  frameId: string;
  field: PromptField;
  start: number;
  end: number;
  selectedText: string;
}

const POLISH_CHIPS = [
  "Polish & make vivid",
  "Tighter & shorter",
  "More cinematic motion",
  "Lock 2D animation style (no text)",
];

export default function PromptsTab({
  project,
  chapter,
  defaultAspectRatio,
  onProjectUpdated,
  onOpenSettings,
  onOpenTuning,
}: PromptsTabProps) {
  const [framesDraft, setFramesDraft] = useState<FrameBeat[]>(chapter.frames);
  const [beatCount, setBeatCount] = useState<number>(0);
  const [aspectRatio, setAspectRatio] = useState<string>(defaultAspectRatio || "16:9");
  const [sceneFilter, setSceneFilter] = useState<number | "all">("all");
  const [collapsedFrames, setCollapsedFrames] = useState<Record<string, boolean>>({});
  const [audioPanelOpen, setAudioPanelOpen] = useState<boolean>(true);
  const [audioMode, setAudioMode] = useState<"clean" | "timed">("clean");
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Google-Docs-style inline selection polish state
  const [selectionState, setSelectionState] = useState<SelectionPolishState | null>(null);
  const [polishInstruction, setPolishInstruction] = useState("");
  const [polishing, setPolishing] = useState(false);
  const [polishError, setPolishError] = useState<string | null>(null);

  useEffect(() => {
    setFramesDraft(chapter.frames);
    setSceneFilter("all");
    setSelectionState(null);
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

  const allCollapsed =
    visibleFrames.length > 0 && visibleFrames.every((f) => Boolean(collapsedFrames[f.id]));

  function toggleAllCollapsed() {
    if (allCollapsed) {
      setCollapsedFrames({});
    } else {
      const next: Record<string, boolean> = {};
      for (const f of visibleFrames) next[f.id] = true;
      setCollapsedFrames(next);
    }
  }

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
    setFramesDraft((prev) => {
      const next = prev.map((f) => (f.id === frameId ? updater(f) : f));
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = setTimeout(() => {
        handleSaveFrames(next);
      }, 1200);
      return next;
    });
  }

  useEffect(() => {
    return () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    };
  }, []);

  function getFieldTemplateKey(field: PromptField): keyof FrameBeat {
    if (field === "frame") return "framePromptTemplate";
    if (field === "scene") return "scenePromptTemplate";
    return "audioScript";
  }

  function handleTextareaSelect(
    frameId: string,
    field: PromptField,
    el: HTMLTextAreaElement
  ) {
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    const selected = el.value.slice(start, end);
    if (selected.trim().length >= 3) {
      setSelectionState({
        frameId,
        field,
        start,
        end,
        selectedText: selected,
      });
      setPolishError(null);
    }
  }

  async function runPolish(customInstruction?: string) {
    if (!selectionState) return;
    const frame = framesDraft.find((f) => f.id === selectionState.frameId);
    if (!frame) return;

    const templateKey = getFieldTemplateKey(selectionState.field);
    const currentText = String(frame[templateKey] || "");
    const instruction = (customInstruction ?? polishInstruction).trim() || "Polish and refine";

    setPolishing(true);
    setPolishError(null);
    try {
      const res = await fetch(`/api/projects/${project.id}/polish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          selectedText: selectionState.selectedText,
          fullPrompt: currentText,
          fieldType: selectionState.field,
          instruction,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Polish failed");

      const updatedText =
        currentText.slice(0, selectionState.start) +
        data.replacement +
        currentText.slice(selectionState.end);

      const nextFrames = framesDraft.map((f) =>
        f.id === frame.id ? { ...f, [templateKey]: updatedText } : f
      );
      setFramesDraft(nextFrames);
      setSelectionState(null);
      setPolishInstruction("");
      await handleSaveFrames(nextFrames);
    } catch (err: any) {
      setPolishError(err?.message || "Failed to polish selection");
    } finally {
      setPolishing(false);
    }
  }

  function openWholeBoxPolish(frame: FrameBeat, field: PromptField) {
    const templateKey = getFieldTemplateKey(field);
    const fullText = String(frame[templateKey] || "");
    if (!fullText.trim()) return;
    setSelectionState({
      frameId: frame.id,
      field,
      start: 0,
      end: fullText.length,
      selectedText: fullText,
    });
    setPolishError(null);
  }

  function addManualBeat() {
    const idx = framesDraft.length + 1;
    const scNum = sceneFilter === "all" ? 1 : sceneFilter;
    const newBeat: FrameBeat = {
      id: crypto.randomUUID(),
      index: idx,
      sceneNumber: scNum,
      sceneTitle: `Scene ${scNum}`,
      subsceneCode: `${scNum}${String.fromCharCode(64 + ((idx - 1) % 26) + 1)}`,
      title: `Frame ${idx}`,
      storylineBeat: "",
      rhymeLine: "",
      durationSeconds: 5,
      aspectRatio,
      cameraMovement: "Slow push-in",
      transitionType: "Soft dissolve",
      framePromptTemplate:
        "2D animation video frame landscape of {{subject_action}} in {{setting_detail}}, with {{lighting_mood}} lighting, matching the exact reference 2D animation style and color palette. Full-bleed widescreen composition, strictly no text, no captions, no watermarks.",
      scenePromptTemplate:
        "Starting from this video frame landscape, animate smoothly in 2D animation style: {{camera_move}} as {{subject_action}}, with subtle ambient environmental motion and strictly no text on the video. Transition smoothly via {{transition_move}} into the next scene.",
      transitionPromptTemplate: "",
      audioScript: "[Warm, cheerful narrator] Write the spoken narration or rhyme for this frame here.",
      placeholders: {
        subject_action: "the main character smiling warmly",
        setting_detail: "a sunlit clearing",
        lighting_mood: "golden afternoon glow",
        camera_move: "slow 3% push-in",
        transition_move: "soft cross-dissolve",
      },
    };
    setFramesDraft((prev) => [...prev, newBeat]);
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
    <div className="space-y-6 pb-20">
      {/* Header Row */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#71717A]">
            Step 03 · Production Shot Deck
          </p>
          <h2 className="font-serif text-2xl font-medium tracking-tight text-[#FAFAFA]">
            Frame &amp; Scene-from-Frame Prompts
          </h2>
          <p className="text-xs text-[#8E8E98]">
            Edit any prompt directly, or <span className="text-sky-400">highlight any text</span> to
            polish it inline with AI.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenTuning}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-400/12 px-3.5 py-2 text-xs font-medium text-sky-400 transition hover:bg-sky-400/20"
            title="Customize AI fine-tuning rules for generating prompts"
          >
            <Sliders className="h-3.5 w-3.5" />
            Tune AI
          </button>

          <button
            onClick={handleGeneratePrompts}
            disabled={generating}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#FAFAFA] px-4 py-2 text-xs font-semibold text-[#09090B] transition hover:bg-[#E4E4E7] disabled:opacity-45"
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
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.05] px-3.5 py-2 text-xs font-medium text-[#E4E4E7] transition hover:bg-white/[0.09]"
            >
              <Download className="h-3.5 w-3.5 text-[#A1A1AA]" />
              Export Script
            </a>
          )}
        </div>
      </div>

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
          <span>{error}</span>
          {error.toLowerCase().includes("api key") && (
            <button
              onClick={onOpenSettings}
              className="rounded-md bg-rose-500 px-3 py-1 font-medium text-white hover:bg-rose-600"
            >
              Open Settings
            </button>
          )}
        </div>
      )}

      {/* Control & Scene Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#121215] px-4 py-2.5 border border-white/[0.06]">
        <div className="flex flex-wrap items-center gap-1.5">
          {availableScenes.length > 1 && (
            <div className="flex items-center gap-1 pr-3 mr-2 border-r border-white/[0.06]">
              <button
                onClick={() => setSceneFilter("all")}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  sceneFilter === "all"
                    ? "bg-[#FAFAFA] text-[#09090B] font-semibold"
                    : "text-[#A1A1AA] hover:bg-white/[0.06] hover:text-[#FAFAFA]"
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
                      ? "bg-[#FAFAFA] text-[#09090B] font-semibold"
                      : "text-[#A1A1AA] hover:bg-white/[0.06] hover:text-[#FAFAFA]"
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
            className="rounded-md bg-white/[0.04] px-2.5 py-1 text-xs text-[#E4E4E7] hover:bg-white/[0.07]"
          >
            <option value={0} className="bg-[#18181C]">Auto (match subscenes)</option>
            <option value={4} className="bg-[#18181C]">4 Frames</option>
            <option value={6} className="bg-[#18181C]">6 Frames</option>
            <option value={8} className="bg-[#18181C]">8 Frames</option>
            <option value={10} className="bg-[#18181C]">10 Frames</option>
          </select>

          <select
            value={aspectRatio}
            onChange={(e) => setAspectRatio(e.target.value)}
            className="rounded-md bg-white/[0.04] px-2.5 py-1 font-mono text-xs text-[#E4E4E7] hover:bg-white/[0.07]"
          >
            {ASPECT_RATIOS.map((r) => (
              <option key={r} value={r} className="bg-[#18181C]">
                {r}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          {visibleFrames.length > 0 && (
            <button
              onClick={toggleAllCollapsed}
              className="inline-flex items-center gap-1 rounded-md bg-white/[0.04] px-2.5 py-1 text-xs font-medium text-[#A1A1AA] transition hover:bg-white/[0.08] hover:text-[#FAFAFA]"
              title={allCollapsed ? "Expand all frames" : "Collapse all frames"}
            >
              {allCollapsed ? (
                <ChevronsUpDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronsDownUp className="h-3.5 w-3.5" />
              )}
              <span>{allCollapsed ? "Expand All" : "Collapse All"}</span>
            </button>
          )}
          <button
            onClick={addManualBeat}
            className="inline-flex items-center gap-1 rounded-md bg-white/[0.04] px-2.5 py-1 text-xs font-medium text-[#A1A1AA] transition hover:bg-white/[0.08] hover:text-[#FAFAFA]"
          >
            <Plus className="h-3.5 w-3.5" />
            Frame
          </button>
          {framesDraft.length > 0 && (
            <button
              onClick={() => handleSaveFrames(framesDraft)}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-md bg-white/[0.06] px-2.5 py-1 text-xs font-medium text-[#FAFAFA] transition hover:bg-white/[0.12]"
            >
              {savedToast ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Save className="h-3 w-3 text-[#A1A1AA]" />
              )}
              {savedToast ? "Saved" : "Save"}
            </button>
          )}
        </div>
      </div>

      {/* Full Chapter Master Audio Script (Copy-Paste Ready for TTS / Voiceover) */}
      {framesDraft.length > 0 && (
        <section className="rounded-xl border border-white/[0.06] bg-[#121215] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white/[0.02] px-4 py-2.5">
            <button
              type="button"
              onClick={() => setAudioPanelOpen((v) => !v)}
              className="flex items-center gap-2 text-left"
            >
              {audioPanelOpen ? (
                <ChevronDown className="h-4 w-4 text-[#71717A]" />
              ) : (
                <ChevronRight className="h-4 w-4 text-[#71717A]" />
              )}
              <Volume2 className="h-3.5 w-3.5 text-emerald-400" />
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#FAFAFA]">
                Full Chapter Audio Script
              </span>
              <span className="font-mono text-[10px] text-[#71717A]">
                ({framesDraft.reduce((sum, f) => sum + (Number(f.durationSeconds) || 5), 0)}s total)
              </span>
            </button>

            <div className="flex items-center gap-1.5">
              <div className="flex items-center rounded-md bg-white/[0.04] p-0.5">
                <button
                  type="button"
                  onClick={() => setAudioMode("clean")}
                  className={`rounded px-2 py-0.5 text-[10.5px] font-medium transition ${
                    audioMode === "clean"
                      ? "bg-[#FAFAFA] text-[#09090B] font-semibold"
                      : "text-[#A1A1AA] hover:text-[#FAFAFA]"
                  }`}
                >
                  Clean VO (TTS)
                </button>
                <button
                  type="button"
                  onClick={() => setAudioMode("timed")}
                  className={`rounded px-2 py-0.5 text-[10.5px] font-medium transition ${
                    audioMode === "timed"
                      ? "bg-[#FAFAFA] text-[#09090B] font-semibold"
                      : "text-[#A1A1AA] hover:text-[#FAFAFA]"
                  }`}
                >
                  Timed + Cues
                </button>
              </div>

              <button
                type="button"
                onClick={() =>
                  copyText("full-audio-script", buildFullChapterAudioScript(framesDraft, audioMode))
                }
                className="inline-flex items-center gap-1 rounded-md bg-emerald-400/15 px-2.5 py-1 text-[11px] font-medium text-emerald-400 transition hover:bg-emerald-400/25"
              >
                {copiedKey === "full-audio-script" ? (
                  <Check className="h-3 w-3" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                {copiedKey === "full-audio-script" ? "Copied" : "Copy Full Script"}
              </button>
            </div>
          </div>

          {audioPanelOpen && (
            <div className="border-t border-white/[0.05] p-3.5">
              <pre className="max-h-40 overflow-y-auto whitespace-pre-wrap rounded-lg bg-[#0D0D10] p-3 font-sans text-[12.5px] leading-[1.65] text-[#E4E4E7]">
                {buildFullChapterAudioScript(framesDraft, audioMode) ||
                  "Regenerate prompts or type audio scripts in the frames below to compile the full chapter voiceover script."}
              </pre>
            </div>
          )}
        </section>
      )}

      {/* Production Shot Cards */}
      {framesDraft.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/[0.08] bg-[#121215] px-6 py-14 text-center space-y-2">
          <p className="font-serif text-lg font-medium text-[#FAFAFA]">
            No prompts generated for {chapter.title} yet
          </p>
          <p className="mx-auto max-w-md text-xs leading-relaxed text-[#71717A]">
            Click <strong className="text-[#D4D4D8]">Generate Prompts</strong> above to create
            per-subscene Frame Generation Prompts, Image-to-Video Scene Prompts from each frame, and
            Transition Prompts.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleFrames.map((frame) => {
            const isCollapsed = Boolean(collapsedFrames[frame.id]);
            const placeholderKeys = extractPlaceholderKeys(
              frame.framePromptTemplate,
              frame.scenePromptTemplate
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

            return (
              <article
                key={frame.id}
                className="rounded-xl border border-white/[0.06] bg-[#121215] overflow-hidden transition"
              >
                {/* Shot Header (click chevron to collapse/expand) */}
                <div className="flex flex-wrap items-center justify-between gap-3 bg-white/[0.02] px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() =>
                        setCollapsedFrames((prev) => ({
                          ...prev,
                          [frame.id]: !prev[frame.id],
                        }))
                      }
                      className="rounded-md p-1 text-[#71717A] transition hover:bg-white/[0.06] hover:text-[#FAFAFA]"
                      title={isCollapsed ? "Expand frame" : "Collapse frame"}
                    >
                      {isCollapsed ? (
                        <ChevronRight className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </button>

                    <span className="rounded bg-[#FAFAFA] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[#09090B] tabular-nums">
                      FR {String(frame.index).padStart(2, "0")}
                    </span>
                    {frame.subsceneCode && (
                      <span className="rounded bg-sky-400/15 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-sky-400">
                        SC {frame.sceneNumber || 1} · {frame.subsceneCode}
                      </span>
                    )}
                    <input
                      type="text"
                      value={frame.title}
                      onChange={(e) =>
                        updateFrame(frame.id, (f) => ({ ...f, title: e.target.value }))
                      }
                      className="bg-transparent font-serif text-[15.5px] font-medium text-[#FAFAFA] focus:bg-white/[0.05] focus:px-2 focus:rounded focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center gap-2.5">
                    <span className="hidden sm:inline font-mono text-[11px] text-[#71717A] tabular-nums">
                      {frame.durationSeconds}s · {frame.cameraMovement} · → {frame.transitionType}
                    </span>

                    <button
                      onClick={() => removeBeat(frame.id)}
                      className="rounded-md p-1 text-[#52525B] hover:bg-rose-500/15 hover:text-rose-400 transition"
                      title="Delete frame"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Collapsible Body */}
                {!isCollapsed && (
                  <div className="p-5 space-y-5 border-t border-white/[0.05]">
                    {/* Storyline & Rhyme Strip */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-4 border-b border-white/[0.05]">
                      <div className="space-y-1">
                        <label className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[#71717A]">
                          Subscene Storyline
                        </label>
                        <input
                          type="text"
                          value={frame.storylineBeat || ""}
                          onChange={(e) =>
                            updateFrame(frame.id, (f) => ({ ...f, storylineBeat: e.target.value }))
                          }
                          placeholder="Storyline beat for this subscene..."
                          className="w-full rounded-md bg-white/[0.025] px-2.5 py-1.5 text-xs leading-relaxed text-[#E4E4E7] placeholder:text-[#52525B] focus:bg-white/[0.05] focus:outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[#71717A]">
                          Rhyme / Narration
                        </label>
                        <input
                          type="text"
                          value={frame.rhymeLine}
                          onChange={(e) =>
                            updateFrame(frame.id, (f) => ({ ...f, rhymeLine: e.target.value }))
                          }
                          placeholder="Rhyme line or voiceover..."
                          className="w-full rounded-md bg-white/[0.025] px-2.5 py-1.5 font-serif text-[13.5px] italic text-[#D4D4D8] placeholder:text-[#52525B] focus:bg-white/[0.05] focus:outline-none"
                        />
                      </div>
                    </div>

                    {/* Live Placeholders Strip */}
                    {allKeys.length > 0 && (
                      <div className="space-y-2">
                        <span className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[#71717A]">
                          Live Placeholders (auto-applied on copy)
                        </span>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                          {allKeys.map((key) => (
                            <div
                              key={key}
                              className="rounded-lg bg-white/[0.035] px-3 py-2 transition focus-within:bg-white/[0.06]"
                            >
                              <span className="block font-mono text-[10px] text-sky-400">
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
                                className="mt-0.5 w-full bg-transparent text-xs text-[#F4F4F5] focus:outline-none"
                                placeholder={`Set ${key}...`}
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* 2-Column Directly-Editable Fixed-Height Prompt Deck (Frame + Scene/Transition) */}
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                      {/* 01 Frame Generation Prompt */}
                      <div className="flex flex-col rounded-xl bg-white/[0.025] p-3.5 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#FAFAFA]">
                            01 · Frame Prompt (Video Frame Landscape)
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openWholeBoxPolish(frame, "frame")}
                              className="inline-flex items-center gap-1 rounded bg-sky-400/12 px-2 py-0.5 text-[10.5px] font-medium text-sky-400 transition hover:bg-sky-400/20"
                              title="Polish this prompt with AI (or highlight any snippet)"
                            >
                              <Sparkles className="h-2.5 w-2.5" />
                              AI
                            </button>
                            <button
                              type="button"
                              onClick={() => copyText(`${frame.id}-frame`, resolvedFrame)}
                              className="inline-flex items-center gap-1 rounded bg-white/[0.05] px-2 py-0.5 text-[10.5px] font-medium text-[#A1A1AA] transition hover:bg-white/[0.1] hover:text-[#FAFAFA]"
                            >
                              {copiedKey === `${frame.id}-frame` ? (
                                <Check className="h-3 w-3 text-emerald-400" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                              Copy
                            </button>
                            {project.styleBible && (
                              <button
                                type="button"
                                onClick={() => copyText(`${frame.id}-locked`, fullStyleLockedFrame)}
                                className="inline-flex items-center gap-1 rounded bg-emerald-400/12 px-2 py-0.5 text-[10.5px] font-medium text-emerald-400 transition hover:bg-emerald-400/20"
                                title="Copy resolved prompt + full 1-to-1 Art Style Bible & Characters"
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

                        <textarea
                          value={frame.framePromptTemplate}
                          onChange={(e) =>
                            updateFrame(frame.id, (f) => ({
                              ...f,
                              framePromptTemplate: e.target.value,
                            }))
                          }
                          onSelect={(e) =>
                            handleTextareaSelect(frame.id, "frame", e.currentTarget)
                          }
                          placeholder="Directly edit the video frame landscape prompt... Highlight any phrase to polish with AI."
                          className="h-44 w-full resize-none overflow-y-auto rounded-lg bg-[#0D0D10] p-3 text-[12.5px] leading-[1.6] text-[#E4E4E7] placeholder:text-[#52525B] focus:bg-[#0B0B0E] focus:outline-none"
                        />
                      </div>

                      {/* 02 Scene & Transition Prompt (From This Frame) */}
                      <div className="flex flex-col rounded-xl bg-white/[0.025] p-3.5 space-y-2.5">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-sky-400">
                            02 · Scene &amp; Transition Prompt (From This Frame)
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openWholeBoxPolish(frame, "scene")}
                              className="inline-flex items-center gap-1 rounded bg-sky-400/12 px-2 py-0.5 text-[10.5px] font-medium text-sky-400 transition hover:bg-sky-400/20"
                              title="Polish this prompt with AI (or highlight any snippet)"
                            >
                              <Sparkles className="h-2.5 w-2.5" />
                              AI
                            </button>
                            <button
                              type="button"
                              onClick={() => copyText(`${frame.id}-scene`, resolvedScene)}
                              className="inline-flex items-center gap-1 rounded bg-white/[0.05] px-2 py-0.5 text-[10.5px] font-medium text-[#A1A1AA] transition hover:bg-white/[0.1] hover:text-[#FAFAFA]"
                            >
                              {copiedKey === `${frame.id}-scene` ? (
                                <Check className="h-3 w-3 text-emerald-400" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                              Copy
                            </button>
                          </div>
                        </div>

                        <textarea
                          value={frame.scenePromptTemplate}
                          onChange={(e) =>
                            updateFrame(frame.id, (f) => ({
                              ...f,
                              scenePromptTemplate: e.target.value,
                            }))
                          }
                          onSelect={(e) =>
                            handleTextareaSelect(frame.id, "scene", e.currentTarget)
                          }
                          placeholder="Directly edit the image-to-video scene + transition prompt... Highlight any phrase to polish with AI."
                          className="h-44 w-full resize-none overflow-y-auto rounded-lg bg-[#0D0D10] p-3 text-[12.5px] leading-[1.6] text-[#E4E4E7] placeholder:text-[#52525B] focus:bg-[#0B0B0E] focus:outline-none"
                        />
                      </div>
                    </div>

                    {/* 03 Per-Frame Audio / Voiceover Script */}
                    <div className="flex flex-col rounded-xl bg-white/[0.025] p-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-emerald-400">
                          <Volume2 className="h-3 w-3" />
                          03 · Audio / Voiceover Script ({frame.durationSeconds}s)
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openWholeBoxPolish(frame, "audio")}
                            className="inline-flex items-center gap-1 rounded bg-sky-400/12 px-2 py-0.5 text-[10.5px] font-medium text-sky-400 transition hover:bg-sky-400/20"
                            title="Polish this voiceover script with AI"
                          >
                            <Sparkles className="h-2.5 w-2.5" />
                            AI
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              copyText(`${frame.id}-audio`, frame.audioScript || frame.rhymeLine || "")
                            }
                            className="inline-flex items-center gap-1 rounded bg-white/[0.05] px-2 py-0.5 text-[10.5px] font-medium text-[#A1A1AA] transition hover:bg-white/[0.1] hover:text-[#FAFAFA]"
                          >
                            {copiedKey === `${frame.id}-audio` ? (
                              <Check className="h-3 w-3 text-emerald-400" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            Copy
                          </button>
                        </div>
                      </div>

                      <textarea
                        value={frame.audioScript ?? frame.rhymeLine ?? ""}
                        onChange={(e) =>
                          updateFrame(frame.id, (f) => ({
                            ...f,
                            audioScript: e.target.value,
                          }))
                        }
                        onSelect={(e) =>
                          handleTextareaSelect(frame.id, "audio", e.currentTarget)
                        }
                        placeholder="[Warm narrator, gentle pace] Enter voiceover narration or rhyme for this frame..."
                        className="h-24 w-full resize-none overflow-y-auto rounded-lg bg-[#0D0D10] p-3 text-[12.5px] leading-[1.6] text-[#E4E4E7] placeholder:text-[#52525B] focus:bg-[#0B0B0E] focus:outline-none"
                      />
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Floating Google-Docs-style "Polish Selection with AI" Pop-up Bar */}
      {selectionState && (
        <div className="fixed bottom-5 left-1/2 z-40 w-[94vw] max-w-2xl -translate-x-1/2 rounded-2xl border border-white/[0.12] bg-[#16161B]/95 p-4 shadow-[0_20px_60px_rgba(0,0,0,0.75)] backdrop-blur-xl space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="h-4 w-4 shrink-0 text-sky-400" />
              <span className="text-xs font-semibold text-[#FAFAFA]">
                Polish Selection with AI
              </span>
              <span className="truncate rounded bg-white/[0.06] px-2 py-0.5 font-mono text-[10.5px] text-[#A1A1AA]">
                &ldquo;{selectionState.selectedText.slice(0, 70)}
                {selectionState.selectedText.length > 70 ? "..." : ""}&rdquo;
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectionState(null);
                setPolishError(null);
              }}
              className="rounded-md p-1 text-[#71717A] hover:bg-white/[0.08] hover:text-[#FAFAFA]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              runPolish();
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              autoFocus
              value={polishInstruction}
              onChange={(e) => setPolishInstruction(e.target.value)}
              placeholder="Tell AI how to update this selection (e.g. make lighting softer, add slower pan)..."
              className="flex-1 rounded-lg bg-[#0D0D10] px-3.5 py-2 text-xs text-[#FAFAFA] placeholder:text-[#52525B] focus:outline-none"
            />
            <button
              type="submit"
              disabled={polishing}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#FAFAFA] px-4 py-2 text-xs font-semibold text-[#09090B] transition hover:bg-[#E4E4E7] disabled:opacity-50"
            >
              {polishing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {polishing ? "Updating..." : "Apply"}
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-1.5">
            {POLISH_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={polishing}
                onClick={() => runPolish(chip)}
                className="rounded-md bg-white/[0.05] px-2.5 py-1 text-[11px] text-[#A1A1AA] transition hover:bg-white/[0.1] hover:text-[#FAFAFA] disabled:opacity-50"
              >
                {chip}
              </button>
            ))}
          </div>

          {polishError && (
            <div className="rounded-lg bg-rose-500/15 px-3 py-1.5 text-[11px] text-rose-300">
              {polishError}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
