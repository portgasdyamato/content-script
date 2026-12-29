"use client";

import { useEffect, useState } from "react";
import {
  Loader2,
  Save,
  Plus,
  Trash2,
  ArrowRight,
  Check,
  Copy,
  RefreshCw,
} from "lucide-react";
import { BookProject, Chapter, DigitizedContent, StoryScene, StyleBible } from "@/lib/types";

interface StyleAndStoryTabProps {
  project: BookProject;
  chapter: Chapter;
  memberName: string;
  onProjectUpdated: (project: BookProject) => void;
  onNextStep: () => void;
  onOpenSettings: () => void;
}

export default function StyleAndStoryTab({
  project,
  chapter,
  memberName,
  onProjectUpdated,
  onNextStep,
  onOpenSettings,
}: StyleAndStoryTabProps) {
  const [styleDraft, setStyleDraft] = useState<StyleBible | null>(project.styleBible);
  const [storyDraft, setStoryDraft] = useState<DigitizedContent | null>(chapter.digitizedContent);

  const [decoding, setDecoding] = useState(false);
  const [digitizing, setDigitizing] = useState(false);
  const [savingStyle, setSavingStyle] = useState(false);
  const [savingStory, setSavingStory] = useState(false);
  const [styleSavedToast, setStyleSavedToast] = useState(false);
  const [storySavedToast, setStorySavedToast] = useState(false);
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setStyleDraft(project.styleBible);
  }, [project.styleBible]);

  useEffect(() => {
    setStoryDraft(chapter.digitizedContent);
  }, [chapter.id, chapter.digitizedContent]);

  async function handleDecodeStyle() {
    setDecoding(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/projects/${project.id}/chapters/${chapter.id}/decode-style`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ authorName: memberName }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Style decode failed");
      onProjectUpdated(data.project);
    } catch (err: any) {
      setError(err?.message || "Style decode failed");
    } finally {
      setDecoding(false);
    }
  }

  async function handleDigitize() {
    setDigitizing(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/projects/${project.id}/chapters/${chapter.id}/digitize`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ authorName: memberName }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Storyline digitization failed");
      onProjectUpdated(data.project);
    } catch (err: any) {
      setError(err?.message || "Storyline digitization failed");
    } finally {
      setDigitizing(false);
    }
  }

  async function handleSaveStyle() {
    if (!styleDraft) return;
    setSavingStyle(true);
    try {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ styleBible: styleDraft }),
      });
      const data = await res.json();
      if (res.ok && data.project) {
        onProjectUpdated(data.project);
        setStyleSavedToast(true);
        setTimeout(() => setStyleSavedToast(false), 1500);
      }
    } finally {
      setSavingStyle(false);
    }
  }

  async function handleSaveStory() {
    if (!storyDraft) return;
    setSavingStory(true);
    try {
      const res = await fetch(`/api/projects/${project.id}/chapters/${chapter.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ digitizedContent: storyDraft }),
      });
      const data = await res.json();
      if (res.ok && data.project) {
        onProjectUpdated(data.project);
        setStorySavedToast(true);
        setTimeout(() => setStorySavedToast(false), 1500);
      }
    } finally {
      setSavingStory(false);
    }
  }

  function ensureStoryDraft(): DigitizedContent {
    return (
      storyDraft || {
        storySummary: "",
        fullText: "",
        scenes: [],
        rhymes: [],
        digitizedAt: new Date().toISOString(),
        digitizedBy: memberName,
      }
    );
  }

  function addScene() {
    const base = ensureStoryDraft();
    const existing = base.scenes || [];
    const nextNum = existing.length + 1;
    const newScene: StoryScene = {
      id: crypto.randomUUID(),
      sceneNumber: nextNum,
      title: `Scene ${nextNum}`,
      setting: "",
      mood: "",
      summary: "",
      subscenes: [
        {
          id: crypto.randomUUID(),
          code: `${nextNum}A`,
          title: `Subscene ${nextNum}A`,
          storylineBeat: "",
          rhymeLines: "",
          rhythmNotes: "",
          visualAction: "",
          pageRef: `Page ${nextNum}`,
        },
      ],
    };
    setStoryDraft({ ...base, scenes: [...existing, newScene] });
  }

  function addSubscene(sceneIdx: number) {
    if (!storyDraft) return;
    const scenes = [...(storyDraft.scenes || [])];
    const scene = scenes[sceneIdx];
    const nextLetter = String.fromCharCode(65 + ((scene.subscenes?.length || 0) % 26));
    const code = `${scene.sceneNumber}${nextLetter}`;
    scenes[sceneIdx] = {
      ...scene,
      subscenes: [
        ...(scene.subscenes || []),
        {
          id: crypto.randomUUID(),
          code,
          title: `Subscene ${code}`,
          storylineBeat: "",
          rhymeLines: "",
          rhythmNotes: "",
          visualAction: "",
          pageRef: "",
        },
      ],
    };
    setStoryDraft({ ...storyDraft, scenes });
  }

  async function copyHex(hex: string) {
    await navigator.clipboard.writeText(hex);
    setCopiedHex(hex);
    setTimeout(() => setCopiedHex(null), 1200);
  }

  const scenesList = storyDraft?.scenes || [];

  return (
    <div className="space-y-7">
      {/* Section Header + Primary Actions */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#71717A]">
            Step 02 · Visual DNA &amp; Script Architecture
          </p>
          <h2 className="font-serif text-2xl font-medium tracking-tight text-[#FAFAFA]">
            Style Bible &amp; Storyline
          </h2>
          <p className="text-xs text-[#8E8E98]">
            Decode the book&apos;s 1-to-1 illustration style and organize{" "}
            <strong className="text-[#E4E4E7]">{chapter.title}</strong> into Scenes &amp; Subscenes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleDecodeStyle}
            disabled={decoding || chapter.referencePages.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.06] bg-white/[0.035] px-3.5 py-2 text-xs font-medium text-[#E4E4E7] transition hover:border-white/[0.14] hover:bg-white/[0.06] disabled:opacity-45"
          >
            {decoding ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-400" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5 text-[#71717A]" />
            )}
            {decoding ? "Decoding Style..." : styleDraft ? "Re-decode Style" : "Decode Style Bible"}
          </button>

          <button
            onClick={handleDigitize}
            disabled={digitizing || chapter.referencePages.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#FAFAFA] px-3.5 py-2 text-xs font-semibold text-[#09090B] transition hover:bg-[#E4E4E7] disabled:opacity-45"
          >
            {digitizing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {digitizing
              ? "Writing Scenes..."
              : scenesList.length > 0
              ? "Re-write Storyline"
              : "Write Scenes & Subscenes"}
          </button>

          {(styleDraft || storyDraft) && (
            <button
              onClick={onNextStep}
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/35 bg-sky-400/10 px-3.5 py-2 text-xs font-medium text-sky-300 transition hover:bg-sky-400/20"
            >
              Prompts
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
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

      {/* Split Workspace */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        {/* LEFT (5 cols): 1-to-1 Art Style Bible */}
        <section className="xl:col-span-5 rounded-xl border border-white/[0.06] bg-[#121215] overflow-hidden">
          <div className="flex items-center justify-between border-b border-white/[0.05] px-5 py-3.5">
            <div>
              <h3 className="font-serif text-[16px] font-medium text-[#FAFAFA]">
                Art Style Bible
              </h3>
              <p className="text-[11px] text-[#71717A]">Shared 1-to-1 across {project.title}</p>
            </div>
            {styleDraft && (
              <button
                onClick={handleSaveStyle}
                disabled={savingStyle}
                className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.06] bg-white/[0.035] px-2.5 py-1 text-xs font-medium text-[#E4E4E7] transition hover:border-white/[0.14]"
              >
                {styleSavedToast ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Save className="h-3 w-3 text-[#71717A]" />
                )}
                {styleSavedToast ? "Saved" : "Save"}
              </button>
            )}
          </div>

          <div className="p-5">
            {!styleDraft ? (
              <div className="rounded-lg border border-dashed border-white/[0.08] bg-white/[0.02] px-5 py-10 text-center space-y-1.5">
                <p className="text-xs font-medium text-[#E4E4E7]">No Style Bible yet</p>
                <p className="text-xs text-[#71717A]">
                  Click <strong className="text-[#D4D4D8]">Decode Style Bible</strong> above to
                  extract exact colors, medium, linework, and characters.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                {/* Color Swatches */}
                {styleDraft.colorPalette.length > 0 && (
                  <div className="space-y-2">
                    <label className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[#71717A]">
                      Color Palette (click to copy)
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {styleDraft.colorPalette.map((swatch, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => copyHex(swatch.hex)}
                          className="flex items-center gap-2.5 rounded-lg bg-white/[0.03] p-2 text-left transition hover:bg-white/[0.06]"
                        >
                          <span
                            className="h-7 w-7 shrink-0 rounded-md border border-white/15"
                            style={{ backgroundColor: swatch.hex || "#555" }}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-xs font-medium text-[#F4F4F5]">
                              {swatch.name}
                            </div>
                            <div className="flex items-center gap-1 font-mono text-[10px] text-[#71717A]">
                              {copiedHex === swatch.hex ? "Copied" : swatch.hex}
                              <Copy className="h-2.5 w-2.5 opacity-60" />
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Master Style Lock */}
                <div className="space-y-1.5 rounded-lg border border-emerald-400/25 bg-emerald-400/[0.06] p-3.5">
                  <label className="block font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-emerald-400">
                    Master Style-Lock Directive
                  </label>
                  <textarea
                    rows={4}
                    value={styleDraft.styleLockPrompt}
                    onChange={(e) =>
                      setStyleDraft({ ...styleDraft, styleLockPrompt: e.target.value })
                    }
                    className="w-full rounded-md border border-emerald-400/20 bg-[#121215] p-2.5 text-xs leading-relaxed text-[#E4E4E7] focus:border-emerald-400/60 focus:outline-none"
                  />
                </div>

                {/* Style Attributes */}
                <div className="space-y-3">
                  {[
                    { key: "artMedium" as const, label: "Art Medium", rows: 1 },
                    { key: "lineworkAndTexture" as const, label: "Linework & Texture", rows: 2 },
                    { key: "lightingAndMood" as const, label: "Lighting & Mood", rows: 2 },
                    { key: "negativeConstraints" as const, label: "Avoid / Constraints", rows: 2 },
                  ].map((field) => (
                    <div key={field.key} className="space-y-1">
                      <label className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[#71717A]">
                        {field.label}
                      </label>
                      {field.rows === 1 ? (
                        <input
                          type="text"
                          value={styleDraft[field.key]}
                          onChange={(e) =>
                            setStyleDraft({ ...styleDraft, [field.key]: e.target.value })
                          }
                          className="w-full rounded-lg bg-white/[0.035] px-3 py-2 text-xs text-[#F4F4F5] transition hover:bg-white/[0.05] focus:bg-white/[0.06] focus:outline-none"
                        />
                      ) : (
                        <textarea
                          rows={field.rows}
                          value={styleDraft[field.key]}
                          onChange={(e) =>
                            setStyleDraft({ ...styleDraft, [field.key]: e.target.value })
                          }
                          className="w-full rounded-lg bg-white/[0.035] px-3 py-2 text-xs leading-relaxed text-[#F4F4F5] transition hover:bg-white/[0.05] focus:bg-white/[0.06] focus:outline-none"
                        />
                      )}
                    </div>
                  ))}
                </div>

                {/* Character Sheets */}
                {styleDraft.characters.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-white/[0.05]">
                    <label className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[#71717A]">
                      Character Sheets ({styleDraft.characters.length})
                    </label>
                    <div className="space-y-2">
                      {styleDraft.characters.map((ch, idx) => (
                        <div
                          key={ch.id || idx}
                          className="rounded-lg border border-white/[0.06] bg-white/[0.035] p-3 space-y-1 text-xs"
                        >
                          <div className="font-semibold text-[#FAFAFA]">{ch.name}</div>
                          <p className="leading-relaxed text-[#A1A1AA]">{ch.visualDescription}</p>
                          {ch.clothing && (
                            <p className="text-[11px] text-[#71717A]">
                              <span className="font-medium text-[#A1A1AA]">Attire:</span>{" "}
                              {ch.clothing}
                            </p>
                          )}
                          {ch.distinctiveTraits && (
                            <p className="text-[11px] text-[#71717A]">
                              <span className="font-medium text-[#A1A1AA]">Anchors:</span>{" "}
                              {ch.distinctiveTraits}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* RIGHT (7 cols): Storyline Structured by Scenes & Subscenes */}
        <section className="xl:col-span-7 rounded-xl border border-white/[0.06] bg-[#121215] overflow-hidden">
          <div className="flex items-center justify-between border-b border-white/[0.05] px-5 py-3.5">
            <div>
              <h3 className="font-serif text-[16px] font-medium text-[#FAFAFA]">
                Storyline · Scenes &amp; Subscenes
              </h3>
              <p className="text-[11px] text-[#71717A]">
                {scenesList.length} {scenesList.length === 1 ? "scene" : "scenes"} in{" "}
                {chapter.title}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={addScene}
                className="inline-flex items-center gap-1 rounded-md border border-white/[0.06] bg-white/[0.035] px-2.5 py-1 text-xs font-medium text-[#A1A1AA] transition hover:border-white/[0.14] hover:text-[#FAFAFA]"
              >
                <Plus className="h-3 w-3" />
                Scene
              </button>
              {storyDraft && (
                <button
                  onClick={handleSaveStory}
                  disabled={savingStory}
                  className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.06] bg-white/[0.035] px-2.5 py-1 text-xs font-medium text-[#E4E4E7] transition hover:border-white/[0.14]"
                >
                  {storySavedToast ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Save className="h-3 w-3 text-[#71717A]" />
                  )}
                  {storySavedToast ? "Saved" : "Save"}
                </button>
              )}
            </div>
          </div>

          <div className="p-5">
            {!storyDraft ? (
              <div className="rounded-lg border border-dashed border-white/[0.08] bg-white/[0.02] px-5 py-12 text-center space-y-1.5">
                <p className="text-xs font-medium text-[#E4E4E7]">Storyline not structured yet</p>
                <p className="text-xs text-[#71717A]">
                  Click <strong className="text-[#D4D4D8]">Write Scenes &amp; Subscenes</strong>{" "}
                  above to turn your uploaded pages into a structured shot-by-shot storyline.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="space-y-1">
                  <label className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[#71717A]">
                    Chapter Synopsis
                  </label>
                  <textarea
                    rows={2}
                    value={storyDraft.storySummary}
                    onChange={(e) => setStoryDraft({ ...storyDraft, storySummary: e.target.value })}
                    className="w-full rounded-lg border border-white/[0.06] bg-white/[0.035] px-3 py-2 text-xs leading-relaxed text-[#F4F4F5] focus:border-sky-400/40 focus:outline-none"
                  />
                </div>

                {scenesList.length === 0 && (storyDraft.rhymes?.length || 0) > 0 && (
                  <div className="rounded-lg border border-sky-400/30 bg-sky-400/10 px-3.5 py-2.5 text-xs text-sky-300">
                    Found {storyDraft.rhymes.length} digitized rhyme stanzas. Click{" "}
                    <strong>Write Scenes &amp; Subscenes</strong> above to structure them into
                    Scenes &amp; Subscenes.
                  </div>
                )}

                {/* Scenes & Subscenes Timeline */}
                <div className="space-y-5">
                  {scenesList.map((scene, sIdx) => (
                    <div
                      key={scene.id}
                      className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-4 space-y-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 flex-1 min-w-0">
                          <span className="shrink-0 rounded bg-[#FAFAFA] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#09090B]">
                            Scene {String(scene.sceneNumber).padStart(2, "0")}
                          </span>
                          <input
                            type="text"
                            value={scene.title}
                            onChange={(e) => {
                              const next = [...scenesList];
                              next[sIdx] = { ...scene, title: e.target.value };
                              setStoryDraft({ ...storyDraft, scenes: next });
                            }}
                            className="flex-1 min-w-0 bg-transparent font-serif text-[15px] font-medium text-[#FAFAFA] focus:bg-[#121215] focus:px-2 focus:rounded focus:outline-none"
                          />
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => addSubscene(sIdx)}
                            className="inline-flex items-center gap-1 rounded-md border border-white/[0.06] bg-[#121215] px-2 py-1 text-[11px] font-medium text-[#A1A1AA] hover:border-white/[0.14] hover:text-[#FAFAFA]"
                          >
                            <Plus className="h-3 w-3" />
                            Subscene
                          </button>
                          <button
                            onClick={() => {
                              const next = scenesList
                                .filter((_, i) => i !== sIdx)
                                .map((sc, i) => ({ ...sc, sceneNumber: i + 1 }));
                              setStoryDraft({ ...storyDraft, scenes: next });
                            }}
                            className="rounded-md p-1 text-[#52525B] hover:text-rose-400"
                            title="Remove scene"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={scene.setting}
                          onChange={(e) => {
                            const next = [...scenesList];
                            next[sIdx] = { ...scene, setting: e.target.value };
                            setStoryDraft({ ...storyDraft, scenes: next });
                          }}
                          placeholder="Setting (e.g. Sunlit jungle clearing)"
                          className="rounded-md border border-white/[0.06] bg-[#121215] px-2.5 py-1.5 text-xs text-[#D4D4D8] placeholder:text-[#52525B] focus:border-sky-400/40 focus:outline-none"
                        />
                        <input
                          type="text"
                          value={scene.mood}
                          onChange={(e) => {
                            const next = [...scenesList];
                            next[sIdx] = { ...scene, mood: e.target.value };
                            setStoryDraft({ ...storyDraft, scenes: next });
                          }}
                          placeholder="Mood (e.g. Warm, playful)"
                          className="rounded-md border border-white/[0.06] bg-[#121215] px-2.5 py-1.5 text-xs text-[#D4D4D8] placeholder:text-[#52525B] focus:border-sky-400/40 focus:outline-none"
                        />
                      </div>

                      {/* Subscenes Rail */}
                      <div className="space-y-2.5 pl-3 border-l border-white/[0.08]">
                        {(scene.subscenes || []).map((sub, subIdx) => (
                          <div
                            key={sub.id}
                            className="rounded-lg bg-[#121215] p-3.5 space-y-2.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 flex-1 min-w-0">
                                <span className="shrink-0 rounded bg-sky-400/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-sky-400">
                                  {sub.code}
                                </span>
                                <input
                                  type="text"
                                  value={sub.title}
                                  onChange={(e) => {
                                    const next = [...scenesList];
                                    const subs = [...scene.subscenes];
                                    subs[subIdx] = { ...sub, title: e.target.value };
                                    next[sIdx] = { ...scene, subscenes: subs };
                                    setStoryDraft({ ...storyDraft, scenes: next });
                                  }}
                                  className="flex-1 min-w-0 bg-transparent text-xs font-semibold text-[#FAFAFA] focus:outline-none"
                                  placeholder="Subscene title"
                                />
                              </div>
                              <input
                                type="text"
                                value={sub.pageRef}
                                onChange={(e) => {
                                  const next = [...scenesList];
                                  const subs = [...scene.subscenes];
                                  subs[subIdx] = { ...sub, pageRef: e.target.value };
                                  next[sIdx] = { ...scene, subscenes: subs };
                                  setStoryDraft({ ...storyDraft, scenes: next });
                                }}
                                className="w-16 rounded border border-white/[0.06] bg-white/[0.035] px-1.5 py-0.5 font-mono text-[10px] text-[#71717A] text-center"
                                placeholder="Pg"
                              />
                              <button
                                onClick={() => {
                                  const next = [...scenesList];
                                  const subs = scene.subscenes.filter((_, i) => i !== subIdx);
                                  next[sIdx] = { ...scene, subscenes: subs };
                                  setStoryDraft({ ...storyDraft, scenes: next });
                                }}
                                className="rounded p-1 text-[#52525B] hover:text-rose-400"
                                title="Remove subscene"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>

                            <textarea
                              rows={2}
                              value={sub.storylineBeat}
                              onChange={(e) => {
                                const next = [...scenesList];
                                const subs = [...scene.subscenes];
                                subs[subIdx] = { ...sub, storylineBeat: e.target.value };
                                next[sIdx] = { ...scene, subscenes: subs };
                                setStoryDraft({ ...storyDraft, scenes: next });
                              }}
                              placeholder="Storyline beat..."
                              className="w-full rounded-md bg-white/[0.035] p-2 text-xs leading-relaxed text-[#E4E4E7] placeholder:text-[#52525B] focus:bg-white/[0.06] focus:outline-none"
                            />

                            <textarea
                              rows={2}
                              value={sub.rhymeLines}
                              onChange={(e) => {
                                const next = [...scenesList];
                                const subs = [...scene.subscenes];
                                subs[subIdx] = { ...sub, rhymeLines: e.target.value };
                                next[sIdx] = { ...scene, subscenes: subs };
                                setStoryDraft({ ...storyDraft, scenes: next });
                              }}
                              placeholder="Rhyme / narration lines..."
                              className="w-full rounded-md bg-white/[0.02] p-2 font-serif text-[13px] italic leading-relaxed text-[#D4D4D8] placeholder:text-[#52525B] focus:bg-white/[0.05] focus:outline-none"
                            />

                            <input
                              type="text"
                              value={sub.visualAction}
                              onChange={(e) => {
                                const next = [...scenesList];
                                const subs = [...scene.subscenes];
                                subs[subIdx] = { ...sub, visualAction: e.target.value };
                                next[sIdx] = { ...scene, subscenes: subs };
                                setStoryDraft({ ...storyDraft, scenes: next });
                              }}
                              placeholder="Visual cue / key action in illustration..."
                              className="w-full rounded-md border border-transparent bg-white/[0.035] px-2.5 py-1.5 text-[11px] text-[#A1A1AA] placeholder:text-[#52525B] focus:border-sky-400/40 focus:text-[#E4E4E7] focus:outline-none"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
