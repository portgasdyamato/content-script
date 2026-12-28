"use client";

import { useEffect, useState } from "react";
import { X, KeyRound, Sparkles, Image as ImageIcon, CheckCircle2, AlertCircle } from "lucide-react";
import {
  ASPECT_RATIOS,
  PublicAppSettings,
  RECOMMENDED_IMAGE_MODELS,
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
  const [visionModel, setVisionModel] = useState(
    settings?.visionModel || RECOMMENDED_VISION_MODELS[0].id
  );
  const [imageModel, setImageModel] = useState(
    settings?.imageModel || RECOMMENDED_IMAGE_MODELS[0].id
  );
  const [aspectRatio, setAspectRatio] = useState(settings?.defaultAspectRatio || "16:9");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    if (settings) {
      setVisionModel(settings.visionModel);
      setImageModel(settings.imageModel);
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
        visionModel: visionModel.trim(),
        imageModel: imageModel.trim(),
        defaultAspectRatio: aspectRatio,
      };
      if (apiKeyInput.trim()) {
        payload.openRouterApiKey = apiKeyInput.trim();
      }

      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save settings");

      onSaved(data);
      setApiKeyInput("");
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
      <div className="w-full max-w-xl rounded-2xl border border-[#E6DDD0] bg-[#FAF7F2] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#E6DDD0] bg-white px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#D45530]/10 text-[#D45530]">
              <KeyRound className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-serif text-lg font-semibold text-[#1E1A16]">
                OpenRouter Studio Settings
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

        <form onSubmit={handleSave} className="space-y-5 p-6">
          {/* API Key */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-sm font-semibold text-[#1E1A16]">OpenRouter API Key</label>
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
              className="w-full rounded-xl border border-[#DDD2C2] bg-white px-3.5 py-2.5 text-sm font-mono text-[#1E1A16] placeholder:text-[#A39688] focus:border-[#D45530] focus:outline-none focus:ring-2 focus:ring-[#D45530]/15"
            />
            <p className="mt-1.5 text-xs text-[#7D7063]">
              Get a key at{" "}
              <a
                href="https://openrouter.ai/keys"
                target="_blank"
                rel="noreferrer"
                className="underline decoration-[#D45530]/50 hover:text-[#D45530]"
              >
                openrouter.ai/keys
              </a>
              . Used for style decoding, rhyme digitization, prompts, chat, and frame generation.
            </p>
          </div>

          {/* Vision / Text Model */}
          <div>
            <label className="flex items-center gap-1.5 text-sm font-semibold text-[#1E1A16] mb-1.5">
              <Sparkles className="h-4 w-4 text-[#D45530]" />
              Vision, Digitization & Director Model
            </label>
            <input
              type="text"
              value={visionModel}
              onChange={(e) => setVisionModel(e.target.value)}
              className="w-full rounded-xl border border-[#DDD2C2] bg-white px-3.5 py-2 text-sm font-mono text-[#1E1A16] focus:border-[#D45530] focus:outline-none"
              placeholder="google/gemma-4-31b-it:free"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {RECOMMENDED_VISION_MODELS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setVisionModel(m.id)}
                  className={`rounded-lg border px-2.5 py-1 text-xs transition ${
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

          {/* Image Generation Model */}
          <div>
            <label className="flex items-center gap-1.5 text-sm font-semibold text-[#1E1A16] mb-1.5">
              <ImageIcon className="h-4 w-4 text-[#2B6E52]" />
              Style-Preserving Frame Image Model
            </label>
            <input
              type="text"
              value={imageModel}
              onChange={(e) => setImageModel(e.target.value)}
              className="w-full rounded-xl border border-[#DDD2C2] bg-white px-3.5 py-2 text-sm font-mono text-[#1E1A16] focus:border-[#D45530] focus:outline-none"
              placeholder="google/gemini-3.1-flash-lite-image"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {RECOMMENDED_IMAGE_MODELS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setImageModel(m.id)}
                  className={`rounded-lg border px-2.5 py-1 text-xs transition ${
                    imageModel === m.id
                      ? "border-[#2B6E52] bg-[#2B6E52]/10 font-semibold text-[#1F543D]"
                      : "border-[#E6DDD0] bg-white text-[#5D5247] hover:border-[#C9BCAA]"
                  }`}
                >
                  {m.id}
                </button>
              ))}
            </div>
          </div>

          {/* Default Aspect Ratio */}
          <div>
            <label className="text-sm font-semibold text-[#1E1A16] mb-1.5 block">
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
