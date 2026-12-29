import { NextResponse } from "next/server";
import { readSettings, saveSettings, toPublicSettings } from "@/lib/storage";

export async function GET() {
  try {
    const settings = await readSettings();
    return NextResponse.json(toPublicSettings(settings));
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to load settings" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const updated = await saveSettings({
      openRouterApiKey:
        typeof body.openRouterApiKey === "string" ? body.openRouterApiKey : undefined,
      geminiApiKey: typeof body.geminiApiKey === "string" ? body.geminiApiKey : undefined,
      huggingFaceApiKey:
        typeof body.huggingFaceApiKey === "string" ? body.huggingFaceApiKey : undefined,
      aiHordeApiKey: typeof body.aiHordeApiKey === "string" ? body.aiHordeApiKey : undefined,
      imageProvider: typeof body.imageProvider === "string" ? (body.imageProvider as any) : undefined,
      visionModel: typeof body.visionModel === "string" ? body.visionModel : undefined,
      imageModel: typeof body.imageModel === "string" ? body.imageModel : undefined,
      geminiImageModel:
        typeof body.geminiImageModel === "string" ? body.geminiImageModel : undefined,
      hfImageModel: typeof body.hfImageModel === "string" ? body.hfImageModel : undefined,
      pollinationsModel:
        typeof body.pollinationsModel === "string" ? body.pollinationsModel : undefined,
      aiHordeModel: typeof body.aiHordeModel === "string" ? body.aiHordeModel : undefined,
      defaultAspectRatio:
        typeof body.defaultAspectRatio === "string" ? body.defaultAspectRatio : undefined,
    });
    return NextResponse.json(updated);
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to save settings" }, { status: 500 });
  }
}
