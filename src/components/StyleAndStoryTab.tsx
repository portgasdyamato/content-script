"use client";

import { useEffect, useState } from "react";
import {
  Palette,
  BookText,
  Sparkles,
  Loader2,
  Save,
  Plus,
  Trash2,
  ArrowRight,
  CheckCircle2,
  Users,
  Lock,
  Layers,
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

  const scenesList = storyDraft?.scenes || [];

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

      {/* Action Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6DDD0] bg-white p-4">
        <div className="text-xs text-[#5D5247]">
          Using <span className="font-semibold text-[#1E1A16]">{chapter.referencePages.length}</span>{" "}
          reference page{chapter.referencePages.length === 1 ? "" : "s"} in{" "}
          <span className="font-semibold text-[#1E1A16]">{chapter.title}</span>. Decode the
          1-to-1 Art Style Bible and structure the storyline into Scenes &amp; Subscenes.
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleDecodeStyle}
            disabled={decoding || chapter.referencePages.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E1A16] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#332C26] disabled:opacity-50"
          >
            {decoding ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Palette className="h-3.5 w-3.5 text-[#E88D67]" />
            )}
            {decoding ? "Decoding Style..." : styleDraft ? "Re-decode Style Bible" : "Decode Style Bible"}
          </button>
          <button
            onClick={handleDigitize}
            disabled={digitizing || chapter.referencePages.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#D45530] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#BA4624] disabled:opacity-50"
          >
            {digitizing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            {digitizing
              ? "Writing Scenes & Subscenes..."
              : scenesList.length > 0
              ? "Re-write Scenes & Subscenes"
              : "Write Storyline (Scenes & Subscenes)"}
          </button>
          {(styleDraft || storyDraft) && (
            <button
              onClick={onNextStep}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#2B6E52] bg-[#2B6E52]/10 px-3.5 py-2 text-xs font-semibold text-[#2B6E52] hover:bg-[#2B6E52]/15"
            >
              Next: Frame &amp; Scene Prompts
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Two-Column Split */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* LEFT: Art Style Bible */}
        <div className="rounded-2xl border border-[#E6DDD0] bg-white p-5 space-y-5">
          <div className="flex items-center justify-between border-b border-[#F1EAE0] pb-3.5">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#D45530]/10 text-[#D45530]">
                <Palette className="h-4 w-4" />
              </div>
              <div>
                <h3 className="font-serif text-base font-semibold text-[#1E1A16]">
                  1-to-1 Art Style Bible
                </h3>
                <p className="text-[11px] text-[#7D7063]">
                  Shared across all chapters of {project.title}
                </p>
              </div>
            </div>
            {styleDraft && (
              <button
                onClick={handleSaveStyle}
                disabled={savingStyle}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDD2C2] bg-[#FAF7F2] px-3 py-1.5 text-xs font-semibold text-[#1E1A16] hover:bg-[#EFE8DC]"
              >
                {styleSavedToast ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#2B6E52]" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                {styleSavedToast ? "Saved" : "Save Edits"}
              </button>
            )}
          </div>

          {!styleDraft ? (
            <div className="rounded-xl border border-dashed border-[#DDD2C2] bg-[#FAF7F2]/60 p-8 text-center space-y-2">
              <Palette className="mx-auto h-7 w-7 text-[#B0A291]" />
              <p className="text-sm font-medium text-[#4A4036]">No Art Style Bible decoded yet</p>
              <p className="text-xs text-[#7D7063]">
                Click <strong>Decode Style Bible</strong> above to extract palette swatches,
                linework, paper texture, characters, and your master style-lock prompt.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {styleDraft.colorPalette.length > 0 && (
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#7D7063] block mb-2">
                    Color Palette
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {styleDraft.colorPalette.map((swatch, idx) => (
                      <div
                        key={idx}
                        className="flex items-center gap-2 rounded-xl border border-[#EFE7DB] bg-[#FAF7F2]/60 p-2"
                      >
                        <div
                          className="h-8 w-8 shrink-0 rounded-lg border border-black/10 shadow-2xs"
                          style={{ backgroundColor: swatch.hex || "#CCC" }}
                        />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-[#1E1A16]">
                            {swatch.name}
                          </div>
                          <div className="font-mono text-[10px] text-[#7D7063]">{swatch.hex}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="rounded-xl border border-[#2B6E52]/25 bg-[#2B6E52]/5 p-3.5 space-y-1.5">
                <label className="flex items-center gap-1.5 text-xs font-semibold text-[#2B6E52]">
                  <Lock className="h-3.5 w-3.5" />
                  Master Style-Lock Directive (included in your Frame Prompts)
                </label>
                <textarea
                  rows={4}
                  value={styleDraft.styleLockPrompt}
                  onChange={(e) =>
                    setStyleDraft({ ...styleDraft, styleLockPrompt: e.target.value })
                  }
                  className="w-full rounded-lg border border-[#2B6E52]/20 bg-white p-2.5 text-xs leading-relaxed text-[#1E1A16] focus:border-[#2B6E52] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#7D7063] block mb-1">
                    Art Medium
                  </label>
                  <input
                    type="text"
                    value={styleDraft.artMedium}
                    onChange={(e) => setStyleDraft({ ...styleDraft, artMedium: e.target.value })}
                    className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF7F2]/50 px-3 py-2 text-xs text-[#1E1A16] focus:border-[#D45530] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#7D7063] block mb-1">
                    Linework &amp; Texture
                  </label>
                  <textarea
                    rows={2}
                    value={styleDraft.lineworkAndTexture}
                    onChange={(e) =>
                      setStyleDraft({ ...styleDraft, lineworkAndTexture: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF7F2]/50 px-3 py-2 text-xs text-[#1E1A16] focus:border-[#D45530] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#7D7063] block mb-1">
                    Lighting &amp; Mood
                  </label>
                  <textarea
                    rows={2}
                    value={styleDraft.lightingAndMood}
                    onChange={(e) =>
                      setStyleDraft({ ...styleDraft, lightingAndMood: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF7F2]/50 px-3 py-2 text-xs text-[#1E1A16] focus:border-[#D45530] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#7D7063] block mb-1">
                    Negative Constraints (Never Drift Into)
                  </label>
                  <input
                    type="text"
                    value={styleDraft.negativeConstraints}
                    onChange={(e) =>
                      setStyleDraft({ ...styleDraft, negativeConstraints: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF7F2]/50 px-3 py-2 text-xs text-[#1E1A16] focus:border-[#D45530] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {styleDraft.characters.length > 0 && (
                <div className="space-y-2">
                  <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#7D7063]">
                    <Users className="h-3.5 w-3.5" />
                    Decoded Character Sheets ({styleDraft.characters.length})
                  </label>
                  <div className="space-y-2">
                    {styleDraft.characters.map((ch, idx) => (
                      <div
                        key={ch.id || idx}
                        className="rounded-xl border border-[#EFE7DB] bg-[#FAF7F2]/60 p-3 space-y-1 text-xs"
                      >
                        <div className="font-semibold text-[#1E1A16]">{ch.name}</div>
                        <p className="text-[#5D5247]">{ch.visualDescription}</p>
                        {ch.clothing && (
                          <p className="text-[11px] text-[#7D7063]">
                            <strong>Clothing:</strong> {ch.clothing}
                          </p>
                        )}
                        {ch.distinctiveTraits && (
                          <p className="text-[11px] text-[#7D7063]">
                            <strong>Key Traits:</strong> {ch.distinctiveTraits}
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

        {/* RIGHT: Storyline Structured by Scenes & Subscenes */}
        <div className="rounded-2xl border border-[#E6DDD0] bg-white p-5 space-y-5">
          <div className="flex items-center justify-between border-b border-[#F1EAE0] pb-3.5">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#C98A2E]/15 text-[#9A6619]">
                <Layers className="h-4 w-4" />
              </div>
              <div>
                <h3 className="font-serif text-base font-semibold text-[#1E1A16]">
                  Storyline — Scenes &amp; Subscenes
                </h3>
                <p className="text-[11px] text-[#7D7063]">{chapter.title}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={addScene}
                className="inline-flex items-center gap-1 rounded-lg border border-[#DDD2C2] bg-white px-2.5 py-1.5 text-xs font-medium text-[#4A4036] hover:bg-[#FAF7F2]"
              >
                <Plus className="h-3.5 w-3.5" />
                Scene
              </button>
              {storyDraft && (
                <button
                  onClick={handleSaveStory}
                  disabled={savingStory}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDD2C2] bg-[#FAF7F2] px-3 py-1.5 text-xs font-semibold text-[#1E1A16] hover:bg-[#EFE8DC]"
                >
                  {storySavedToast ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#2B6E52]" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  {storySavedToast ? "Saved" : "Save Edits"}
                </button>
              )}
            </div>
          </div>

          {!storyDraft ? (
            <div className="rounded-xl border border-dashed border-[#DDD2C2] bg-[#FAF7F2]/60 p-8 text-center space-y-2">
              <BookText className="mx-auto h-7 w-7 text-[#B0A291]" />
              <p className="text-sm font-medium text-[#4A4036]">
                Chapter storyline not structured into scenes &amp; subscenes yet
              </p>
              <p className="text-xs text-[#7D7063]">
                Click <strong>Write Storyline (Scenes &amp; Subscenes)</strong> above to digitize
                the book pages into a structured scene-by-scene and subscene-by-subscene script.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#7D7063] block mb-1">
                  Chapter Story Summary
                </label>
                <textarea
                  rows={2}
                  value={storyDraft.storySummary}
                  onChange={(e) => setStoryDraft({ ...storyDraft, storySummary: e.target.value })}
                  className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF7F2]/50 px-3 py-2 text-xs text-[#1E1A16] focus:border-[#D45530] focus:bg-white focus:outline-none"
                />
              </div>

              {scenesList.length === 0 && (storyDraft.rhymes?.length || 0) > 0 && (
                <div className="rounded-xl border border-[#C98A2E]/30 bg-[#C98A2E]/8 p-3 text-xs text-[#7D5110]">
                  This chapter has {storyDraft.rhymes.length} legacy rhyme stanzas. Click{" "}
                  <strong>Write Storyline (Scenes &amp; Subscenes)</strong> above to organize them
                  into structured Scenes &amp; Subscenes!
                </div>
              )}

              {/* Scenes & Subscenes List */}
              <div className="space-y-4">
                {scenesList.map((scene, sIdx) => (
                  <div
                    key={scene.id}
                    className="rounded-2xl border border-[#E6DDD0] bg-[#FAF7F2]/70 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 flex-1">
                        <span className="rounded-lg bg-[#1E1A16] px-2.5 py-1 font-mono text-[11px] font-bold text-white">
                          Scene {scene.sceneNumber}
                        </span>
                        <input
                          type="text"
                          value={scene.title}
                          onChange={(e) => {
                            const next = [...scenesList];
                            next[sIdx] = { ...scene, title: e.target.value };
                            setStoryDraft({ ...storyDraft, scenes: next });
                          }}
                          className="flex-1 min-w-[160px] rounded-lg border border-transparent bg-transparent font-serif text-sm font-semibold text-[#1E1A16] focus:border-[#DDD2C2] focus:bg-white focus:px-2 focus:outline-none"
                        />
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => addSubscene(sIdx)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#DDD2C2] bg-white px-2 py-1 text-[11px] font-medium text-[#4A4036] hover:bg-[#F3EDE3]"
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
                          className="rounded p-1 text-[#9C8E7E] hover:text-red-600"
                          title="Delete scene"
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
                        className="rounded-lg border border-[#E6DDD0] bg-white px-2.5 py-1.5 text-[11px] text-[#4A4036]"
                      />
                      <input
                        type="text"
                        value={scene.mood}
                        onChange={(e) => {
                          const next = [...scenesList];
                          next[sIdx] = { ...scene, mood: e.target.value };
                          setStoryDraft({ ...storyDraft, scenes: next });
                        }}
                        placeholder="Mood (e.g. Warm, joyful, curious)"
                        className="rounded-lg border border-[#E6DDD0] bg-white px-2.5 py-1.5 text-[11px] text-[#4A4036]"
                      />
                    </div>

                    {/* Subscenes */}
                    <div className="space-y-2.5 pl-2 border-l-2 border-[#D45530]/35">
                      {(scene.subscenes || []).map((sub, subIdx) => (
                        <div
                          key={sub.id}
                          className="rounded-xl border border-[#E6DDD0] bg-white p-3 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 flex-1">
                              <span className="rounded-md bg-[#D45530]/12 px-2 py-0.5 font-mono text-[10px] font-bold text-[#B34020]">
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
                                className="flex-1 text-xs font-semibold text-[#1E1A16] focus:outline-none"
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
                              className="w-20 rounded border border-[#EFE7DB] bg-[#FAF7F2] px-1.5 py-0.5 text-[10px] text-[#7D7063]"
                              placeholder="Page ref"
                            />
                            <button
                              onClick={() => {
                                const next = [...scenesList];
                                const subs = scene.subscenes.filter((_, i) => i !== subIdx);
                                next[sIdx] = { ...scene, subscenes: subs };
                                setStoryDraft({ ...storyDraft, scenes: next });
                              }}
                              className="rounded p-1 text-[#9C8E7E] hover:text-red-600"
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
                            placeholder="Storyline beat for this subscene..."
                            className="w-full rounded-lg border border-[#EFE7DB] bg-[#FAF7F2]/50 p-2 text-xs text-[#1E1A16] focus:border-[#D45530] focus:bg-white focus:outline-none"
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
                            placeholder="Rhyme / narration lines for this subscene..."
                            className="w-full rounded-lg border border-[#EFE7DB] bg-white p-2 font-serif text-xs italic text-[#3E362E] focus:border-[#D45530] focus:outline-none"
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
                            placeholder="Visual action / key illustration cue..."
                            className="w-full rounded-lg border border-[#EFE7DB] bg-[#FAF7F2]/40 px-2.5 py-1.5 text-[11px] text-[#5D5247]"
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
      </div>
    </div>
  );
}
