import { NextResponse } from "next/server";
import { getProject, mutateDb, readSettings, saveGeneratedImage } from "@/lib/storage";
import {
  generateFrameWithAiHorde,
  generateFrameWithGemini,
  generateFrameWithHuggingFace,
  generateFrameWithPollinations,
  generateStylePreservedFrame,
} from "@/lib/openrouter";
import { GeneratedFrameImage } from "@/lib/types";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string; chapterId: string; frameId: string }> }
) {
  try {
    const { id, chapterId, frameId } = await context.params;
    const body = await request.json().catch(() => ({}));
    const createdBy = String(body.authorName || "Team Member").trim() || "Team Member";

    const [project, settings] = await Promise.all([getProject(id), readSettings()]);
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    const chapter = project.chapters.find((c) => c.id === chapterId);
    if (!chapter) {
      return NextResponse.json({ error: "Chapter not found" }, { status: 404 });
    }
    const frame = chapter.frames.find((f) => f.id === frameId);
    if (!frame) {
      return NextResponse.json({ error: "Frame not found" }, { status: 404 });
    }

    const aspectRatio =
      typeof body.aspectRatio === "string" && body.aspectRatio.trim()
        ? body.aspectRatio.trim()
        : frame.aspectRatio || settings.defaultAspectRatio;

    const selectedRefIds: string[] = Array.isArray(body.referencePageIds)
      ? body.referencePageIds
      : frame.referencePageIds?.length
      ? frame.referencePageIds
      : chapter.referencePages.slice(0, 3).map((p) => p.id);

    const referencePages = chapter.referencePages.filter((p) => selectedRefIds.includes(p.id));
    const effectiveRefs =
      referencePages.length > 0 ? referencePages : chapter.referencePages.slice(0, 3);

    let generated: { imageUrl: string; promptUsed: string };
    let usedModelLabel: string;

    if (settings.imageProvider === "pollinations") {
      usedModelLabel = `free:${settings.pollinationsModel}`;
      generated = await generateFrameWithPollinations({
        model: settings.pollinationsModel,
        frame,
        styleBible: project.styleBible,
        aspectRatio,
      });
    } else if (settings.imageProvider === "aihorde") {
      usedModelLabel = `aihorde:${settings.aiHordeModel}`;
      generated = await generateFrameWithAiHorde({
        apiKey: settings.aiHordeApiKey,
        model: settings.aiHordeModel,
        frame,
        styleBible: project.styleBible,
        aspectRatio,
      });
    } else if (settings.imageProvider === "gemini") {
      usedModelLabel = `gemini:${settings.geminiImageModel}`;
      generated = await generateFrameWithGemini({
        apiKey: settings.geminiApiKey,
        model: settings.geminiImageModel,
        frame,
        styleBible: project.styleBible,
        referencePages: effectiveRefs,
        aspectRatio,
      });
    } else if (settings.imageProvider === "huggingface") {
      usedModelLabel = `hf:${settings.hfImageModel}`;
      generated = await generateFrameWithHuggingFace({
        apiKey: settings.huggingFaceApiKey,
        model: settings.hfImageModel,
        frame,
        styleBible: project.styleBible,
        aspectRatio,
      });
    } else {
      usedModelLabel = settings.imageModel;
      generated = await generateStylePreservedFrame({
        apiKey: settings.openRouterApiKey,
        model: settings.imageModel,
        frame,
        styleBible: project.styleBible,
        referencePages: effectiveRefs,
        aspectRatio,
      });
    }

    const saved = await saveGeneratedImage({
      projectId: id,
      chapterId,
      frameId,
      imageSource: generated.imageUrl,
    });

    const now = new Date().toISOString();
    const generatedImage: GeneratedFrameImage = {
      id: saved.id,
      filename: saved.filename,
      url: saved.url,
      promptUsed: generated.promptUsed,
      model: usedModelLabel,
      aspectRatio,
      referencePageIds: effectiveRefs.map((r) => r.id),
      createdBy,
      createdAt: now,
    };

    const updated = await mutateDb((db) => {
      const proj = db.projects.find((p) => p.id === id);
      if (!proj) return null;
      const chap = proj.chapters.find((c) => c.id === chapterId);
      if (!chap) return null;
      const targetFrame = chap.frames.find((f) => f.id === frameId);
      if (!targetFrame) return null;

      targetFrame.aspectRatio = aspectRatio;
      targetFrame.referencePageIds = effectiveRefs.map((r) => r.id);
      targetFrame.generatedImages.unshift(generatedImage);
      targetFrame.activeImageId = generatedImage.id;
      chap.updatedAt = now;
      proj.updatedAt = now;
      return { project: proj, chapter: chap, frame: targetFrame, generatedImage };
    });

    return NextResponse.json(updated, { status: 201 });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to generate style-preserved frame" },
      { status: 500 }
    );
  }
}
