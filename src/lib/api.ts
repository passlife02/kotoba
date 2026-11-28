import type { KotobaApi } from "./api-types";
import { httpApi } from "./http-api";
import { localApi } from "./local/backend";
import { APP_MODE, IS_LOCAL } from "./runtime";

export const api: KotobaApi = IS_LOCAL ? localApi : httpApi;
export const apiMode: "server" | "local" = APP_MODE;
export { APP_MODE, IS_LOCAL };
export type { KotobaApi };
export type {
  AiHistoryResponse,
  ChatMessage,
  Facets,
  GradePayload,
  KotobaApi as KotobaApiContract,
  MediaStatus,
  QuizParams,
  SessionPayload,
  SettingsResponse,
  WordQuery,
} from "./api-types";
