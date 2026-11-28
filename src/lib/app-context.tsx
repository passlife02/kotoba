import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { api } from "./api";
import type { AppSettings, DashboardData, Meta } from "./types";

const FALLBACK_SETTINGS: AppSettings = {
  "profile.name": "",
  "study.targetLevels": ["N5"],
  "study.dailyNew": 20,
  "study.dailyReview": 200,
  "study.autoAudio": true,
  "display.theme": "system",
  "display.ruby": true,
  "display.pitch": true,
  "display.reduceMotion": false,
  "display.wordSize": "md",
  "audio.ttsVoice": "",
  "audio.ttsRate": 0.95,
  "ai.enabled": false,
  "ai.baseUrl": "https://api.deepseek.com/v1",
  "ai.model": "deepseek-chat",
  "ai.apiKey": "",
  "media.root": "",
};

export interface ToastItem {
  id: number;
  message: string;
  type: "info" | "success" | "error";
}

interface AppContextValue {
  meta: Meta | null;
  settings: AppSettings;
  hasApiKey: boolean;
  dashboard: DashboardData | null;
  loading: boolean;
  error: string | null;
  theme: "light" | "dark";
  toggleTheme: () => void;
  refreshDashboard: () => Promise<void>;
  refreshSettings: () => Promise<void>;
  saveSettings: (patch: Partial<AppSettings>) => Promise<boolean>;
  toast: (message: string, type?: ToastItem["type"]) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [meta, setMeta] = useState<Meta | null>(null);
  const [settings, setSettings] = useState<AppSettings>(FALLBACK_SETTINGS);
  const [hasApiKey, setHasApiKey] = useState(false);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const booted = useRef(false);
  const toastId = useRef(0);

  const toast = useCallback((message: string, type: ToastItem["type"] = "info") => {
    toastId.current += 1;
    const id = toastId.current;
    setToasts((list) => [...list.slice(-2), { id, message, type }]);
    window.setTimeout(() => {
      setToasts((list) => list.filter((item) => item.id !== id));
    }, 2800);
  }, []);

  const refreshDashboard = useCallback(async () => {
    try {
      const data = await api.dashboard();
      setDashboard(data);
    } catch {
      /* dashboard is best-effort */
    }
  }, []);

  const refreshSettings = useCallback(async () => {
    try {
      const data = await api.settings();
      setSettings({ ...FALLBACK_SETTINGS, ...data.settings });
      setHasApiKey(data.hasApiKey);
    } catch {
      /* keep defaults */
    }
  }, []);

  useEffect(() => {
    if (booted.current) return;
    booted.current = true;
    (async () => {
      const results = await Promise.allSettled([api.meta(), api.settings(), api.dashboard()]);
      const [metaRes, settingsRes, dashRes] = results;
      if (metaRes.status === "fulfilled") setMeta(metaRes.value);
      else setError(metaRes.reason?.message || "无法连接本地服务");
      if (settingsRes.status === "fulfilled") {
        setSettings({ ...FALLBACK_SETTINGS, ...settingsRes.value.settings });
        setHasApiKey(settingsRes.value.hasApiKey);
      }
      if (dashRes.status === "fulfilled") setDashboard(dashRes.value);
      setLoading(false);
    })();
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const preference = settings["display.theme"];
      const next = preference === "system" ? (media.matches ? "dark" : "light") : preference;
      setTheme(next);
      document.documentElement.dataset.theme = next;
      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) metaTheme.setAttribute("content", next === "dark" ? "#151013" : "#f7f1ef");
    };
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [settings]);

  useEffect(() => {
    document.documentElement.dataset.reduceMotion = settings["display.reduceMotion"] ? "true" : "false";
  }, [settings]);

  const toggleTheme = useCallback(() => {
    const next = theme === "dark" ? "light" : "dark";
    setSettings((current) => ({ ...current, "display.theme": next }));
    void api.saveSettings({ "display.theme": next }).catch(() => undefined);
  }, [theme]);

  const saveSettings = useCallback(
    async (patch: Partial<AppSettings>) => {
      const previous = settings;
      setSettings((current) => ({ ...current, ...patch }));
      try {
        const result = await api.saveSettings(patch);
        setSettings({ ...FALLBACK_SETTINGS, ...result.settings });
        if (patch["ai.apiKey"]) setHasApiKey(Boolean(patch["ai.apiKey"]));
        return true;
      } catch (err) {
        setSettings(previous);
        toast(err instanceof Error ? err.message : "保存失败", "error");
        return false;
      }
    },
    [settings, toast],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      meta,
      settings,
      hasApiKey,
      dashboard,
      loading,
      error,
      theme,
      toggleTheme,
      refreshDashboard,
      refreshSettings,
      saveSettings,
      toast,
    }),
    [
      meta,
      settings,
      hasApiKey,
      dashboard,
      loading,
      error,
      theme,
      toggleTheme,
      refreshDashboard,
      refreshSettings,
      saveSettings,
      toast,
    ],
  );

  return (
    <AppContext.Provider value={value}>
      {children}
      <div className="toast-host" aria-live="polite">
        {toasts.map((item) => (
          <div key={item.id} className={`toast ${item.type === "info" ? "" : item.type}`}>
            {item.message}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error("useApp must be used inside AppProvider");
  return context;
}
