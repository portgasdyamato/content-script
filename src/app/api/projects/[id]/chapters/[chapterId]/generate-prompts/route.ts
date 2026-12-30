import { NextResponse } from "next/server";
import { getProject, mutateDb, readSettings } from "@/lib/storage";
import { generateChapterPrompts } from "@/lib/openrouter";

export const maxDuration = 60;

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string; chapterId: string }> }
) {
  try {
    const { id, chapterId } = await context.params;
    const body = await request.json().catch(() => ({}));
    const beatCount = typeof body.beatCount === "number" ? body.beatCount : undefined;

    const [project, settings] = await Promise.all([getProject(id), readSettings()]);
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    const chapter = project.chapters.find((c) => c.id === chapterId);
    if (!chapter) {
      return NextResponse.json({ error: "Chapter not found" }, { status: 404 });
    }
    if (chapter.referencePages.length === 0 && !chapter.digitizedContent) {
      return NextResponse.json(
        { error: "Upload reference pages or add digitized story text first." },
        { status: 400 }
      );
    }

    const aspectRatio =
      typeof body.aspectRatio === "string" && body.aspectRatio.trim()
        ? body.aspectRatio.trim()
        : settings.defaultAspectRatio;

    const frames = await generateChapterPrompts({
      apiKey: settings.openRouterApiKey,
      geminiApiKey: settings.geminiApiKey,
      model: settings.visionModel,
      project,
      chapter,
      beatCount,
      aspectRatio,
      promptTuning: settings.promptTuning,
    });

    const updated = await mutateDb((db) => {
      const proj = db.projects.find((p) => p.id === id);
      if (!proj) return null;
      const chap = proj.chapters.find((c) => c.id === chapterId);
      if (!chap) return null;
      chap.frames = frames;
      chap.updatedAt = new Date().toISOString();
      proj.updatedAt = chap.updatedAt;
      return { project: proj, chapter: chap, frames };
    });

    return NextResponse.json(updated);
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to generate frame, scene, and transition prompts" },
      { status: 500 }
    );
  }
}
