"use client";

import { useEffect, useState } from "react";
import { X, Check } from "lucide-react";
import {
  ASPECT_RATIOS,
  PublicAppSettings,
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
  const [aspectRatio, setAspectRatio] = useState(settings?.defaultAspectRatio || "16:9");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    if (settings) {
      setVisionModel(settings.visionModel);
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
        defaultAspectRatio: aspectRatio,
      };
      if (apiKeyInput.trim()) payload.openRouterApiKey = apiKeyInput.trim();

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
      }, 600);
    } catch (err: any) {
      setError(err?.message || "Failed to save settings");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#161412]/45 backdrop-blur-xs p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-[#E5E0D8] bg-white shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between border-b border-[#EFECE6] px-6 py-4">
          <div>
            <h2 className="font-serif text-lg font-medium tracking-tight text-[#161412]">
              Studio Settings
            </h2>
            <p className="text-xs text-[#8A8278]">
              Saved locally in <code className="font-mono">data/settings.json</code>
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#8A8278] hover:bg-[#F2EFE9] hover:text-[#161412] transition"
            aria-label="Close settings"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-5 p-6">
          {/* OpenRouter API Key */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#57514A]">
                OpenRouter API Key
              </label>
              <span
                className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${
                  settings?.hasApiKey ? "text-[#245E45]" : "text-[#C84B28]"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    settings?.hasApiKey ? "bg-[#245E45]" : "bg-[#C84B28]"
                  }`}
                />
                {settings?.hasApiKey ? `Connected (${settings.maskedApiKey})` : "Not connected"}
              </span>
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
              className="w-full rounded-lg border border-[#E5E0D8] bg-[#FAF9F6] px-3.5 py-2.5 text-xs font-mono text-[#161412] placeholder:text-[#A8A095] focus:border-[#161412] focus:bg-white focus:outline-none"
            />
            <p className="text-[11px] text-[#8A8278]">
              Get a free key at{" "}
              <a
                href="https://openrouter.ai/keys"
                target="_blank"
                rel="noreferrer"
                className="text-[#161412] underline decoration-[#D4CDC2] underline-offset-2 hover:decoration-[#C84B28]"
              >
                openrouter.ai/keys
              </a>
              .
            </p>
          </div>

          {/* Model */}
          <div className="space-y-2">
            <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#57514A]">
              Vision, Storyline &amp; Prompt Model
            </label>
            <input
              type="text"
              value={visionModel}
              onChange={(e) => setVisionModel(e.target.value)}
              className="w-full rounded-lg border border-[#E5E0D8] bg-[#FAF9F6] px-3.5 py-2 text-xs font-mono text-[#161412] focus:border-[#161412] focus:bg-white focus:outline-none"
              placeholder="google/gemma-4-26b-a4b-it:free"
            />
            <div className="flex flex-wrap gap-1.5">
              {RECOMMENDED_VISION_MODELS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setVisionModel(m.id)}
                  className={`rounded-md border px-2 py-1 font-mono text-[11px] transition ${
                    visionModel === m.id
                      ? "border-[#161412] bg-[#161412] text-white"
                      : "border-[#E5E0D8] bg-white text-[#57514A] hover:border-[#BFB6A9]"
                  }`}
                >
                  {m.id}
                </button>
              ))}
            </div>
          </div>

          {/* Default Aspect Ratio */}
          <div className="space-y-2">
            <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#57514A]">
              Default Aspect Ratio
            </label>
            <div className="flex flex-wrap gap-1.5">
              {ASPECT_RATIOS.map((ratio) => (
                <button
                  key={ratio}
                  type="button"
                  onClick={() => setAspectRatio(ratio)}
                  className={`rounded-md border px-3 py-1.5 font-mono text-xs transition ${
                    aspectRatio === ratio
                      ? "border-[#161412] bg-[#161412] text-white"
                      : "border-[#E5E0D8] bg-white text-[#57514A] hover:border-[#BFB6A9]"
                  }`}
                >
                  {ratio}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#EFECE6]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-3.5 py-2 text-xs font-medium text-[#57514A] hover:bg-[#F2EFE9]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#161412] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#C84B28] disabled:opacity-55"
            >
              {savedToast && <Check className="h-3.5 w-3.5" />}
              {saving ? "Saving..." : savedToast ? "Saved" : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
