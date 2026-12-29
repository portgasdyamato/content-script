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
          <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#8A8278]">
            Step 02 · Visual DNA &amp; Script Architecture
          </p>
          <h2 className="font-serif text-2xl font-medium tracking-tight text-[#161412]">
            Style Bible &amp; Storyline
          </h2>
          <p className="text-xs text-[#6E665D]">
            Decode the book&apos;s 1-to-1 illustration style and organize{" "}
            <strong>{chapter.title}</strong> into Scenes &amp; Subscenes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleDecodeStyle}
            disabled={decoding || chapter.referencePages.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E0D8] bg-white px-3.5 py-2 text-xs font-medium text-[#161412] transition hover:border-[#161412] disabled:opacity-45"
          >
            {decoding ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#C84B28]" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5 text-[#8A8278]" />
            )}
            {decoding ? "Decoding Style..." : styleDraft ? "Re-decode Style" : "Decode Style Bible"}
          </button>

          <button
            onClick={handleDigitize}
            disabled={digitizing || chapter.referencePages.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#C84B28] px-3.5 py-2 text-xs font-medium text-white transition hover:bg-[#AE3E1F] disabled:opacity-45"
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
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#161412] px-3.5 py-2 text-xs font-medium text-white transition hover:bg-[#2F2B27]"
            >
              Prompts
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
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

      {/* Split Workspace */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        {/* LEFT (5 cols): 1-to-1 Art Style Bible */}
        <section className="xl:col-span-5 rounded-xl border border-[#E5E0D8] bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#EFECE6] px-5 py-3.5">
            <div>
              <h3 className="font-serif text-[16px] font-medium text-[#161412]">
                Art Style Bible
              </h3>
              <p className="text-[11px] text-[#8A8278]">Shared 1-to-1 across {project.title}</p>
            </div>
            {styleDraft && (
              <button
                onClick={handleSaveStyle}
                disabled={savingStyle}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E0D8] bg-[#FAF9F6] px-2.5 py-1 text-xs font-medium text-[#161412] transition hover:border-[#161412]"
              >
                {styleSavedToast ? (
                  <Check className="h-3.5 w-3.5 text-[#245E45]" />
                ) : (
                  <Save className="h-3 w-3 text-[#8A8278]" />
                )}
                {styleSavedToast ? "Saved" : "Save"}
              </button>
            )}
          </div>

          <div className="p-5">
            {!styleDraft ? (
              <div className="rounded-lg border border-dashed border-[#DDD6CA] bg-[#FAF9F6] px-5 py-10 text-center space-y-1.5">
                <p className="text-xs font-medium text-[#161412]">No Style Bible yet</p>
                <p className="text-xs text-[#8A8278]">
                  Click <strong>Decode Style Bible</strong> above to extract exact colors, medium,
                  linework, and characters.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                {/* Architectural Color Strip */}
                {styleDraft.colorPalette.length > 0 && (
                  <div className="space-y-2">
                    <label className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[#8A8278]">
                      Color Palette (click to copy)
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {styleDraft.colorPalette.map((swatch, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => copyHex(swatch.hex)}
                          className="flex items-center gap-2.5 rounded-lg border border-[#EFECE6] bg-[#FAF9F6] p-2 text-left transition hover:border-[#D4CDC2] hover:bg-white"
                        >
                          <span
                            className="h-7 w-7 shrink-0 rounded-md border border-black/10"
                            style={{ backgroundColor: swatch.hex || "#CCC" }}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-xs font-medium text-[#161412]">
                              {swatch.name}
                            </div>
                            <div className="flex items-center gap-1 font-mono text-[10px] text-[#8A8278]">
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
                <div className="space-y-1.5 rounded-lg border border-[#245E45]/20 bg-[#245E45]/[0.04] p-3.5">
                  <label className="block font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#245E45]">
                    Master Style-Lock Directive
                  </label>
                  <textarea
                    rows={4}
                    value={styleDraft.styleLockPrompt}
                    onChange={(e) =>
                      setStyleDraft({ ...styleDraft, styleLockPrompt: e.target.value })
                    }
                    className="w-full rounded-md border border-[#245E45]/15 bg-white p-2.5 text-xs leading-relaxed text-[#161412] focus:border-[#245E45] focus:outline-none"
                  />
                </div>

                {/* Medium, Linework, Lighting, Constraints */}
                <div className="space-y-3">
                  {[
                    { key: "artMedium" as const, label: "Art Medium", rows: 1 },
                    { key: "lineworkAndTexture" as const, label: "Linework & Texture", rows: 2 },
                    { key: "lightingAndMood" as const, label: "Lighting & Mood", rows: 2 },
                    { key: "negativeConstraints" as const, label: "Avoid / Constraints", rows: 2 },
                  ].map((field) => (
                    <div key={field.key} className="space-y-1">
                      <label className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[#8A8278]">
                        {field.label}
                      </label>
                      {field.rows === 1 ? (
                        <input
                          type="text"
                          value={styleDraft[field.key]}
                          onChange={(e) =>
                            setStyleDraft({ ...styleDraft, [field.key]: e.target.value })
                          }
                          className="w-full rounded-lg border border-[#E5E0D8] bg-[#FAF9F6] px-3 py-2 text-xs text-[#161412] focus:border-[#161412] focus:bg-white focus:outline-none"
                        />
                      ) : (
                        <textarea
                          rows={field.rows}
                          value={styleDraft[field.key]}
                          onChange={(e) =>
                            setStyleDraft({ ...styleDraft, [field.key]: e.target.value })
                          }
                          className="w-full rounded-lg border border-[#E5E0D8] bg-[#FAF9F6] px-3 py-2 text-xs leading-relaxed text-[#161412] focus:border-[#161412] focus:bg-white focus:outline-none"
                        />
                      )}
                    </div>
                  ))}
                </div>

                {/* Characters */}
                {styleDraft.characters.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-[#F0ECE4]">
                    <label className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[#8A8278]">
                      Character Sheets ({styleDraft.characters.length})
                    </label>
                    <div className="space-y-2">
                      {styleDraft.characters.map((ch, idx) => (
                        <div
                          key={ch.id || idx}
                          className="rounded-lg border border-[#EFECE6] bg-[#FAF9F6] p-3 space-y-1 text-xs"
                        >
                          <div className="font-semibold text-[#161412]">{ch.name}</div>
                          <p className="leading-relaxed text-[#57514A]">{ch.visualDescription}</p>
                          {ch.clothing && (
                            <p className="text-[11px] text-[#7A7268]">
                              <span className="font-medium text-[#57514A]">Attire:</span>{" "}
                              {ch.clothing}
                            </p>
                          )}
                          {ch.distinctiveTraits && (
                            <p className="text-[11px] text-[#7A7268]">
                              <span className="font-medium text-[#57514A]">Anchors:</span>{" "}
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
        <section className="xl:col-span-7 rounded-xl border border-[#E5E0D8] bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#EFECE6] px-5 py-3.5">
            <div>
              <h3 className="font-serif text-[16px] font-medium text-[#161412]">
                Storyline · Scenes &amp; Subscenes
              </h3>
              <p className="text-[11px] text-[#8A8278]">
                {scenesList.length} {scenesList.length === 1 ? "scene" : "scenes"} in{" "}
                {chapter.title}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={addScene}
                className="inline-flex items-center gap-1 rounded-md border border-[#E5E0D8] bg-white px-2.5 py-1 text-xs font-medium text-[#57514A] transition hover:border-[#161412] hover:text-[#161412]"
              >
                <Plus className="h-3 w-3" />
                Scene
              </button>
              {storyDraft && (
                <button
                  onClick={handleSaveStory}
                  disabled={savingStory}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E0D8] bg-[#FAF9F6] px-2.5 py-1 text-xs font-medium text-[#161412] transition hover:border-[#161412]"
                >
                  {storySavedToast ? (
                    <Check className="h-3.5 w-3.5 text-[#245E45]" />
                  ) : (
                    <Save className="h-3 w-3 text-[#8A8278]" />
                  )}
                  {storySavedToast ? "Saved" : "Save"}
                </button>
              )}
            </div>
          </div>

          <div className="p-5">
            {!storyDraft ? (
              <div className="rounded-lg border border-dashed border-[#DDD6CA] bg-[#FAF9F6] px-5 py-12 text-center space-y-1.5">
                <p className="text-xs font-medium text-[#161412]">
                  Storyline not structured yet
                </p>
                <p className="text-xs text-[#8A8278]">
                  Click <strong>Write Scenes &amp; Subscenes</strong> above to turn your uploaded
                  pages into a structured shot-by-shot storyline.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="space-y-1">
                  <label className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[#8A8278]">
                    Chapter Synopsis
                  </label>
                  <textarea
                    rows={2}
                    value={storyDraft.storySummary}
                    onChange={(e) => setStoryDraft({ ...storyDraft, storySummary: e.target.value })}
                    className="w-full rounded-lg border border-[#E5E0D8] bg-[#FAF9F6] px-3 py-2 text-xs leading-relaxed text-[#161412] focus:border-[#161412] focus:bg-white focus:outline-none"
                  />
                </div>

                {scenesList.length === 0 && (storyDraft.rhymes?.length || 0) > 0 && (
                  <div className="rounded-lg border border-[#C84B28]/25 bg-[#C84B28]/5 px-3.5 py-2.5 text-xs text-[#8F3319]">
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
                      className="rounded-xl border border-[#E5E0D8] bg-[#FAF9F6]/80 p-4 space-y-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 flex-1 min-w-0">
                          <span className="shrink-0 rounded bg-[#161412] px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-white">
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
                            className="flex-1 min-w-0 bg-transparent font-serif text-[15px] font-medium text-[#161412] focus:bg-white focus:px-2 focus:rounded focus:outline-none"
                          />
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => addSubscene(sIdx)}
                            className="inline-flex items-center gap-1 rounded-md border border-[#E5E0D8] bg-white px-2 py-1 text-[11px] font-medium text-[#57514A] hover:border-[#161412] hover:text-[#161412]"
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
                            className="rounded-md p-1 text-[#A8A095] hover:text-red-600"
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
                          className="rounded-md border border-[#E5E0D8] bg-white px-2.5 py-1.5 text-xs text-[#57514A] focus:border-[#161412] focus:text-[#161412] focus:outline-none"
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
                          className="rounded-md border border-[#E5E0D8] bg-white px-2.5 py-1.5 text-xs text-[#57514A] focus:border-[#161412] focus:text-[#161412] focus:outline-none"
                        />
                      </div>

                      {/* Subscenes Rail */}
                      <div className="space-y-2.5 pl-3 border-l border-[#D4CDC2]">
                        {(scene.subscenes || []).map((sub, subIdx) => (
                          <div
                            key={sub.id}
                            className="rounded-lg border border-[#E5E0D8] bg-white p-3.5 space-y-2.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 flex-1 min-w-0">
                                <span className="shrink-0 rounded bg-[#C84B28]/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#C84B28]">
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
                                  className="flex-1 min-w-0 text-xs font-semibold text-[#161412] focus:outline-none"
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
                                className="w-16 rounded border border-[#EFECE6] bg-[#FAF9F6] px-1.5 py-0.5 font-mono text-[10px] text-[#8A8278] text-center"
                                placeholder="Pg"
                              />
                              <button
                                onClick={() => {
                                  const next = [...scenesList];
                                  const subs = scene.subscenes.filter((_, i) => i !== subIdx);
                                  next[sIdx] = { ...scene, subscenes: subs };
                                  setStoryDraft({ ...storyDraft, scenes: next });
                                }}
                                className="rounded p-1 text-[#A8A095] hover:text-red-600"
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
                              className="w-full rounded-md border border-[#EFECE6] bg-[#FAF9F6]/70 p-2 text-xs leading-relaxed text-[#161412] focus:border-[#161412] focus:bg-white focus:outline-none"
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
                              className="w-full rounded-md border border-[#EFECE6] bg-white p-2 font-serif text-[13px] italic leading-relaxed text-[#3E3731] focus:border-[#161412] focus:outline-none"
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
                              className="w-full rounded-md border border-transparent bg-[#FAF9F6] px-2.5 py-1.5 text-[11px] text-[#57514A] focus:border-[#E5E0D8] focus:bg-white focus:outline-none"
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
