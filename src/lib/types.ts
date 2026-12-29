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

export interface DigitizedContent {
  storySummary: string;
  fullText: string;
  rhymes: RhymeStanza[];
  digitizedAt: string;
  digitizedBy: string;
}

export interface GeneratedFrameImage {
  id: string;
  filename: string;
  url: string;
  promptUsed: string;
  model: string;
  aspectRatio: string;
  referencePageIds: string[];
  createdBy: string;
  createdAt: string;
}

export interface FrameBeat {
  id: string;
  index: number;
  title: string;
  rhymeLine: string;
  durationSeconds: number;
  aspectRatio: string;
  cameraMovement: string;
  transitionType: string;
  framePromptTemplate: string;
  scenePromptTemplate: string;
  transitionPromptTemplate: string;
  placeholders: Record<string, string>;
  referencePageIds: string[];
  generatedImages: GeneratedFrameImage[];
  activeImageId: string | null;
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

export type ImageProvider = "pollinations" | "aihorde" | "openrouter" | "gemini" | "huggingface";

export interface AppSettings {
  openRouterApiKey: string;
  geminiApiKey: string;
  huggingFaceApiKey: string;
  aiHordeApiKey: string;
  imageProvider: ImageProvider;
  visionModel: string;
  imageModel: string;
  geminiImageModel: string;
  hfImageModel: string;
  pollinationsModel: string;
  aiHordeModel: string;
  defaultAspectRatio: string;
}

export interface PublicAppSettings {
  hasApiKey: boolean;
  maskedApiKey: string;
  envKeyActive: boolean;
  hasGeminiKey: boolean;
  maskedGeminiKey: string;
  hasHfKey: boolean;
  maskedHfKey: string;
  hasAiHordeKey: boolean;
  maskedAiHordeKey: string;
  imageProvider: ImageProvider;
  visionModel: string;
  imageModel: string;
  geminiImageModel: string;
  hfImageModel: string;
  pollinationsModel: string;
  aiHordeModel: string;
  defaultAspectRatio: string;
}

export interface DatabaseSchema {
  projects: BookProject[];
}

export const DEFAULT_VISION_MODEL = "google/gemma-4-26b-a4b-it:free";
export const DEFAULT_IMAGE_MODEL = "google/gemini-3.1-flash-lite-image";
export const DEFAULT_GEMINI_IMAGE_MODEL = "gemini-2.5-flash-image";
export const DEFAULT_HF_IMAGE_MODEL = "black-forest-labs/FLUX.1-schnell";
export const DEFAULT_POLLINATIONS_MODEL = "flux";
export const DEFAULT_AI_HORDE_MODEL = "AlbedoBase XL (SDXL)";
export const DEFAULT_ASPECT_RATIO = "16:9";

export const RECOMMENDED_VISION_MODELS = [
  { id: "google/gemma-4-26b-a4b-it:free", label: "Gemma 4 26B Vision (Free — Fast & Reliable)" },
  { id: "particle-ai/particle-1:free", label: "Particle 1 Vision (Free — Fast JSON)" },
  { id: "google/gemma-4-31b-it:free", label: "Gemma 4 31B Vision (Free — $0 credits)" },
  { id: "deepseek/deepseek-v4.1-flash-1214", label: "DeepSeek V4.1 Flash (Ultra-Low Cost Vision)" },
  { id: "google/gemini-3.8-flash", label: "Gemini 3.8 Flash (Paid — Fast Vision)" },
];

export const RECOMMENDED_IMAGE_MODELS = [
  { id: "black-forest-labs/flux-3-1-image", label: "FLUX 3.1 Image (Up to 10 Ref Images — 1-to-1 Lock)" },
  { id: "black-forest-labs/flux.2-klein-4b", label: "FLUX.2 Klein 4B (Fast & Economical Ref Gen)" },
  { id: "qwen/qwen-image-3", label: "Qwen Image 3 (Detailed 2D Storybook & Text)" },
  { id: "qwen/qwen-image-2.1-turbo", label: "Qwen Image 2.1 Turbo (Fast 2D Illustration)" },
  { id: "recraft/recraft-v4-styles", label: "Recraft v4 Styles (2D Style-Locked Illustration)" },
  { id: "google/gemini-3.1-flash-lite-image", label: "Gemini 3.1 Flash Lite Image (Low-Cost 1-to-1)" },
  { id: "google/gemini-nano-banana-3", label: "Gemini Nano Banana 3 (Flagship 1-to-1)" },
];

export const RECOMMENDED_GEMINI_IMAGE_MODELS = [
  { id: "gemini-2.5-flash-image", label: "Gemini 2.5 Flash Image (1-to-1 Ref Style Lock)" },
  { id: "gemini-3.1-flash-image-preview", label: "Gemini 3.1 Flash Image Preview" },
  { id: "gemini-2.0-flash-exp-image-generation", label: "Gemini 2.0 Flash Exp Image Gen" },
];

export const RECOMMENDED_HF_IMAGE_MODELS = [
  { id: "black-forest-labs/FLUX.1-schnell", label: "FLUX.1 Schnell (Fast 2D Generation)" },
  { id: "Qwen/Qwen-Image", label: "Qwen Image (Detailed 2D Illustrations & Text)" },
  { id: "Tongyi-MAI/Z-Image-Turbo", label: "Z-Image Turbo (Fast & Economical)" },
  { id: "stabilityai/stable-diffusion-3-medium-diffusers", label: "Stable Diffusion 3 Medium" },
];

export const RECOMMENDED_POLLINATIONS_MODELS = [
  { id: "flux", label: "FLUX (High-Quality 2D Storybook — Free, No Card)" },
  { id: "turbo", label: "Turbo (Ultra-Fast Generation — Free, No Card)" },
];

export const RECOMMENDED_AI_HORDE_MODELS = [
  { id: "AlbedoBase XL (SDXL)", label: "AlbedoBase XL (Clean 2D Storybook)" },
  { id: "Flux.1-Schnell fp8 (Compact)", label: "FLUX.1 Schnell (Open-Source FLUX)" },
  { id: "Z-Image-Turbo", label: "Z-Image Turbo (Fast Open-Source)" },
  { id: "Qwen-Image_fp8", label: "Qwen Image (Detailed 2D & Text)" },
  { id: "Anima-Turbo-v1.1", label: "Anima Turbo (2D Illustration)" },
  { id: "Dreamshaper", label: "Dreamshaper (Painterly Storybook)" },
];

export const ASPECT_RATIOS = ["16:9", "4:3", "3:2", "1:1", "9:16", "2:3"];
