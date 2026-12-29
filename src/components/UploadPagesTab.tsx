"use client";

import { useRef, useState } from "react";
import { Upload, Trash2, ArrowRight, Loader2, Check, Maximize2, X } from "lucide-react";
import { BookProject, Chapter } from "@/lib/types";

interface UploadPagesTabProps {
  project: BookProject;
  chapter: Chapter;
  memberName: string;
  onProjectUpdated: (project: BookProject) => void;
  onNextStep: () => void;
}

export default function UploadPagesTab({
  project,
  chapter,
  memberName,
  onProjectUpdated,
  onNextStep,
}: UploadPagesTabProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingCaptions, setEditingCaptions] = useState<Record<string, string>>({});
  const [savedCaptionId, setSavedCaptionId] = useState<string | null>(null);
  const [zoomedPage, setZoomedPage] = useState<{ url: string; title: string } | null>(null);

  async function uploadFiles(fileList: FileList | File[]) {
    const files = Array.from(fileList).filter((f) => f.type.startsWith("image/"));
    if (files.length === 0) {
      setError("Please select image files (PNG, JPG, WebP).");
      return;
    }
    if (files.length > 10) {
      setError("Upload up to 10 pages per batch.");
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("uploadedBy", memberName || "Team Member");
      for (const f of files) {
        formData.append("files", f);
      }
      const res = await fetch(
        `/api/projects/${project.id}/chapters/${chapter.id}/upload`,
        { method: "POST", body: formData }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      onProjectUpdated(data.project);
    } catch (err: any) {
      setError(err?.message || "Upload failed");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function handleSaveCaption(pageId: string) {
    const caption = editingCaptions[pageId] ?? "";
    const res = await fetch(
      `/api/projects/${project.id}/chapters/${chapter.id}/pages/${pageId}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ caption }),
      }
    );
    const data = await res.json();
    if (res.ok && data.project) {
      onProjectUpdated(data.project);
      setSavedCaptionId(pageId);
      setTimeout(() => setSavedCaptionId(null), 1200);
    }
  }

  async function handleDeletePage(pageId: string) {
    const res = await fetch(
      `/api/projects/${project.id}/chapters/${chapter.id}/pages/${pageId}`,
      { method: "DELETE" }
    );
    const data = await res.json();
    if (res.ok && data.project) {
      onProjectUpdated(data.project);
    }
  }

  return (
    <div className="space-y-8">
      {/* Header Row */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#8A8278]">
            Step 01 · Source Material
          </p>
          <h2 className="font-serif text-2xl font-medium tracking-tight text-[#161412]">
            Reference Pages
          </h2>
          <p className="text-xs text-[#6E665D]">
            Upload illustrations and story spreads for <strong>{chapter.title}</strong> (up to 10
            images per batch, 25MB each).
          </p>
        </div>

        {chapter.referencePages.length > 0 && (
          <button
            onClick={onNextStep}
            className="inline-flex items-center gap-2 rounded-lg bg-[#161412] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#C84B28]"
          >
            Continue to Style &amp; Storyline
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Architectural Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer.files?.length) uploadFiles(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        className={`group cursor-pointer rounded-xl border border-dashed px-6 py-9 text-center transition ${
          dragging
            ? "border-[#C84B28] bg-[#C84B28]/5"
            : "border-[#CFC7BB] bg-white hover:border-[#161412]/50 hover:bg-[#FAF9F6]"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) uploadFiles(e.target.files);
          }}
        />
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-[#E5E0D8] bg-[#FAF9F6] text-[#161412] mb-3 transition group-hover:border-[#161412]">
          {uploading ? (
            <Loader2 className="h-4 w-4 animate-spin text-[#C84B28]" />
          ) : (
            <Upload className="h-4 w-4" />
          )}
        </div>
        <p className="text-sm font-medium text-[#161412]">
          {uploading ? "Uploading pages..." : "Drop book pages here, or click to browse"}
        </p>
        <p className="mt-1 text-xs text-[#8A8278]">
          PNG, JPG, WebP · Tagged as <span className="text-[#57514A] font-medium">{memberName}</span>
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Contact-Sheet Gallery */}
      {chapter.referencePages.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#8A8278]">
              Contact Sheet · {chapter.referencePages.length}{" "}
              {chapter.referencePages.length === 1 ? "Page" : "Pages"}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {chapter.referencePages.map((page) => {
              const captionVal =
                editingCaptions[page.id] !== undefined
                  ? editingCaptions[page.id]
                  : page.caption || "";
              return (
                <div
                  key={page.id}
                  className="group overflow-hidden rounded-xl border border-[#E5E0D8] bg-white transition hover:border-[#D4CDC2] flex flex-col"
                >
                  <div className="relative aspect-[4/3] bg-[#F2EFE9] overflow-hidden">
                    <img
                      src={page.url}
                      alt={page.originalName}
                      onClick={() =>
                        setZoomedPage({
                          url: page.url,
                          title: `Page ${String(page.pageNumber).padStart(2, "0")} — ${page.originalName}`,
                        })
                      }
                      className="h-full w-full cursor-zoom-in object-contain p-2 transition duration-300 group-hover:scale-[1.02]"
                    />
                    <span className="absolute left-2.5 top-2.5 rounded bg-[#161412]/85 px-2 py-0.5 font-mono text-[10px] font-medium text-white">
                      {String(page.pageNumber).padStart(2, "0")}
                    </span>
                    <div className="absolute right-2.5 top-2.5 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition">
                      <button
                        onClick={() =>
                          setZoomedPage({
                            url: page.url,
                            title: `Page ${String(page.pageNumber).padStart(2, "0")} — ${page.originalName}`,
                          })
                        }
                        className="rounded-md bg-white/95 p-1.5 text-[#57514A] shadow-xs hover:text-[#161412]"
                        title="Inspect page"
                      >
                        <Maximize2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeletePage(page.id)}
                        className="rounded-md bg-white/95 p-1.5 text-[#57514A] shadow-xs hover:bg-red-50 hover:text-red-600"
                        title="Remove page"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="p-3 space-y-2 border-t border-[#F0ECE4]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-medium text-[#161412]">
                        {page.originalName}
                      </span>
                      <span className="shrink-0 font-mono text-[10px] text-[#8A8278]">
                        {(page.size / (1024 * 1024)).toFixed(1)} MB
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={captionVal}
                        onChange={(e) =>
                          setEditingCaptions((prev) => ({
                            ...prev,
                            [page.id]: e.target.value,
                          }))
                        }
                        onBlur={() => {
                          if (captionVal !== (page.caption || "")) {
                            handleSaveCaption(page.id);
                          }
                        }}
                        placeholder="Add spread note..."
                        className="w-full rounded-md border border-transparent bg-[#FAF9F6] px-2 py-1 text-xs text-[#57514A] placeholder:text-[#A8A095] transition focus:border-[#E5E0D8] focus:bg-white focus:text-[#161412] focus:outline-none"
                      />
                      {savedCaptionId === page.id && (
                        <Check className="h-3.5 w-3.5 shrink-0 text-[#245E45]" />
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Lightbox */}
      {zoomedPage && (
        <div
          onClick={() => setZoomedPage(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#161412]/80 p-6 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[90vh] max-w-5xl overflow-hidden rounded-xl bg-[#161412] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 text-white">
              <span className="font-mono text-xs">{zoomedPage.title}</span>
              <button
                onClick={() => setZoomedPage(null)}
                className="rounded-md p-1 text-white/70 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={zoomedPage.url}
              alt={zoomedPage.title}
              className="max-h-[82vh] w-auto object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
