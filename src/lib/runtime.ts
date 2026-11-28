export const APP_MODE: "local" | "server" =
  import.meta.env.VITE_APP_MODE === "local" ? "local" : "server";

export const IS_LOCAL = APP_MODE === "local";
export const BASE_PATH = import.meta.env.BASE_URL || "/";
