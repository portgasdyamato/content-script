import { NextResponse } from "next/server";
import { getProject, mutateDb, readSettings } from "@/lib/storage";
import { decodeStyleFromPages } from "@/lib/openrouter";

export const maxDuration = 60;

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string; chapterId: string }> }
) {
  try {
    const { id, chapterId } = await context.params;
    const body = await request.json().catch(() => ({}));
    const decodedBy = String(body.authorName || "Team Member").trim() || "Team Member";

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
        { error: "Upload at least 1 reference page before decoding the art style." },
        { status: 400 }
      );
    }

    const styleBible = await decodeStyleFromPages({
      apiKey: settings.openRouterApiKey,
      geminiApiKey: settings.geminiApiKey,
      model: settings.visionModel,
      pages: chapter.referencePages,
      bookTitle: project.title,
      decodedBy,
      promptTuning: settings.promptTuning,
    });

    const updated = await mutateDb((db) => {
      const proj = db.projects.find((p) => p.id === id);
      if (!proj) return null;
      proj.styleBible = styleBible;
      proj.updatedAt = new Date().toISOString();
      return proj;
    });

    return NextResponse.json({ project: updated, styleBible });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to decode book art style" },
      { status: 500 }
    );
  }
}
