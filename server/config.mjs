import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
export const DATA_DIR = path.join(ROOT, "data");
export const DB_PATH = process.env.DB_PATH || path.join(DATA_DIR, "app.db");
export const SEED_JSON = path.join(DATA_DIR, "jlpt.json");
export const MEDIA_MANIFEST = path.join(DATA_DIR, "media-manifest.json");
export const PORT = Number(process.env.PORT || 5178);
export const HOST = process.env.HOST || "127.0.0.1";

/** Where deck audio lives; env or app settings may point at the original deck folder. */
export const DEFAULT_MEDIA_ROOT = process.env.MEDIA_ROOT || path.join(ROOT, "media");

export const APP = {
  name: "Kotoba",
  nativeName: "言葉",
  version: "0.1.0",
  tagline: "静かな日本語自習室",
};
