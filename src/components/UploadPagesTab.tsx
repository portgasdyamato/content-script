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
  const [uploadProgress, setUploadProgress] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [editingCaptions, setEditingCaptions] = useState<Record<string, string>>({});
  const [savedCaptionId, setSavedCaptionId] = useState<string | null>(null);
  const [zoomedPage, setZoomedPage] = useState<{ url: string; title: string } | null>(null);

  async function compressImageIfNeeded(file: File): Promise<File> {
    // Keep every single upload safely below Vercel's 4.5MB serverless body limit
    if (file.size <= 1.8 * 1024 * 1024) return file;
    return new Promise((resolve) => {
      const img = new Image();
      const objectUrl = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(objectUrl);
        const maxDim = 1800;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(file);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          (blob) => {
            if (!blob) return resolve(file);
            const nextName = file.name.replace(/\.[^.]+$/, "") + ".jpg";
            resolve(new File([blob], nextName, { type: "image/jpeg" }));
          },
          "image/jpeg",
          0.85
        );
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        resolve(file);
      };
      img.src = objectUrl;
    });
  }

  function isHeicFile(file: File): boolean {
    const t = (file.type || "").toLowerCase();
    return t === "image/heic" || t === "image/heif" || /\.(heic|heif)$/i.test(file.name || "");
  }

  async function convertHeicIfNeeded(file: File): Promise<File> {
    if (!isHeicFile(file)) return file;
    const mod = await import("heic2any");
    const heic2any = (mod.default || mod) as (opts: {
      blob: Blob;
      toType: string;
      quality?: number;
    }) => Promise<Blob | Blob[]>;
    const converted = await heic2any({
      blob: file,
      toType: "image/jpeg",
      quality: 0.9,
    });
    const outBlob = Array.isArray(converted) ? converted[0] : converted;
    const nextName = file.name.replace(/\.(heic|heif)$/i, "") + ".jpg";
    return new File([outBlob], nextName, { type: "image/jpeg" });
  }

  function isSupportedImageFile(file: File): boolean {
    if (file.type && file.type.toLowerCase().startsWith("image/")) return true;
    return /\.(png|jpe?g|webp|gif|bmp|avif|jfif|heic|heif)$/i.test(file.name || "");
  }

  async function uploadFiles(fileList: FileList | File[]) {
    const files = Array.from(fileList).filter(isSupportedImageFile);
    if (files.length === 0) {
      setError("Please select image files (PNG, JPG, JPEG, HEIC, HEIF, WebP).");
      return;
    }
    if (files.length > 10) {
      setError("Upload up to 10 pages per batch.");
      return;
    }
    setUploading(true);
    setError(null);
    try {
      for (let i = 0; i < files.length; i++) {
        let currentFile = files[i];
        if (isHeicFile(currentFile)) {
          setUploadProgress(`Converting HEIC page ${i + 1} of ${files.length}...`);
          currentFile = await convertHeicIfNeeded(currentFile);
        }
        setUploadProgress(`Uploading page ${i + 1} of ${files.length}...`);
        const prepared = await compressImageIfNeeded(currentFile);
        const formData = new FormData();
        formData.append("uploadedBy", memberName || "Team Member");
        formData.append("files", prepared);

        const res = await fetch(
          `/api/projects/${project.id}/chapters/${chapter.id}/upload`,
          { method: "POST", body: formData }
        );
        const text = await res.text();
        let data: any;
        try {
          data = JSON.parse(text);
        } catch {
          throw new Error(
            res.status === 413
              ? `"${files[i].name}" is too large for upload.`
              : `Upload failed (${res.status}): ${text.slice(0, 120)}`
          );
        }
        if (!res.ok) throw new Error(data.error || "Upload failed");
        onProjectUpdated(data.project);
      }
    } catch (err: any) {
      setError(err?.message || "Upload failed");
    } finally {
      setUploading(false);
      setUploadProgress("");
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
          <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#71717A]">
            Step 01 · Source Material
          </p>
          <h2 className="font-serif text-2xl font-medium tracking-tight text-[#FAFAFA]">
            Reference Pages
          </h2>
          <p className="text-xs text-[#8E8E98]">
            Upload illustrations and story spreads for{" "}
            <strong className="text-[#E4E4E7]">{chapter.title}</strong> (up to 10 images per batch,
            25MB each).
          </p>
        </div>

        {chapter.referencePages.length > 0 && (
          <button
            onClick={onNextStep}
            className="inline-flex items-center gap-2 rounded-lg bg-[#FAFAFA] px-4 py-2 text-xs font-semibold text-[#09090B] transition hover:bg-[#E4E4E7]"
          >
            Continue to Style &amp; Storyline
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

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
          if (e.dataTransfer.files?.length) uploadFiles(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        className={`group cursor-pointer rounded-xl border border-dashed px-6 py-9 text-center transition ${
          dragging
            ? "border-sky-400 bg-sky-400/5"
            : "border-white/[0.08] bg-[#121215] hover:border-white/[0.16] hover:bg-white/[0.04]"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".png,.jpg,.jpeg,.heic,.heif,.webp,.gif,image/png,image/jpeg,image/heic,image/heif,image/webp,image/gif"
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) uploadFiles(e.target.files);
          }}
        />
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.06] bg-white/[0.035] text-[#F4F4F5] mb-3 transition group-hover:border-white/[0.18]">
          {uploading ? (
            <Loader2 className="h-4 w-4 animate-spin text-sky-400" />
          ) : (
            <Upload className="h-4 w-4" />
          )}
        </div>
        <p className="text-sm font-medium text-[#FAFAFA]">
          {uploading ? uploadProgress || "Uploading pages..." : "Drop book pages here, or click to browse"}
        </p>
        <p className="mt-1 text-xs text-[#71717A]">
          PNG, JPG, JPEG, HEIC, HEIF, WebP · Tagged as{" "}
          <span className="text-[#A1A1AA] font-medium">{memberName}</span>
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* Contact-Sheet Gallery */}
      {chapter.referencePages.length > 0 && (
        <div className="space-y-3">
          <span className="block font-mono text-[11px] uppercase tracking-[0.12em] text-[#71717A]">
            Contact Sheet · {chapter.referencePages.length}{" "}
            {chapter.referencePages.length === 1 ? "Page" : "Pages"}
          </span>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {chapter.referencePages.map((page) => {
              const captionVal =
                editingCaptions[page.id] !== undefined
                  ? editingCaptions[page.id]
                  : page.caption || "";
              return (
                <div
                  key={page.id}
                  className="group overflow-hidden rounded-xl border border-white/[0.06] bg-[#121215] transition hover:border-white/[0.14] flex flex-col"
                >
                  <div className="relative aspect-[4/3] bg-[#0B0B0E] overflow-hidden">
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
                    <span className="absolute left-2.5 top-2.5 rounded bg-black/80 border border-white/10 px-2 py-0.5 font-mono text-[10px] font-medium text-[#F4F4F5]">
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
                        className="rounded-md bg-white/[0.035]/95 border border-white/[0.08] p-1.5 text-[#A1A1AA] hover:text-[#FAFAFA]"
                        title="Inspect page"
                      >
                        <Maximize2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeletePage(page.id)}
                        className="rounded-md bg-white/[0.035]/95 border border-white/[0.08] p-1.5 text-[#A1A1AA] hover:border-rose-500/40 hover:bg-rose-500/15 hover:text-rose-400"
                        title="Remove page"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="p-3 space-y-2 border-t border-white/[0.05]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-medium text-[#E4E4E7]">
                        {page.originalName}
                      </span>
                      <span className="shrink-0 font-mono text-[10px] text-[#71717A]">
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
                        className="w-full rounded-md border border-transparent bg-white/[0.035] px-2 py-1 text-xs text-[#D4D4D8] placeholder:text-[#52525B] transition focus:border-sky-400/40 focus:outline-none"
                      />
                      {savedCaptionId === page.id && (
                        <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-6 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[90vh] max-w-5xl overflow-hidden rounded-xl border border-white/[0.06] bg-[#121215] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3 text-[#F4F4F5]">
              <span className="font-mono text-xs">{zoomedPage.title}</span>
              <button
                onClick={() => setZoomedPage(null)}
                className="rounded-md p-1 text-[#A1A1AA] hover:bg-white/[0.06] hover:text-white"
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
