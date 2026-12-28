import { NextResponse } from "next/server";
import { getProject, mutateDb, saveUploadedPage } from "@/lib/storage";
import { ReferencePage } from "@/lib/types";

const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25MB per page
const MAX_FILES_PER_BATCH = 10;

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string; chapterId: string }> }
) {
  try {
    const { id, chapterId } = await context.params;
    const project = await getProject(id);
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    const chapter = project.chapters.find((c) => c.id === chapterId);
    if (!chapter) {
      return NextResponse.json({ error: "Chapter not found" }, { status: 404 });
    }

    const formData = await request.formData();
    const uploadedBy = String(formData.get("uploadedBy") || "Team Member").trim() || "Team Member";
    const files = formData.getAll("files").filter((f): f is File => f instanceof File);

    if (files.length === 0) {
      return NextResponse.json({ error: "No image files provided" }, { status: 400 });
    }
    if (files.length > MAX_FILES_PER_BATCH) {
      return NextResponse.json(
        { error: `Please upload at most ${MAX_FILES_PER_BATCH} pages per batch.` },
        { status: 400 }
      );
    }

    const savedPages: ReferencePage[] = [];
    const existingCount = chapter.referencePages.length;
    const now = new Date().toISOString();

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (!file.type.startsWith("image/")) {
        return NextResponse.json(
          { error: `"${file.name}" is not an image file.` },
          { status: 400 }
        );
      }
      if (file.size > MAX_FILE_SIZE) {
        return NextResponse.json(
          { error: `"${file.name}" exceeds the 25MB limit.` },
          { status: 400 }
        );
      }

      const buffer = Buffer.from(await file.arrayBuffer());
      const saved = await saveUploadedPage({
        projectId: id,
        chapterId,
        buffer,
        originalName: file.name,
        mimeType: file.type,
      });

      savedPages.push({
        id: saved.id,
        filename: saved.filename,
        originalName: file.name,
        mimeType: file.type,
        size: file.size,
        pageNumber: existingCount + i + 1,
        caption: "",
        uploadedBy,
        uploadedAt: now,
        url: saved.url,
      });
    }

    const result = await mutateDb((db) => {
      const proj = db.projects.find((p) => p.id === id);
      if (!proj) return null;
      const chap = proj.chapters.find((c) => c.id === chapterId);
      if (!chap) return null;
      chap.referencePages.push(...savedPages);
      chap.updatedAt = now;
      proj.updatedAt = now;
      return { project: proj, chapter: chap, uploaded: savedPages };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Upload failed" }, { status: 500 });
  }
}
