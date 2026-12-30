export interface ColorSwatch {
  name: string;
  hex: string;
  usage: string;
}

export interface CharacterSheet {
  id: string;
  name: string;
  visualDescription: string;
  clothing: string;
  colors: string;
  distinctiveTraits: string;
}

export interface StyleBible {
  artMedium: string;
  colorPalette: ColorSwatch[];
  lineworkAndTexture: string;
  lightingAndMood: string;
  compositionRules: string;
  typographyAndLayout: string;
  characters: CharacterSheet[];
  styleLockPrompt: string;
  negativeConstraints: string;
  decodedAt: string;
  decodedBy: string;
}

export interface ReferencePage {
  id: string;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  pageNumber: number;
  caption: string;
  uploadedBy: string;
  uploadedAt: string;
  url: string;
}

export interface RhymeStanza {
  id: string;
  stanzaNumber: number;
  text: string;
  rhymeScheme: string;
  rhythmNotes: string;
  visualCue: string;
  pageRef: string;
}

export interface StorySubscene {
  id: string;
  code: string; // e.g. "1A", "1B"
  title: string;
  storylineBeat: string;
  rhymeLines: string;
  rhythmNotes: string;
  visualAction: string;
  pageRef: string;
}

export interface StoryScene {
  id: string;
  sceneNumber: number;
  title: string;
  setting: string;
  mood: string;
  summary: string;
  subscenes: StorySubscene[];
}

export interface DigitizedContent {
  storySummary: string;
  fullText: string;
  scenes: StoryScene[];
  rhymes: RhymeStanza[]; // kept for backward compatibility with existing chapters
  digitizedAt: string;
  digitizedBy: string;
}

export interface FrameBeat {
  id: string;
  index: number;
  sceneNumber?: number;
  sceneTitle?: string;
  subsceneCode?: string;
  title: string;
  storylineBeat?: string;
  rhymeLine: string;
  durationSeconds: number;
  aspectRatio: string;
  cameraMovement: string;
  transitionType: string;
  framePromptTemplate: string;
  scenePromptTemplate: string;
  transitionPromptTemplate: string;
  audioScript?: string;
  placeholders: Record<string, string>;
}

export interface Chapter {
  id: string;
  number: number;
  title: string;
  notes: string;
  referencePages: ReferencePage[];
  digitizedContent: DigitizedContent | null;
  frames: FrameBeat[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  authorName: string;
  chapterId?: string;
  content: string;
  createdAt: string;
}

export interface BookProject {
  id: string;
  title: string;
  author: string;
  ageGroup: string;
  description: string;
  styleBible: StyleBible | null;
  chapters: Chapter[];
  chatMessages: ChatMessage[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type PromptDetailLevel = "concise" | "balanced" | "rich";

export interface PromptTuningConfig {
  backgroundStyle: string;
  characterStyle: string;
  customInstructions: string;
  bannedWords: string;
  temperature: number;
  detailLevel: PromptDetailLevel;
}

export interface AppSettings {
  openRouterApiKey: string;
  geminiApiKey: string;
  visionModel: string;
  defaultAspectRatio: string;
  promptTuning: PromptTuningConfig;
}

export interface PublicAppSettings {
  hasApiKey: boolean;
  maskedApiKey: string;
  envKeyActive: boolean;
  hasGeminiKey: boolean;
  maskedGeminiKey: string;
  visionModel: string;
  defaultAspectRatio: string;
  promptTuning: PromptTuningConfig;
}

export interface DatabaseSchema {
  projects: BookProject[];
}

export const DEFAULT_VISION_MODEL = "google/gemma-4-26b-a4b-it:free";
export const DEFAULT_ASPECT_RATIO = "16:9";

export const DEFAULT_PROMPT_TUNING: PromptTuningConfig = {
  backgroundStyle:
    "Soft, airy hand-painted watercolor washes on subtle cold-press paper texture — pale pastel skies, misty wet-on-wet distant trees with feathered edges, rolling sage and meadow-green hills with delicate pigment blooms, loose organic wildflowers, and diffused warm daylight.",
  characterStyle:
    "Clean, polished 2D digital animation characters (NOT watercolor — no bleeding paint edges on characters): smooth matte soft-airbrush shading, crisp clean silhouettes with delicate muted brown outlines, appealing children's animation proportions (~1:3 head-to-body ratio), large expressive dark eyes with bright white catchlights, soft rosy cheeks, finely textured layered hair strands, and crisp clean clothing folds.",
  customInstructions:
    "Always write prompts for a full-bleed widescreen 2D animation video frame landscape. Keep camera motion gentle and child-friendly. Include smooth cinematic transitions directly at the end of each Scene prompt.",
  bannedWords:
    "picture book, storybook, book page, page turn, page-turn, spread, text, captions, subtitles, letters, speech bubbles, watermarks, 3D CGI",
  temperature: 0.4,
  detailLevel: "balanced",
};

export const RECOMMENDED_VISION_MODELS = [
  { id: "google/gemma-4-26b-a4b-it:free", label: "Gemma 4 26B Vision (Free — Fast & Reliable)" },
  { id: "particle-ai/particle-1:free", label: "Particle 1 Vision (Free — Fast JSON)" },
  { id: "google/gemma-4-31b-it:free", label: "Gemma 4 31B Vision (Free — $0 credits)" },
  { id: "deepseek/deepseek-v4.1-flash-1214", label: "DeepSeek V4.1 Flash (Ultra-Low Cost Vision)" },
  { id: "google/gemini-3.8-flash", label: "Gemini 3.8 Flash (Paid — Fast Vision)" },
];

export const ASPECT_RATIOS = ["16:9", "4:3", "3:2", "1:1", "9:16", "2:3"];
