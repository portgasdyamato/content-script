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
} from "lucide-react";
import { BookProject, Chapter, DigitizedContent, StyleBible } from "@/lib/types";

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
      if (!res.ok) throw new Error(data.error || "Digitization failed");
      onProjectUpdated(data.project);
    } catch (err: any) {
      setError(err?.message || "Digitization failed");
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

  function addManualStanza() {
    const base: DigitizedContent = storyDraft || {
      storySummary: "",
      fullText: "",
      rhymes: [],
      digitizedAt: new Date().toISOString(),
      digitizedBy: memberName,
    };
    const nextNum = base.rhymes.length + 1;
    setStoryDraft({
      ...base,
      rhymes: [
        ...base.rhymes,
        {
          id: crypto.randomUUID(),
          stanzaNumber: nextNum,
          text: "",
          rhymeScheme: "AABB",
          rhythmNotes: "",
          visualCue: "",
          pageRef: `Page ${nextNum}`,
        },
      ],
    });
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

      {/* Action Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6DDD0] bg-white p-4">
        <div className="text-xs text-[#5D5247]">
          Using <span className="font-semibold text-[#1E1A16]">{chapter.referencePages.length}</span>{" "}
          reference page{chapter.referencePages.length === 1 ? "" : "s"} in{" "}
          <span className="font-semibold text-[#1E1A16]">{chapter.title}</span>. Decode the
          book&apos;s 1-to-1 Art Style Bible and digitize the chapter&apos;s rhymes.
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
              ? "Digitizing Rhymes..."
              : storyDraft
              ? "Re-digitize Story & Rhymes"
              : "Digitize Story & Rhymes"}
          </button>
          {(styleDraft || storyDraft) && (
            <button
              onClick={onNextStep}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#2B6E52] bg-[#2B6E52]/10 px-3.5 py-2 text-xs font-semibold text-[#2B6E52] hover:bg-[#2B6E52]/15"
            >
              Next: Prompts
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
              {/* Color Palette */}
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

              {/* Master Style Lock */}
              <div className="rounded-xl border border-[#2B6E52]/25 bg-[#2B6E52]/5 p-3.5 space-y-1.5">
                <label className="flex items-center gap-1.5 text-xs font-semibold text-[#2B6E52]">
                  <Lock className="h-3.5 w-3.5" />
                  Master Style-Lock Directive (injected into every generated frame)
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

              {/* Medium & Linework */}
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

              {/* Characters */}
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

        {/* RIGHT: Digitized Storyline & Rhymes */}
        <div className="rounded-2xl border border-[#E6DDD0] bg-white p-5 space-y-5">
          <div className="flex items-center justify-between border-b border-[#F1EAE0] pb-3.5">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#C98A2E]/15 text-[#9A6619]">
                <BookText className="h-4 w-4" />
              </div>
              <div>
                <h3 className="font-serif text-base font-semibold text-[#1E1A16]">
                  Digitized Storyline &amp; Rhymes
                </h3>
                <p className="text-[11px] text-[#7D7063]">{chapter.title}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={addManualStanza}
                className="inline-flex items-center gap-1 rounded-lg border border-[#DDD2C2] bg-white px-2.5 py-1.5 text-xs font-medium text-[#4A4036] hover:bg-[#FAF7F2]"
              >
                <Plus className="h-3.5 w-3.5" />
                Stanza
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
                Chapter storyline &amp; rhymes not digitized yet
              </p>
              <p className="text-xs text-[#7D7063]">
                Click <strong>Digitize Story &amp; Rhymes</strong> above to OCR the book pages into
                structured stanzas, rhythm notes, and visual cues — or add stanzas manually.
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

              {/* Stanzas */}
              <div className="space-y-3">
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#7D7063] block">
                  Rhyme Stanzas &amp; Story Beats ({storyDraft.rhymes.length})
                </label>
                {storyDraft.rhymes.map((stanza, idx) => (
                  <div
                    key={stanza.id}
                    className="rounded-xl border border-[#EFE7DB] bg-[#FAF7F2]/60 p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded-md bg-[#1E1A16] px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                          Stanza {idx + 1}
                        </span>
                        <input
                          type="text"
                          value={stanza.pageRef}
                          onChange={(e) => {
                            const next = [...storyDraft.rhymes];
                            next[idx] = { ...stanza, pageRef: e.target.value };
                            setStoryDraft({ ...storyDraft, rhymes: next });
                          }}
                          className="w-24 rounded-md border border-[#E6DDD0] bg-white px-2 py-0.5 text-[11px] text-[#5D5247]"
                          placeholder="Page ref"
                        />
                        <input
                          type="text"
                          value={stanza.rhymeScheme}
                          onChange={(e) => {
                            const next = [...storyDraft.rhymes];
                            next[idx] = { ...stanza, rhymeScheme: e.target.value };
                            setStoryDraft({ ...storyDraft, rhymes: next });
                          }}
                          className="w-24 rounded-md border border-[#E6DDD0] bg-white px-2 py-0.5 text-[11px] font-mono text-[#7D7063]"
                          placeholder="AABB"
                        />
                      </div>
                      <button
                        onClick={() => {
                          const next = storyDraft.rhymes.filter((_, i) => i !== idx);
                          setStoryDraft({ ...storyDraft, rhymes: next });
                        }}
                        className="rounded p-1 text-[#9C8E7E] hover:text-red-600"
                        title="Remove stanza"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <textarea
                      rows={3}
                      value={stanza.text}
                      onChange={(e) => {
                        const next = [...storyDraft.rhymes];
                        next[idx] = { ...stanza, text: e.target.value };
                        setStoryDraft({ ...storyDraft, rhymes: next });
                      }}
                      placeholder="Enter rhyme lines..."
                      className="w-full rounded-lg border border-[#E6DDD0] bg-white p-2.5 font-serif text-sm leading-relaxed text-[#1E1A16] focus:border-[#D45530] focus:outline-none"
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={stanza.rhythmNotes}
                        onChange={(e) => {
                          const next = [...storyDraft.rhymes];
                          next[idx] = { ...stanza, rhythmNotes: e.target.value };
                          setStoryDraft({ ...storyDraft, rhymes: next });
                        }}
                        placeholder="Rhythm / narration pacing note..."
                        className="rounded-lg border border-[#E6DDD0] bg-white px-2.5 py-1.5 text-[11px] text-[#5D5247]"
                      />
                      <input
                        type="text"
                        value={stanza.visualCue}
                        onChange={(e) => {
                          const next = [...storyDraft.rhymes];
                          next[idx] = { ...stanza, visualCue: e.target.value };
                          setStoryDraft({ ...storyDraft, rhymes: next });
                        }}
                        placeholder="Illustration visual cue..."
                        className="rounded-lg border border-[#E6DDD0] bg-white px-2.5 py-1.5 text-[11px] text-[#5D5247]"
                      />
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
