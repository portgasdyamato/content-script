"use client";

import { useState } from "react";
import {
  Sparkles,
  Loader2,
  Download,
  Maximize2,
  X,
  RefreshCw,
  Check,
  Image as ImageIcon,
  Lock,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { ASPECT_RATIOS, BookProject, Chapter, FrameBeat } from "@/lib/types";
import { resolvePromptTemplate } from "@/lib/prompts";

interface FramesGeneratorTabProps {
  project: BookProject;
  chapter: Chapter;
  memberName: string;
  imageModel: string;
  onProjectUpdated: (project: BookProject) => void;
  onOpenSettings: () => void;
}

export default function FramesGeneratorTab({
  project,
  chapter,
  memberName,
  imageModel,
  onProjectUpdated,
  onOpenSettings,
}: FramesGeneratorTabProps) {
  const [generatingIds, setGeneratingIds] = useState<Record<string, boolean>>({});
  const [batchRunning, setBatchRunning] = useState(false);
  const [batchProgress, setBatchProgress] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<{ url: string; title: string } | null>(null);
  const [expandedPromptIds, setExpandedPromptIds] = useState<Record<string, boolean>>({});
  const [selectedRefsByFrame, setSelectedRefsByFrame] = useState<Record<string, string[]>>({});
  const [aspectByFrame, setAspectByFrame] = useState<Record<string, string>>({});

  function getRefsForFrame(frame: FrameBeat): string[] {
    if (selectedRefsByFrame[frame.id]) return selectedRefsByFrame[frame.id];
    if (frame.referencePageIds?.length) return frame.referencePageIds;
    return chapter.referencePages.slice(0, 3).map((p) => p.id);
  }

  function toggleRefForFrame(frame: FrameBeat, pageId: string) {
    const current = getRefsForFrame(frame);
    const exists = current.includes(pageId);
    const next = exists ? current.filter((id) => id !== pageId) : [...current, pageId].slice(0, 4);
    setSelectedRefsByFrame((prev) => ({ ...prev, [frame.id]: next }));
  }

  async function generateSingleFrame(frame: FrameBeat) {
    setGeneratingIds((prev) => ({ ...prev, [frame.id]: true }));
    setError(null);
    try {
      const res = await fetch(
        `/api/projects/${project.id}/chapters/${chapter.id}/frames/${frame.id}/generate-image`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            authorName: memberName || "Team Member",
            aspectRatio: aspectByFrame[frame.id] || frame.aspectRatio || "16:9",
            referencePageIds: getRefsForFrame(frame),
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Frame generation failed");
      onProjectUpdated(data.project);
      return true;
    } catch (err: any) {
      setError(`Frame #${frame.index}: ${err?.message || "Generation failed"}`);
      return false;
    } finally {
      setGeneratingIds((prev) => ({ ...prev, [frame.id]: false }));
    }
  }

  async function handleGenerateAllMissing() {
    const targets = chapter.frames.filter((f) => f.generatedImages.length === 0);
    const list = targets.length > 0 ? targets : chapter.frames;
    if (list.length === 0) return;

    setBatchRunning(true);
    setError(null);
    for (let i = 0; i < list.length; i++) {
      const f = list[i];
      setBatchProgress(`Generating Frame #${f.index} (${i + 1} of ${list.length})...`);
      const ok = await generateSingleFrame(f);
      if (!ok) break;
    }
    setBatchProgress("");
    setBatchRunning(false);
  }

  async function setActiveVersion(frameId: string, imageId: string) {
    const nextFrames = chapter.frames.map((f) =>
      f.id === frameId ? { ...f, activeImageId: imageId } : f
    );
    const res = await fetch(`/api/projects/${project.id}/chapters/${chapter.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ frames: nextFrames }),
    });
    const data = await res.json();
    if (res.ok && data.project) {
      onProjectUpdated(data.project);
    }
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          <span>{error}</span>
          <button
            onClick={onOpenSettings}
            className="rounded-lg bg-red-600 px-3 py-1 font-semibold text-white hover:bg-red-700"
          >
            Check OpenRouter Settings
          </button>
        </div>
      )}

      {/* Top Studio Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6DDD0] bg-white p-4">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#1E1A16]">
            <Lock className="h-3.5 w-3.5 text-[#2B6E52]" />
            <span>1-to-1 Style-Preserving Frame Generator</span>
            <span className="rounded-md bg-[#FAF7F2] border border-[#E6DDD0] px-2 py-0.5 font-mono text-[10px] text-[#5D5247]">
              {imageModel}
            </span>
          </div>
          <p className="text-[11px] text-[#7D7063]">
            Every generation sends your selected reference book pages + Art Style Bible + resolved
            frame prompt directly to OpenRouter.
          </p>
        </div>

        <button
          onClick={handleGenerateAllMissing}
          disabled={batchRunning || chapter.frames.length === 0}
          className="inline-flex items-center gap-2 rounded-xl bg-[#2B6E52] px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-[#225841] disabled:opacity-50"
        >
          {batchRunning ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              {batchProgress || "Generating..."}
            </>
          ) : (
            <>
              <Sparkles className="h-3.5 w-3.5" />
              Generate All Missing Frames
            </>
          )}
        </button>
      </div>

      {chapter.frames.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D8CCBA] bg-white/70 p-12 text-center space-y-2">
          <ImageIcon className="mx-auto h-8 w-8 text-[#B0A291]" />
          <p className="font-serif text-base font-semibold text-[#1E1A16]">
            Generate your chapter prompts in Step 03 first
          </p>
          <p className="text-xs text-[#7D7063]">
            Once frame beats exist, you can render style-locked illustrations for every beat here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {chapter.frames.map((frame) => {
            const activeImg =
              frame.generatedImages.find((img) => img.id === frame.activeImageId) ||
              frame.generatedImages[0] ||
              null;
            const isGen = Boolean(generatingIds[frame.id]);
            const selectedRefs = getRefsForFrame(frame);
            const currentAspect = aspectByFrame[frame.id] || frame.aspectRatio || "16:9";
            const resolvedFramePrompt = resolvePromptTemplate(
              frame.framePromptTemplate,
              frame.placeholders
            );

            return (
              <div
                key={frame.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-[#E6DDD0] bg-white shadow-2xs"
              >
                {/* Frame Visual Canvas */}
                <div className="relative aspect-[16/10] bg-[#F5EFE6] flex items-center justify-center overflow-hidden border-b border-[#EFE7DB]">
                  {activeImg ? (
                    <>
                      <img
                        src={activeImg.url}
                        alt={frame.title}
                        className="h-full w-full object-contain"
                      />
                      <div className="absolute right-2.5 top-2.5 flex items-center gap-1.5">
                        <button
                          onClick={() =>
                            setLightbox({
                              url: activeImg.url,
                              title: `Frame #${frame.index}: ${frame.title}`,
                            })
                          }
                          className="rounded-lg bg-[#1E1A16]/80 p-1.5 text-white hover:bg-[#1E1A16]"
                          title="Fullscreen preview"
                        >
                          <Maximize2 className="h-3.5 w-3.5" />
                        </button>
                        <a
                          href={activeImg.url}
                          download={`frame-${String(frame.index).padStart(2, "0")}.png`}
                          className="rounded-lg bg-[#1E1A16]/80 p-1.5 text-white hover:bg-[#1E1A16]"
                          title="Download PNG"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </a>
                      </div>
                    </>
                  ) : (
                    <div className="p-6 text-center space-y-2">
                      <ImageIcon className="mx-auto h-8 w-8 text-[#C5B8A5]" />
                      <p className="text-xs font-medium text-[#7D7063]">
                        Not rendered yet — click Generate Frame below
                      </p>
                    </div>
                  )}

                  {isGen && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#1E1A16]/55 backdrop-blur-xs text-white">
                      <Loader2 className="h-7 w-7 animate-spin" />
                      <span className="text-xs font-semibold">
                        Rendering 1-to-1 style frame...
                      </span>
                    </div>
                  )}

                  <span className="absolute left-2.5 top-2.5 rounded-lg bg-[#1E1A16]/85 px-2.5 py-1 font-mono text-[11px] font-bold text-white">
                    Frame #{String(frame.index).padStart(2, "0")}
                  </span>
                </div>

                {/* Details & Controls */}
                <div className="p-4 space-y-3.5 flex-1 flex flex-col justify-between">
                  <div className="space-y-2.5">
                    <div>
                      <h4 className="font-serif text-base font-semibold text-[#1E1A16]">
                        {frame.title}
                      </h4>
                      {frame.rhymeLine && (
                        <p className="mt-0.5 font-serif text-xs italic text-[#6E6256]">
                          &ldquo;{frame.rhymeLine}&rdquo;
                        </p>
                      )}
                    </div>

                    {/* Reference Pages Style Lock Selector */}
                    {chapter.referencePages.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#7D7063]">
                          Style Reference Pages (up to 4 locked)
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {chapter.referencePages.map((pg) => {
                            const selected = selectedRefs.includes(pg.id);
                            return (
                              <button
                                key={pg.id}
                                type="button"
                                onClick={() => toggleRefForFrame(frame, pg.id)}
                                className={`relative h-11 w-11 overflow-hidden rounded-lg border-2 transition ${
                                  selected
                                    ? "border-[#2B6E52] ring-2 ring-[#2B6E52]/20"
                                    : "border-[#E6DDD0] opacity-55 hover:opacity-100"
                                }`}
                                title={`Page ${pg.pageNumber}: ${pg.originalName}`}
                              >
                                <img
                                  src={pg.url}
                                  alt={pg.originalName}
                                  className="h-full w-full object-cover"
                                />
                                {selected && (
                                  <span className="absolute bottom-0.5 right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#2B6E52] text-white">
                                    <Check className="h-2.5 w-2.5" />
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Version Switcher */}
                    {frame.generatedImages.length > 1 && (
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#7D7063]">
                          Versions:
                        </span>
                        {frame.generatedImages.map((img, i) => {
                          const vNum = frame.generatedImages.length - i;
                          const isActive = activeImg?.id === img.id;
                          return (
                            <button
                              key={img.id}
                              onClick={() => setActiveVersion(frame.id, img.id)}
                              className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold transition ${
                                isActive
                                  ? "bg-[#1E1A16] text-white"
                                  : "bg-[#FAF7F2] border border-[#E6DDD0] text-[#5D5247] hover:bg-[#EFE8DC]"
                              }`}
                            >
                              v{vNum}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Collapsible Prompt Preview */}
                    <div>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedPromptIds((prev) => ({
                            ...prev,
                            [frame.id]: !prev[frame.id],
                          }))
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#7D7063] hover:text-[#1E1A16]"
                      >
                        {expandedPromptIds[frame.id] ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                        {expandedPromptIds[frame.id]
                          ? "Hide resolved frame prompt"
                          : "Inspect resolved frame prompt"}
                      </button>
                      {expandedPromptIds[frame.id] && (
                        <p className="mt-1.5 rounded-lg border border-[#EFE7DB] bg-[#FAF7F2] p-2.5 text-[11px] leading-relaxed text-[#4A4036]">
                          {resolvedFramePrompt}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Action Footer */}
                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#F1EAE0]">
                    <select
                      value={currentAspect}
                      onChange={(e) =>
                        setAspectByFrame((prev) => ({ ...prev, [frame.id]: e.target.value }))
                      }
                      className="rounded-lg border border-[#DDD2C2] bg-[#FAF7F2] px-2.5 py-1.5 font-mono text-xs text-[#1E1A16]"
                    >
                      {ASPECT_RATIOS.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>

                    <button
                      onClick={() => generateSingleFrame(frame)}
                      disabled={isGen || batchRunning}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#D45530] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#BA4624] disabled:opacity-50"
                    >
                      {isGen ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : activeImg ? (
                        <RefreshCw className="h-3.5 w-3.5" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                      {activeImg ? "Regenerate Frame" : "Generate Frame (1-to-1)"}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Fullscreen Lightbox */}
      {lightbox && (
        <div
          onClick={() => setLightbox(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-6 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[90vh] max-w-5xl overflow-hidden rounded-2xl bg-[#1E1A16] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 text-white">
              <span className="font-serif text-sm font-semibold">{lightbox.title}</span>
              <button
                onClick={() => setLightbox(null)}
                className="rounded-lg p-1 text-white/70 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <img
              src={lightbox.url}
              alt={lightbox.title}
              className="max-h-[80vh] w-auto object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
