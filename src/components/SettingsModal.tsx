"use client";

import { useEffect, useState } from "react";
import { X, Check, RotateCcw, Sliders } from "lucide-react";
import {
  ASPECT_RATIOS,
  DEFAULT_PROMPT_TUNING,
  PromptDetailLevel,
  PromptTuningConfig,
  PublicAppSettings,
  RECOMMENDED_VISION_MODELS,
} from "@/lib/types";

export type SettingsTab = "api" | "tuning";

interface SettingsModalProps {
  open: boolean;
  initialTab?: SettingsTab;
  onClose: () => void;
  settings: PublicAppSettings | null;
  onSaved: (settings: PublicAppSettings) => void;
}

export default function SettingsModal({
  open,
  initialTab = "api",
  onClose,
  settings,
  onSaved,
}: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [geminiKeyInput, setGeminiKeyInput] = useState("");
  const [visionModel, setVisionModel] = useState(
    settings?.visionModel || RECOMMENDED_VISION_MODELS[0].id
  );
  const [aspectRatio, setAspectRatio] = useState(settings?.defaultAspectRatio || "16:9");
  const [tuning, setTuning] = useState<PromptTuningConfig>(
    settings?.promptTuning || DEFAULT_PROMPT_TUNING
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (settings) {
      setVisionModel(settings.visionModel);
      setAspectRatio(settings.defaultAspectRatio);
      if (settings.promptTuning) setTuning(settings.promptTuning);
    }
  }, [settings, open]);

  if (!open) return null;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedToast(false);

    try {
      const payload: Record<string, unknown> = {
        visionModel: visionModel.trim(),
        defaultAspectRatio: aspectRatio,
        promptTuning: tuning,
      };
      if (apiKeyInput.trim()) payload.openRouterApiKey = apiKeyInput.trim();
      if (geminiKeyInput.trim()) payload.geminiApiKey = geminiKeyInput.trim();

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-white/[0.08] bg-[#121215] shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/[0.06] px-6 py-4 shrink-0">
          <div>
            <h2 className="font-serif text-lg font-medium tracking-tight text-[#FAFAFA]">
              Studio Settings
            </h2>
            <p className="text-xs text-[#71717A]">
              API keys, model selection &amp; custom AI prompt fine-tuning
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#71717A] hover:bg-white/[0.06] hover:text-[#F4F4F5] transition"
            aria-label="Close settings"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center gap-1 border-b border-white/[0.06] px-6 pt-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab("api")}
            className={`relative px-3 py-2 text-xs font-medium transition ${
              activeTab === "api"
                ? "text-[#FAFAFA]"
                : "text-[#71717A] hover:text-[#D4D4D8]"
            }`}
          >
            API &amp; Model
            {activeTab === "api" && (
              <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#FAFAFA]" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("tuning")}
            className={`relative inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium transition ${
              activeTab === "tuning"
                ? "text-[#FAFAFA]"
                : "text-[#71717A] hover:text-[#D4D4D8]"
            }`}
          >
            <Sliders className="h-3 w-3 text-sky-400" />
            AI Prompt Fine-Tuning
            {activeTab === "tuning" && (
              <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-sky-400" />
            )}
          </button>
        </div>

        <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-6 space-y-5">
          {activeTab === "api" ? (
            <>
              {/* OpenRouter API Key */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#A1A1AA]">
                    OpenRouter API Key
                  </label>
                  <span
                    className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${
                      settings?.hasApiKey ? "text-emerald-400" : "text-sky-400"
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        settings?.hasApiKey ? "bg-emerald-400" : "bg-sky-400"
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
                  className="w-full rounded-lg bg-white/[0.04] px-3.5 py-2.5 text-xs font-mono text-[#F4F4F5] placeholder:text-[#52525B] focus:bg-white/[0.06] focus:outline-none"
                />
                <p className="text-[11px] text-[#71717A]">
                  Get a free key at{" "}
                  <a
                    href="https://openrouter.ai/keys"
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#D4D4D8] underline decoration-white/20 underline-offset-2 hover:text-sky-400"
                  >
                    openrouter.ai/keys
                  </a>
                  .
                </p>
              </div>

              {/* Google Gemini API Key (Fast & Free Vision — Eliminates 429s) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-semibold uppercase tracking-[0.06em] text-emerald-400">
                    Google Gemini API Key (Recommended · Free 429-Free Vision)
                  </label>
                  <span
                    className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${
                      settings?.hasGeminiKey ? "text-emerald-400" : "text-[#71717A]"
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        settings?.hasGeminiKey ? "bg-emerald-400" : "bg-[#52525B]"
                      }`}
                    />
                    {settings?.hasGeminiKey
                      ? `Connected (${settings.maskedGeminiKey})`
                      : "Optional"}
                  </span>
                </div>
                <input
                  type="password"
                  value={geminiKeyInput}
                  onChange={(e) => setGeminiKeyInput(e.target.value)}
                  placeholder={
                    settings?.hasGeminiKey
                      ? "Leave blank to keep existing Gemini key, or paste new AIza..."
                      : "AIzaSy... (from aistudio.google.com/apikey)"
                  }
                  className="w-full rounded-lg bg-white/[0.04] px-3.5 py-2.5 text-xs font-mono text-[#F4F4F5] placeholder:text-[#52525B] focus:bg-white/[0.06] focus:outline-none"
                />
                <p className="text-[11px] text-[#71717A]">
                  Powers fast Gemini 2.5 Flash vision &amp; JSON (1,500 free requests/day) so
                  Style Decoding and Storyline Digitization never hit OpenRouter 429 rate limits.
                </p>
              </div>

              {/* Model */}
              <div className="space-y-2">
                <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#A1A1AA]">
                  Vision, Storyline &amp; Prompt Model
                </label>
                <input
                  type="text"
                  value={visionModel}
                  onChange={(e) => setVisionModel(e.target.value)}
                  className="w-full rounded-lg bg-white/[0.04] px-3.5 py-2 text-xs font-mono text-[#F4F4F5] focus:bg-white/[0.06] focus:outline-none"
                  placeholder="google/gemma-4-26b-a4b-it:free"
                />
                <div className="flex flex-wrap gap-1.5">
                  {RECOMMENDED_VISION_MODELS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setVisionModel(m.id)}
                      className={`rounded-md px-2.5 py-1 font-mono text-[11px] transition ${
                        visionModel === m.id
                          ? "bg-[#FAFAFA] text-[#09090B] font-semibold"
                          : "bg-white/[0.04] text-[#A1A1AA] hover:bg-white/[0.08] hover:text-[#F4F4F5]"
                      }`}
                    >
                      {m.id}
                    </button>
                  ))}
                </div>
              </div>

              {/* Default Aspect Ratio */}
              <div className="space-y-2">
                <label className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#A1A1AA]">
                  Default Aspect Ratio
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {ASPECT_RATIOS.map((ratio) => (
                    <button
                      key={ratio}
                      type="button"
                      onClick={() => setAspectRatio(ratio)}
                      className={`rounded-md px-3 py-1.5 font-mono text-xs transition ${
                        aspectRatio === ratio
                          ? "bg-[#FAFAFA] text-[#09090B] font-semibold"
                          : "bg-white/[0.04] text-[#A1A1AA] hover:bg-white/[0.08] hover:text-[#F4F4F5]"
                      }`}
                    >
                      {ratio}
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs text-[#8E8E98]">
                  Customize how AI writes Style Bibles, Frame Prompts, Scene Prompts, and AI
                  Polishes across your whole studio.
                </p>
                <button
                  type="button"
                  onClick={() => setTuning(DEFAULT_PROMPT_TUNING)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md bg-white/[0.05] px-2.5 py-1 text-[11px] font-medium text-[#A1A1AA] hover:bg-white/[0.1] hover:text-[#FAFAFA]"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset Defaults
                </button>
              </div>

              {/* Background Visual Style */}
              <div className="space-y-1.5">
                <label className="block font-mono text-[10.5px] uppercase tracking-[0.1em] text-sky-400">
                  Background Visual Style Rule
                </label>
                <textarea
                  rows={3}
                  value={tuning.backgroundStyle}
                  onChange={(e) => setTuning({ ...tuning, backgroundStyle: e.target.value })}
                  className="w-full rounded-lg bg-white/[0.04] p-3 text-xs leading-relaxed text-[#F4F4F5] focus:bg-white/[0.06] focus:outline-none"
                />
              </div>

              {/* Character Visual Style */}
              <div className="space-y-1.5">
                <label className="block font-mono text-[10.5px] uppercase tracking-[0.1em] text-emerald-400">
                  Character Visual Style Rule
                </label>
                <textarea
                  rows={3}
                  value={tuning.characterStyle}
                  onChange={(e) => setTuning({ ...tuning, characterStyle: e.target.value })}
                  className="w-full rounded-lg bg-white/[0.04] p-3 text-xs leading-relaxed text-[#F4F4F5] focus:bg-white/[0.06] focus:outline-none"
                />
              </div>

              {/* Custom Director Instructions */}
              <div className="space-y-1.5">
                <label className="block font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#A1A1AA]">
                  Custom Fine-Tuning Instructions
                </label>
                <textarea
                  rows={3}
                  value={tuning.customInstructions}
                  onChange={(e) => setTuning({ ...tuning, customInstructions: e.target.value })}
                  placeholder="e.g. Always specify golden morning light, gentle slow camera pans, Indian school uniforms, expressive eyes..."
                  className="w-full rounded-lg bg-white/[0.04] p-3 text-xs leading-relaxed text-[#F4F4F5] placeholder:text-[#52525B] focus:bg-white/[0.06] focus:outline-none"
                />
              </div>

              {/* Banned Words */}
              <div className="space-y-1.5">
                <label className="block font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#A1A1AA]">
                  Banned Words &amp; Negative Rules
                </label>
                <input
                  type="text"
                  value={tuning.bannedWords}
                  onChange={(e) => setTuning({ ...tuning, bannedWords: e.target.value })}
                  className="w-full rounded-lg bg-white/[0.04] px-3 py-2 text-xs text-[#F4F4F5] focus:bg-white/[0.06] focus:outline-none"
                />
              </div>

              {/* Detail Level + Creativity Slider */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div className="space-y-1.5">
                  <label className="block font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#A1A1AA]">
                    Prompt Detail Level
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: "concise", label: "Concise" },
                        { id: "balanced", label: "Balanced" },
                        { id: "rich", label: "Rich" },
                      ] as Array<{ id: PromptDetailLevel; label: string }>
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setTuning({ ...tuning, detailLevel: opt.id })}
                        className={`rounded-md py-1.5 text-xs font-medium transition ${
                          tuning.detailLevel === opt.id
                            ? "bg-[#FAFAFA] text-[#09090B] font-semibold"
                            : "bg-white/[0.04] text-[#A1A1AA] hover:bg-white/[0.08]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-[#A1A1AA]">
                      Creativity (Temperature)
                    </label>
                    <span className="font-mono text-xs text-sky-400 tabular-nums">
                      {tuning.temperature.toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={0.9}
                    step={0.05}
                    value={tuning.temperature}
                    onChange={(e) =>
                      setTuning({ ...tuning, temperature: parseFloat(e.target.value) })
                    }
                    className="w-full accent-sky-400 cursor-pointer"
                  />
                  <div className="flex justify-between font-mono text-[10px] text-[#71717A]">
                    <span>Consistent (0.1)</span>
                    <span>Expressive (0.9)</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/[0.06]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-3.5 py-2 text-xs font-medium text-[#A1A1AA] hover:bg-white/[0.06] hover:text-[#F4F4F5]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#FAFAFA] px-4 py-2 text-xs font-semibold text-[#09090B] transition hover:bg-[#E4E4E7] disabled:opacity-50"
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
