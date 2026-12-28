"use client";

import { useRef, useState } from "react";
import { Upload, Trash2, ArrowRight, ImagePlus, User, Loader2, Check } from "lucide-react";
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

  async function uploadFiles(fileList: FileList | File[]) {
    const files = Array.from(fileList).filter((f) => f.type.startsWith("image/"));
    if (files.length === 0) {
      setError("Please select image files (PNG, JPG, WebP).");
      return;
    }
    if (files.length > 10) {
      setError("Please upload up to 10 pages per batch.");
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
    <div className="space-y-6">
      {/* Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer.files?.length) {
            uploadFiles(e.dataTransfer.files);
          }
        }}
        onClick={() => inputRef.current?.click()}
        className={`cursor-pointer rounded-2xl border-2 border-dashed p-8 text-center transition ${
          dragging
            ? "border-[#D45530] bg-[#D45530]/6"
            : "border-[#D8CCBA] bg-white hover:border-[#D45530]/60 hover:bg-[#FAF7F2]/60"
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
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#D45530]/10 text-[#D45530] mb-3">
          {uploading ? (
            <Loader2 className="h-6 w-6 animate-spin" />
          ) : (
            <Upload className="h-6 w-6" />
          )}
        </div>
        <h3 className="font-serif text-lg font-semibold text-[#1E1A16]">
          {uploading
            ? "Uploading reference book pages..."
            : `Upload reference pages for ${chapter.title}`}
        </h3>
        <p className="mt-1 text-xs text-[#6E6256]">
          Drop up to 10 photos or scans of illustrations &amp; story pages (PNG, JPG, WebP — up to
          25MB each). Uploaded as <span className="font-semibold text-[#1E1A16]">{memberName}</span>.
        </p>
        <div className="mt-4">
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E1A16] px-4 py-2 text-xs font-semibold text-white">
            <ImagePlus className="h-3.5 w-3.5" />
            Choose Book Pages
          </span>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Uploaded Pages Grid */}
      {chapter.referencePages.length > 0 ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="font-serif text-base font-semibold text-[#1E1A16]">
                Reference Pages ({chapter.referencePages.length})
              </h4>
              <p className="text-xs text-[#7D7063]">
                These pages anchor both the 1-to-1 Art Style Bible and chapter rhyme digitization.
              </p>
            </div>
            <button
              onClick={onNextStep}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#D45530] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#BA4624]"
            >
              Next: Decode Style &amp; Digitize Rhymes
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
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
                  className="overflow-hidden rounded-2xl border border-[#E6DDD0] bg-white shadow-2xs flex flex-col"
                >
                  <div className="relative aspect-[4/3] bg-[#F5EFE6] overflow-hidden">
                    <img
                      src={page.url}
                      alt={page.originalName}
                      className="h-full w-full object-contain"
                    />
                    <span className="absolute left-2.5 top-2.5 rounded-lg bg-[#1E1A16]/85 px-2.5 py-1 font-mono text-[11px] font-semibold text-white">
                      Page {String(page.pageNumber).padStart(2, "0")}
                    </span>
                    <button
                      onClick={() => handleDeletePage(page.id)}
                      className="absolute right-2.5 top-2.5 rounded-lg bg-white/90 p-1.5 text-[#7D7063] shadow-xs hover:bg-red-50 hover:text-red-600"
                      title="Remove page"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="p-3.5 space-y-2.5 flex-1 flex flex-col justify-between">
                    <div className="space-y-1">
                      <div className="truncate text-xs font-semibold text-[#1E1A16]">
                        {page.originalName}
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-[#7D7063]">
                        <User className="h-3 w-3 text-[#D45530]" />
                        <span>{page.uploadedBy}</span>
                        <span>·</span>
                        <span>{(page.size / (1024 * 1024)).toFixed(2)} MB</span>
                      </div>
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
                        placeholder="Add page note (e.g. Opening spread)"
                        className="w-full rounded-lg border border-[#E6DDD0] bg-[#FAF7F2]/60 px-2.5 py-1.5 text-xs text-[#1E1A16] placeholder:text-[#A39688] focus:border-[#D45530] focus:bg-white focus:outline-none"
                      />
                      {savedCaptionId === page.id && (
                        <Check className="h-4 w-4 shrink-0 text-[#2B6E52]" />
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-[#E6DDD0] bg-white/60 p-8 text-center text-xs text-[#7D7063]">
          No reference pages uploaded for this chapter yet. Upload at least 1 illustration or story
          page above to start.
        </div>
      )}
    </div>
  );
}
