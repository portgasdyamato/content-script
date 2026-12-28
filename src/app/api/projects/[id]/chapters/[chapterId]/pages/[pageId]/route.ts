import { NextResponse } from "next/server";
import { deleteAssetFile, mutateDb } from "@/lib/storage";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; chapterId: string; pageId: string }> }
) {
  try {
    const { id, chapterId, pageId } = await context.params;
    const body = await request.json();

    const result = await mutateDb((db) => {
      const project = db.projects.find((p) => p.id === id);
      if (!project) return null;
      const chapter = project.chapters.find((c) => c.id === chapterId);
      if (!chapter) return null;
      const page = chapter.referencePages.find((p) => p.id === pageId);
      if (!page) return null;

      if (typeof body.caption === "string") page.caption = body.caption;
      if (typeof body.pageNumber === "number") page.pageNumber = body.pageNumber;
      chapter.updatedAt = new Date().toISOString();
      project.updatedAt = chapter.updatedAt;
      return { project, chapter };
    });

    if (!result) {
      return NextResponse.json({ error: "Page not found" }, { status: 404 });
    }
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to update page" }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; chapterId: string; pageId: string }> }
) {
  try {
    const { id, chapterId, pageId } = await context.params;
    let removedUrl: string | null = null;

    const result = await mutateDb((db) => {
      const project = db.projects.find((p) => p.id === id);
      if (!project) return null;
      const chapter = project.chapters.find((c) => c.id === chapterId);
      if (!chapter) return null;
      const idx = chapter.referencePages.findIndex((p) => p.id === pageId);
      if (idx === -1) return null;

      removedUrl = chapter.referencePages[idx].url;
      chapter.referencePages.splice(idx, 1);
      chapter.referencePages.forEach((p, i) => {
        p.pageNumber = i + 1;
      });
      chapter.updatedAt = new Date().toISOString();
      project.updatedAt = chapter.updatedAt;
      return { project, chapter };
    });

    if (!result) {
      return NextResponse.json({ error: "Page not found" }, { status: 404 });
    }
    if (removedUrl) {
      await deleteAssetFile(removedUrl);
    }
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to delete page" }, { status: 500 });
  }
}
