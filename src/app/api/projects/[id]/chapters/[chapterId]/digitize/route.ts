import { NextResponse } from "next/server";
import { getProject, mutateDb, readSettings } from "@/lib/storage";
import { digitizeChapterFromPages } from "@/lib/openrouter";

export const maxDuration = 60;

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string; chapterId: string }> }
) {
  try {
    const { id, chapterId } = await context.params;
    const body = await request.json().catch(() => ({}));
    const digitizedBy = String(body.authorName || "Team Member").trim() || "Team Member";

    const [project, settings] = await Promise.all([getProject(id), readSettings()]);
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    const chapter = project.chapters.find((c) => c.id === chapterId);
    if (!chapter) {
      return NextResponse.json({ error: "Chapter not found" }, { status: 404 });
    }
    if (chapter.referencePages.length === 0) {
      return NextResponse.json(
        { error: "Upload at least 1 reference page before digitizing the storyline & rhymes." },
        { status: 400 }
      );
    }

    const digitizedContent = await digitizeChapterFromPages({
      apiKey: settings.openRouterApiKey,
      geminiApiKey: settings.geminiApiKey,
      model: settings.visionModel,
      pages: chapter.referencePages,
      bookTitle: project.title,
      chapterTitle: chapter.title,
      digitizedBy,
    });

    const updated = await mutateDb((db) => {
      const proj = db.projects.find((p) => p.id === id);
      if (!proj) return null;
      const chap = proj.chapters.find((c) => c.id === chapterId);
      if (!chap) return null;
      chap.digitizedContent = digitizedContent;
      chap.updatedAt = new Date().toISOString();
      proj.updatedAt = chap.updatedAt;
      return { project: proj, chapter: chap, digitizedContent };
    });

    return NextResponse.json(updated);
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to digitize chapter storyline & rhymes" },
      { status: 500 }
    );
  }
}
