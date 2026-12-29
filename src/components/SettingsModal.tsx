"use client";

import { useEffect, useState } from "react";
import { X, KeyRound, Sparkles, Image as ImageIcon, CheckCircle2, AlertCircle } from "lucide-react";
import {
  ASPECT_RATIOS,
  ImageProvider,
  PublicAppSettings,
  RECOMMENDED_AI_HORDE_MODELS,
  RECOMMENDED_GEMINI_IMAGE_MODELS,
  RECOMMENDED_HF_IMAGE_MODELS,
  RECOMMENDED_IMAGE_MODELS,
  RECOMMENDED_POLLINATIONS_MODELS,
  RECOMMENDED_VISION_MODELS,
} from "@/lib/types";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: PublicAppSettings | null;
  onSaved: (settings: PublicAppSettings) => void;
}

export default function SettingsModal({
  open,
  onClose,
  settings,
  onSaved,
}: SettingsModalProps) {
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [geminiKeyInput, setGeminiKeyInput] = useState("");
  const [hfKeyInput, setHfKeyInput] = useState("");
  const [aiHordeKeyInput, setAiHordeKeyInput] = useState("");
  const [imageProvider, setImageProvider] = useState<ImageProvider>(
    settings?.imageProvider || "openrouter"
  );
  const [visionModel, setVisionModel] = useState(
    settings?.visionModel || RECOMMENDED_VISION_MODELS[0].id
  );
  const [imageModel, setImageModel] = useState(
    settings?.imageModel || RECOMMENDED_IMAGE_MODELS[0].id
  );
  const [geminiImageModel, setGeminiImageModel] = useState(
    settings?.geminiImageModel || RECOMMENDED_GEMINI_IMAGE_MODELS[0].id
  );
  const [hfImageModel, setHfImageModel] = useState(
    settings?.hfImageModel || RECOMMENDED_HF_IMAGE_MODELS[0].id
  );
  const [pollinationsModel, setPollinationsModel] = useState(
    settings?.pollinationsModel || RECOMMENDED_POLLINATIONS_MODELS[0].id
  );
  const [aiHordeModel, setAiHordeModel] = useState(
    settings?.aiHordeModel || RECOMMENDED_AI_HORDE_MODELS[0].id
  );
  const [aspectRatio, setAspectRatio] = useState(settings?.defaultAspectRatio || "16:9");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    if (settings) {
      setImageProvider(settings.imageProvider || "openrouter");
      setVisionModel(settings.visionModel);
      setImageModel(settings.imageModel);
      setGeminiImageModel(settings.geminiImageModel || RECOMMENDED_GEMINI_IMAGE_MODELS[0].id);
      setHfImageModel(settings.hfImageModel || RECOMMENDED_HF_IMAGE_MODELS[0].id);
      setPollinationsModel(settings.pollinationsModel || RECOMMENDED_POLLINATIONS_MODELS[0].id);
      setAiHordeModel(settings.aiHordeModel || RECOMMENDED_AI_HORDE_MODELS[0].id);
      setAspectRatio(settings.defaultAspectRatio);
    }
  }, [settings, open]);

  if (!open) return null;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedToast(false);

    try {
      const payload: Record<string, string> = {
        imageProvider,
        visionModel: visionModel.trim(),
        imageModel: imageModel.trim(),
        geminiImageModel: geminiImageModel.trim(),
        hfImageModel: hfImageModel.trim(),
        pollinationsModel: pollinationsModel.trim(),
        aiHordeModel: aiHordeModel.trim(),
        defaultAspectRatio: aspectRatio,
      };
      if (apiKeyInput.trim()) payload.openRouterApiKey = apiKeyInput.trim();
      if (geminiKeyInput.trim()) payload.geminiApiKey = geminiKeyInput.trim();
      if (hfKeyInput.trim()) payload.huggingFaceApiKey = hfKeyInput.trim();
      if (aiHordeKeyInput.trim()) payload.aiHordeApiKey = aiHordeKeyInput.trim();

      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save settings");

      onSaved(data);
      setApiKeyInput("");
      setGeminiKeyInput("");
      setHfKeyInput("");
      setAiHordeKeyInput("");
      setSavedToast(true);
      setTimeout(() => {
        setSavedToast(false);
        onClose();
      }, 650);
    } catch (err: any) {
      setError(err?.message || "Failed to save settings");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E1A16]/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-[#E6DDD0] bg-[#FAF7F2] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#E6DDD0] bg-white px-6 py-4 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#D45530]/10 text-[#D45530]">
              <KeyRound className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-serif text-lg font-semibold text-[#1E1A16]">
                AI Provider &amp; Model Settings
              </h2>
              <p className="text-xs text-[#6E6256]">
                Stored locally in <code className="font-mono">data/settings.json</code>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#6E6256] hover:bg-[#F3EDE3] hover:text-[#1E1A16]"
            aria-label="Close settings"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-5 p-6 overflow-y-auto">
          {/* OpenRouter API Key (Steps 02, 03, Chat) */}
          <div className="rounded-xl border border-[#E6DDD0] bg-white p-4 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-sm font-semibold text-[#1E1A16]">
                OpenRouter API Key (Steps 02–03 &amp; AI Director)
              </label>
              {settings?.hasApiKey ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#2B6E52]/10 px-2.5 py-0.5 text-xs font-medium text-[#2B6E52]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Connected ({settings.maskedApiKey})
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#D45530]/10 px-2.5 py-0.5 text-xs font-medium text-[#D45530]">
                  <AlertCircle className="h-3.5 w-3.5" />
                  Key required
                </span>
              )}
            </div>
            <input
              type="password"
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder={
                settings?.hasApiKey
                  ? "Leave blank to keep existing key, or paste new sk-or-v1-..."
                  : "sk-or-v1-..."
              }
              className="w-full rounded-xl border border-[#DDD2C2] bg-[#FAF7F2]/60 px-3.5 py-2 text-sm font-mono text-[#1E1A16] placeholder:text-[#A39688] focus:border-[#D45530] focus:bg-white focus:outline-none"
            />
            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-[#4A4036] mb-1">
                <Sparkles className="h-3.5 w-3.5 text-[#D45530]" />
                Vision, Digitization &amp; Director Model
              </label>
              <input
                type="text"
                value={visionModel}
                onChange={(e) => setVisionModel(e.target.value)}
                className="w-full rounded-xl border border-[#DDD2C2] bg-[#FAF7F2]/60 px-3 py-1.5 text-xs font-mono text-[#1E1A16] focus:border-[#D45530] focus:bg-white focus:outline-none"
                placeholder="google/gemma-4-26b-a4b-it:free"
              />
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {RECOMMENDED_VISION_MODELS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setVisionModel(m.id)}
                    className={`rounded-lg border px-2 py-1 text-[11px] transition ${
                      visionModel === m.id
                        ? "border-[#D45530] bg-[#D45530]/10 font-semibold text-[#B34020]"
                        : "border-[#E6DDD0] bg-white text-[#5D5247] hover:border-[#C9BCAA]"
                    }`}
                  >
                    {m.id}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Step 04 Image Generation Provider */}
          <div className="rounded-xl border border-[#E6DDD0] bg-white p-4 space-y-3.5">
            <div>
              <label className="flex items-center gap-1.5 text-sm font-semibold text-[#1E1A16] mb-2">
                <ImageIcon className="h-4 w-4 text-[#2B6E52]" />
                Step 04 Frame Image Generation Provider
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {[
                  { id: "pollinations" as ImageProvider, label: "Free FLUX", sub: "Fast · No Card" },
                  { id: "aihorde" as ImageProvider, label: "AI Horde", sub: "Free Open-Source" },
                  { id: "gemini" as ImageProvider, label: "Google AI Studio", sub: "1-to-1 Ref Lock" },
                  { id: "huggingface" as ImageProvider, label: "Hugging Face", sub: "FLUX / Qwen" },
                  { id: "openrouter" as ImageProvider, label: "OpenRouter", sub: "FLUX 3.1 / Recraft" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setImageProvider(opt.id)}
                    className={`rounded-xl border p-2.5 text-left transition ${
                      imageProvider === opt.id
                        ? "border-[#2B6E52] bg-[#2B6E52]/10 ring-1 ring-[#2B6E52]/30"
                        : "border-[#E6DDD0] bg-[#FAF7F2]/50 hover:bg-[#FAF7F2]"
                    }`}
                  >
                    <div className="text-xs font-semibold text-[#1E1A16]">{opt.label}</div>
                    <div className="text-[10px] text-[#6E6256]">{opt.sub}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Provider-specific key & model */}
            {imageProvider === "pollinations" && (
              <div className="space-y-2.5 pt-1">
                <div className="rounded-lg border border-[#2B6E52]/25 bg-[#2B6E52]/8 px-3 py-2 text-xs text-[#1F543D]">
                  <strong>100% Free — No credit card or API key required.</strong> Uses your book&apos;s
                  Style Bible and resolved frame prompts to generate 2D storybook frames via FLUX.
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {RECOMMENDED_POLLINATIONS_MODELS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPollinationsModel(m.id)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] transition ${
                        pollinationsModel === m.id
                          ? "border-[#2B6E52] bg-[#2B6E52]/10 font-semibold text-[#1F543D]"
                          : "border-[#E6DDD0] bg-white text-[#5D5247]"
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {imageProvider === "aihorde" && (
              <div className="space-y-3 pt-1">
                <div className="rounded-lg border border-[#2B6E52]/25 bg-[#2B6E52]/8 px-3 py-2 text-xs text-[#1F543D]">
                  <strong>100% Free Open-Source Community GPUs (No Card).</strong> Works
                  anonymously right away, or paste a free{" "}
                  <a
                    href="https://aihorde.net/register"
                    target="_blank"
                    rel="noreferrer"
                    className="underline font-semibold"
                  >
                    aihorde.net/register
                  </a>{" "}
                  key for faster queue priority.
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-[#1E1A16]">
                      Optional AI Horde Key (leave blank for anonymous)
                    </label>
                    {settings?.hasAiHordeKey && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#2B6E52]/10 px-2 py-0.5 text-[11px] font-medium text-[#2B6E52]">
                        <CheckCircle2 className="h-3 w-3" />
                        Saved ({settings.maskedAiHordeKey})
                      </span>
                    )}
                  </div>
                  <input
                    type="password"
                    value={aiHordeKeyInput}
                    onChange={(e) => setAiHordeKeyInput(e.target.value)}
                    placeholder="Optional free AI Horde API key (blank = anonymous 0000000000)"
                    className="w-full rounded-xl border border-[#DDD2C2] bg-[#FAF7F2]/60 px-3.5 py-2 text-xs font-mono text-[#1E1A16] focus:border-[#2B6E52] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#4A4036] block mb-1">
                    Open-Source Model (FLUX.1 Schnell / Z-Image Turbo / Qwen Image / AlbedoBase XL)
                  </label>
                  <input
                    type="text"
                    value={aiHordeModel}
                    onChange={(e) => setAiHordeModel(e.target.value)}
                    className="w-full rounded-xl border border-[#DDD2C2] bg-[#FAF7F2]/60 px-3 py-1.5 text-xs font-mono text-[#1E1A16] focus:border-[#2B6E52] focus:bg-white focus:outline-none"
                  />
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {RECOMMENDED_AI_HORDE_MODELS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setAiHordeModel(m.id)}
                        className={`rounded-lg border px-2 py-1 text-[11px] transition ${
                          aiHordeModel === m.id
                            ? "border-[#2B6E52] bg-[#2B6E52]/10 font-semibold text-[#1F543D]"
                            : "border-[#E6DDD0] bg-white text-[#5D5247]"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {imageProvider === "gemini" && (
              <div className="space-y-3 pt-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[#1E1A16]">
                    Google AI Studio API Key
                  </label>
                  {settings?.hasGeminiKey ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#2B6E52]/10 px-2 py-0.5 text-[11px] font-medium text-[#2B6E52]">
                      <CheckCircle2 className="h-3 w-3" />
                      Saved ({settings.maskedGeminiKey})
                    </span>
                  ) : (
                    <a
                      href="https://aistudio.google.com/apikey"
                      target="_blank"
                      rel="noreferrer"
                      className="text-[11px] font-semibold text-[#D45530] underline"
                    >
                      Get free key at aistudio.google.com →
                    </a>
                  )}
                </div>
                <input
                  type="password"
                  value={geminiKeyInput}
                  onChange={(e) => setGeminiKeyInput(e.target.value)}
                  placeholder={
                    settings?.hasGeminiKey
                      ? "Leave blank to keep saved Gemini key, or paste new AIza..."
                      : "AIzaSy..."
                  }
                  className="w-full rounded-xl border border-[#DDD2C2] bg-[#FAF7F2]/60 px-3.5 py-2 text-xs font-mono text-[#1E1A16] focus:border-[#2B6E52] focus:bg-white focus:outline-none"
                />
                <div>
                  <label className="text-xs font-semibold text-[#4A4036] block mb-1">
                    Gemini Image Model (sends your reference pages 1-to-1)
                  </label>
                  <input
                    type="text"
                    value={geminiImageModel}
                    onChange={(e) => setGeminiImageModel(e.target.value)}
                    className="w-full rounded-xl border border-[#DDD2C2] bg-[#FAF7F2]/60 px-3 py-1.5 text-xs font-mono text-[#1E1A16] focus:border-[#2B6E52] focus:bg-white focus:outline-none"
                  />
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {RECOMMENDED_GEMINI_IMAGE_MODELS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setGeminiImageModel(m.id)}
                        className={`rounded-lg border px-2 py-1 text-[11px] transition ${
                          geminiImageModel === m.id
                            ? "border-[#2B6E52] bg-[#2B6E52]/10 font-semibold text-[#1F543D]"
                            : "border-[#E6DDD0] bg-white text-[#5D5247]"
                        }`}
                      >
                        {m.id}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {imageProvider === "huggingface" && (
              <div className="space-y-3 pt-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[#1E1A16]">
                    Hugging Face Access Token
                  </label>
                  {settings?.hasHfKey ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#2B6E52]/10 px-2 py-0.5 text-[11px] font-medium text-[#2B6E52]">
                      <CheckCircle2 className="h-3 w-3" />
                      Saved ({settings.maskedHfKey})
                    </span>
                  ) : (
                    <a
                      href="https://huggingface.co/settings/tokens"
                      target="_blank"
                      rel="noreferrer"
                      className="text-[11px] font-semibold text-[#D45530] underline"
                    >
                      Get free token at huggingface.co →
                    </a>
                  )}
                </div>
                <input
                  type="password"
                  value={hfKeyInput}
                  onChange={(e) => setHfKeyInput(e.target.value)}
                  placeholder={
                    settings?.hasHfKey
                      ? "Leave blank to keep saved HF token, or paste new hf_..."
                      : "hf_..."
                  }
                  className="w-full rounded-xl border border-[#DDD2C2] bg-[#FAF7F2]/60 px-3.5 py-2 text-xs font-mono text-[#1E1A16] focus:border-[#2B6E52] focus:bg-white focus:outline-none"
                />
                <div>
                  <label className="text-xs font-semibold text-[#4A4036] block mb-1">
                    Hugging Face Image Model (FLUX.1 Schnell / SDXL / Qwen Image)
                  </label>
                  <input
                    type="text"
                    value={hfImageModel}
                    onChange={(e) => setHfImageModel(e.target.value)}
                    className="w-full rounded-xl border border-[#DDD2C2] bg-[#FAF7F2]/60 px-3 py-1.5 text-xs font-mono text-[#1E1A16] focus:border-[#2B6E52] focus:bg-white focus:outline-none"
                  />
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {RECOMMENDED_HF_IMAGE_MODELS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setHfImageModel(m.id)}
                        className={`rounded-lg border px-2 py-1 text-[11px] transition ${
                          hfImageModel === m.id
                            ? "border-[#2B6E52] bg-[#2B6E52]/10 font-semibold text-[#1F543D]"
                            : "border-[#E6DDD0] bg-white text-[#5D5247]"
                        }`}
                      >
                        {m.id}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {imageProvider === "openrouter" && (
              <div className="space-y-2 pt-1">
                <label className="text-xs font-semibold text-[#4A4036] block">
                  OpenRouter Image Model (requires \$1+ OpenRouter balance)
                </label>
                <input
                  type="text"
                  value={imageModel}
                  onChange={(e) => setImageModel(e.target.value)}
                  className="w-full rounded-xl border border-[#DDD2C2] bg-[#FAF7F2]/60 px-3 py-1.5 text-xs font-mono text-[#1E1A16] focus:border-[#2B6E52] focus:bg-white focus:outline-none"
                  placeholder="black-forest-labs/flux-3-1-image"
                />
                <div className="flex flex-wrap gap-1.5">
                  {RECOMMENDED_IMAGE_MODELS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setImageModel(m.id)}
                      className={`rounded-lg border px-2 py-1 text-[11px] transition ${
                        imageModel === m.id
                          ? "border-[#2B6E52] bg-[#2B6E52]/10 font-semibold text-[#1F543D]"
                          : "border-[#E6DDD0] bg-white text-[#5D5247]"
                      }`}
                    >
                      {m.id}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Default Aspect Ratio */}
          <div>
            <label className="text-xs font-semibold text-[#1E1A16] mb-1.5 block">
              Default Frame Aspect Ratio
            </label>
            <div className="flex flex-wrap gap-2">
              {ASPECT_RATIOS.map((ratio) => (
                <button
                  key={ratio}
                  type="button"
                  onClick={() => setAspectRatio(ratio)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-mono transition ${
                    aspectRatio === ratio
                      ? "border-[#1E1A16] bg-[#1E1A16] text-white"
                      : "border-[#DDD2C2] bg-white text-[#4A4036] hover:bg-[#F3EDE3]"
                  }`}
                >
                  {ratio}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {error}
            </div>
          )}

          {savedToast && (
            <div className="rounded-xl border border-[#2B6E52]/30 bg-[#2B6E52]/10 px-3.5 py-2.5 text-xs font-medium text-[#2B6E52]">
              Settings saved!
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#E6DDD0]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#DDD2C2] bg-white px-4 py-2 text-sm font-medium text-[#5D5247] hover:bg-[#F3EDE3]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#D45530] px-5 py-2 text-sm font-semibold text-white shadow-xs hover:bg-[#BA4624] disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save Settings"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
