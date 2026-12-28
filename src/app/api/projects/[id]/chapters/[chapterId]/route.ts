import { NextResponse } from "next/server";
import { mutateDb } from "@/lib/storage";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; chapterId: string }> }
) {
  try {
    const { id, chapterId } = await context.params;
    const body = await request.json();
    const now = new Date().toISOString();

    const updated = await mutateDb((db) => {
      const project = db.projects.find((p) => p.id === id);
      if (!project) return null;
      const chapter = project.chapters.find((c) => c.id === chapterId);
      if (!chapter) return null;

      if (typeof body.title === "string") chapter.title = body.title.trim();
      if (typeof body.notes === "string") chapter.notes = body.notes;
      if (body.referencePages !== undefined) chapter.referencePages = body.referencePages;
      if (body.digitizedContent !== undefined) chapter.digitizedContent = body.digitizedContent;
      if (body.frames !== undefined) chapter.frames = body.frames;

      chapter.updatedAt = now;
      project.updatedAt = now;
      return { project, chapter };
    });

    if (!updated) {
      return NextResponse.json({ error: "Project or chapter not found" }, { status: 404 });
    }
    return NextResponse.json(updated);
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to update chapter" }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; chapterId: string }> }
) {
  try {
    const { id, chapterId } = await context.params;
    const updated = await mutateDb((db) => {
      const project = db.projects.find((p) => p.id === id);
      if (!project) return null;
      const idx = project.chapters.findIndex((c) => c.id === chapterId);
      if (idx === -1) return null;
      project.chapters.splice(idx, 1);
      project.updatedAt = new Date().toISOString();
      return project;
    });

    if (!updated) {
      return NextResponse.json({ error: "Project or chapter not found" }, { status: 404 });
    }
    return NextResponse.json({ project: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to delete chapter" }, { status: 500 });
  }
}
