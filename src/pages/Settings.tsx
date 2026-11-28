import {
  CheckCircle2,
  Database,
  Download,
  HardDrive,
  KeyRound,
  Loader2,
  Palette,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  Volume2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Modal } from "../components/Modal";
import { api } from "../lib/api";
import { useApp } from "../lib/app-context";
import { listJapaneseVoices } from "../lib/audio";
import { cn, formatDate } from "../lib/utils";
import { IS_LOCAL } from "../lib/runtime";
import type { AppSettings, Level } from "../lib/types";

const LEVELS: Level[] = ["N5", "N4", "N3", "N2", "N1"];

const SECTIONS = [
  { id: "profile", label: "个人资料" },
  { id: "study", label: "学习目标" },
  { id: "display", label: "外观与显示" },
  { id: "audio", label: "发音" },
  { id: "ai", label: "AI 私教" },
  { id: "data", label: "数据与媒体" },
  { id: "about", label: "关于与许可" },
];

export function SettingsPage() {
  const { settings, saveSettings, hasApiKey, meta, refreshSettings, refreshDashboard, toast } = useApp();
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [activeSection, setActiveSection] = useState("profile");
  const [voices, setVoices] = useState<{ uri: string; name: string }[]>([]);
  const [media, setMedia] = useState<{ root: string; configured: boolean; files: number; defaultRoot?: string } | null>(null);
  const [testResult, setTestResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [testing, setTesting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [resetScope, setResetScope] = useState<"progress" | "all" | null>(null);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  useEffect(() => {
    const load = () => setVoices(listJapaneseVoices());
    load();
    if ("speechSynthesis" in window) {
      window.speechSynthesis.addEventListener("voiceschanged", load);
      return () => window.speechSynthesis.removeEventListener("voiceschanged", load);
    }
    return undefined;
  }, []);

  useEffect(() => {
    api
      .mediaStatus()
      .then((data) => setMedia(data))
      .catch(() => undefined);
  }, []);

  const dirty = useMemo(() => {
    const keys = Object.keys(draft) as (keyof AppSettings)[];
    return keys.some((key) => JSON.stringify(draft[key]) !== JSON.stringify(settings[key]));
  }, [draft, settings]);

  const set = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
  };

  const save = async () => {
    setSaving(true);
    try {
      const patch: Partial<AppSettings> = { ...draft };
      if (apiKeyInput.trim()) patch["ai.apiKey"] = apiKeyInput.trim();
      const ok = await saveSettings(patch);
      if (ok) {
        setApiKeyInput("");
        setTestResult(null);
        toast("设置已保存", "success");
        void refreshDashboard();
      }
    } finally {
      setSaving(false);
    }
  };

  const testAi = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const patch: Partial<AppSettings> = {
        "ai.enabled": draft["ai.enabled"],
        "ai.baseUrl": draft["ai.baseUrl"],
        "ai.model": draft["ai.model"],
      };
      if (apiKeyInput.trim()) patch["ai.apiKey"] = apiKeyInput.trim();
      await saveSettings(patch);
      const result = await api.testAi();
      setTestResult({ ok: true, text: `连接成功 · ${result.model}\n${result.content}` });
    } catch (err) {
      setTestResult({ ok: false, text: err instanceof Error ? err.message : "连接失败" });
    } finally {
      setTesting(false);
    }
  };

  const confirmReset = async () => {
    if (!resetScope) return;
    try {
      await api.reset(resetScope);
      setResetScope(null);
      await refreshSettings();
      await refreshDashboard();
      toast(resetScope === "all" ? "已重置全部本地数据" : "学习进度已重置", "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "重置失败", "error");
    }
  };

  const exportBackup = async () => {
    setExporting(true);
    try {
      const blob = await api.exportBackup();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `kotoba-backup-${new Date().toISOString().slice(0, 10)}.json`;
      anchor.click();
      URL.revokeObjectURL(url);
      toast("备份已导出", "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "导出失败", "error");
    } finally {
      setExporting(false);
    }
  };

  const goto = (id: string) => {
    setActiveSection(id);
    document.getElementById(`section-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const toggleLevel = (level: Level) => {
    const current = draft["study.targetLevels"] || [];
    const next = current.includes(level) ? current.filter((item) => item !== level) : [...current, level];
    set("study.targetLevels", next.length ? next : [level]);
  };

  return (
    <div className="settings-grid">
      <nav className="settings-nav" aria-label="设置分类">
        {SECTIONS.map((section) => (
          <button
            key={section.id}
            type="button"
            className={activeSection === section.id ? "active" : ""}
            onClick={() => goto(section.id)}
          >
            {section.label}
          </button>
        ))}
      </nav>

      <div className="settings-sections">
        <section className="card setting-card" id="section-profile">
          <div className="card-head">
            <div>
              <div className="card-title">
                <Sparkles size={14} style={{ marginRight: 6, verticalAlign: -2, color: "var(--brand-ink)" }} />
                个人资料
              </div>
              <div className="card-sub">只保存在本机，不注册账号也能用</div>
            </div>
          </div>
          <div className="setting-row">
            <div className="setting-info">
              <b>昵称</b>
              <span>显示在右上角和欢迎语里</span>
            </div>
            <div className="setting-control">
              <input
                className="input"
                value={draft["profile.name"]}
                onChange={(event) => set("profile.name", event.target.value)}
                placeholder="怎么称呼你？"
              />
            </div>
          </div>
        </section>

        <section className="card setting-card" id="section-study">
          <div className="card-head">
            <div>
              <div className="card-title">
                <Target size={14} style={{ marginRight: 6, verticalAlign: -2, color: "var(--brand-ink)" }} />
                学习目标
              </div>
              <div className="card-sub">新学队列只从所选等级里取词，可以多选</div>
            </div>
          </div>
          <div className="setting-row">
            <div className="setting-info">
              <b>目标等级</b>
              <span>N5 入门 → N1 高级；词库共 10,654 词</span>
            </div>
            <div className="level-checks">
              {LEVELS.map((level) => (
                <button
                  key={level}
                  type="button"
                  className={cn("chip", draft["study.targetLevels"]?.includes(level) && "active")}
                  onClick={() => toggleLevel(level)}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>
          <div className="setting-row">
            <div className="setting-info">
              <b>每日新词上限</b>
              <span>建议 10–30 个；超过 50 个很难长期坚持</span>
            </div>
            <div className="setting-control">
              <input
                className="input"
                type="number"
                min={1}
                max={200}
                value={draft["study.dailyNew"]}
                onChange={(event) => set("study.dailyNew", Number(event.target.value) || 1)}
              />
            </div>
          </div>
          <div className="setting-row">
            <div className="setting-info">
              <b>每日复习上限</b>
              <span>只影响一次拉取的数量，到期卡片不会丢</span>
            </div>
            <div className="setting-control">
              <input
                className="input"
                type="number"
                min={10}
                max={500}
                value={draft["study.dailyReview"]}
                onChange={(event) => set("study.dailyReview", Number(event.target.value) || 10)}
              />
            </div>
          </div>
          <div className="setting-row">
            <div className="setting-info">
              <b>自动播放单词发音</b>
              <span>进入卡片时自动播放，复习时也可以关掉</span>
            </div>
            <button
              type="button"
              className={`switch${draft["study.autoAudio"] ? " on" : ""}`}
              onClick={() => set("study.autoAudio", !draft["study.autoAudio"])}
              aria-label="自动播放"
              aria-pressed={draft["study.autoAudio"]}
            />
          </div>
        </section>

        <section className="card setting-card" id="section-display">
          <div className="card-head">
            <div>
              <div className="card-title">
                <Palette size={14} style={{ marginRight: 6, verticalAlign: -2, color: "var(--brand-ink)" }} />
                外观与显示
              </div>
              <div className="card-sub">日文字体使用系统衬线体，中文与界面用无衬线体</div>
            </div>
          </div>
          <div className="setting-row">
            <div className="setting-info">
              <b>主题</b>
              <span>跟随系统会在日落前后自动切换</span>
            </div>
            <div className="seg">
              {[
                { value: "system", label: "跟随系统" },
                { value: "light", label: "浅色" },
                { value: "dark", label: "深色" },
              ].map((item) => (
                <button
                  key={item.value}
                  type="button"
                  className={draft["display.theme"] === item.value ? "active" : ""}
                  onClick={() => set("display.theme", item.value as AppSettings["display.theme"])}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <div className="setting-row">
            <div className="setting-info">
              <b>振假名</b>
              <span>在汉字上方显示假名读音</span>
            </div>
            <button
              type="button"
              className={`switch${draft["display.ruby"] ? " on" : ""}`}
              onClick={() => set("display.ruby", !draft["display.ruby"])}
              aria-label="振假名"
              aria-pressed={draft["display.ruby"]}
            />
          </div>
          <div className="setting-row">
            <div className="setting-info">
              <b>音调标记</b>
              <span>词条详情显示 ⓪①②③ 这类音调</span>
            </div>
            <button
              type="button"
              className={`switch${draft["display.pitch"] ? " on" : ""}`}
              onClick={() => set("display.pitch", !draft["display.pitch"])}
              aria-label="音调标记"
              aria-pressed={draft["display.pitch"]}
            />
          </div>
          <div className="setting-row">
            <div className="setting-info">
              <b>减少动效</b>
              <span>关闭花瓣、翻卡回弹等动画（系统级 reduce motion 也会生效）</span>
            </div>
            <button
              type="button"
              className={`switch${draft["display.reduceMotion"] ? " on" : ""}`}
              onClick={() => set("display.reduceMotion", !draft["display.reduceMotion"])}
              aria-label="减少动效"
              aria-pressed={draft["display.reduceMotion"]}
            />
          </div>
        </section>

        <section className="card setting-card" id="section-audio">
          <div className="card-head">
            <div>
              <div className="card-title">
                <Volume2 size={14} style={{ marginRight: 6, verticalAlign: -2, color: "var(--brand-ink)" }} />
                发音
              </div>
              <div className="card-sub">优先播放牌组自带的真人 / VOICEPEAK 音频，缺失时用浏览器 TTS</div>
            </div>
          </div>
          <div className="setting-row">
            <div className="setting-info">
              <b>朗读语速</b>
              <span>仅影响 TTS 降级朗读，不影响本地音频</span>
            </div>
            <div className="setting-control">
              <input
                type="range"
                min={0.6}
                max={1.4}
                step={0.05}
                value={draft["audio.ttsRate"]}
                onChange={(event) => set("audio.ttsRate", Number(event.target.value))}
                style={{ width: 160 }}
              />
              <span className="mono" style={{ width: 42, textAlign: "right" }}>
                {Number(draft["audio.ttsRate"]).toFixed(2)}×
              </span>
            </div>
          </div>
          <div className="setting-row">
            <div className="setting-info">
              <b>日语语音</b>
              <span>{voices.length ? `检测到 ${voices.length} 个日语语音` : "当前浏览器没有检测到日语语音，建议使用 Edge"}</span>
            </div>
            <div className="setting-control">
              <select
                className="select"
                value={draft["audio.ttsVoice"]}
                onChange={(event) => set("audio.ttsVoice", event.target.value)}
              >
                <option value="">自动选择</option>
                {voices.map((voice) => (
                  <option key={voice.uri} value={voice.uri}>
                    {voice.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        <section className="card setting-card" id="section-ai">
          <div className="card-head">
            <div>
              <div className="card-title">
                <KeyRound size={14} style={{ marginRight: 6, verticalAlign: -2, color: "var(--brand-ink)" }} />
                AI 私教
              </div>
              <div className="card-sub">任何 OpenAI 兼容接口；密钥只保存在本机 SQLite</div>
            </div>
            <button
              type="button"
              className={`switch${draft["ai.enabled"] ? " on" : ""}`}
              onClick={() => set("ai.enabled", !draft["ai.enabled"])}
              aria-label="启用 AI"
              aria-pressed={draft["ai.enabled"]}
              disabled={IS_LOCAL}
              style={IS_LOCAL ? { opacity: 0.45, cursor: "not-allowed" } : undefined}
            />
          </div>
          {IS_LOCAL ? (
            <div className="error-box" style={{ marginBottom: 12 }}>
              当前是<strong>离线安装版</strong>：不连接在线模型。词库、新学、复习、小测、统计与本地词条讲解都可直接使用；
              需要 AI 对话请在开发版（`npm start` 的 Web 服务）中配置 Base URL 与密钥。
            </div>
          ) : null}
          <div className="setting-row">
            <div className="setting-info">
              <b>Base URL</b>
              <span>例如 https://api.deepseek.com/v1 或 https://api.openai.com/v1</span>
            </div>
            <div className="setting-control">
              <input
                className="input"
                value={draft["ai.baseUrl"]}
                onChange={(event) => set("ai.baseUrl", event.target.value)}
                placeholder="https://api.deepseek.com/v1"
                disabled={IS_LOCAL}
              />
            </div>
          </div>
          <div className="setting-row">
            <div className="setting-info">
              <b>模型</b>
              <span>与接口商提供的模型名一致</span>
            </div>
            <div className="setting-control">
              <input
                className="input"
                value={draft["ai.model"]}
                onChange={(event) => set("ai.model", event.target.value)}
                placeholder="deepseek-chat"
                disabled={IS_LOCAL}
              />
            </div>
          </div>
          <div className="setting-row">
            <div className="setting-info">
              <b>API Key</b>
              <span>{hasApiKey ? "已保存一枚密钥；留空表示不修改" : "尚未保存密钥"}</span>
            </div>
            <div className="setting-control">
              <input
                className="input"
                type="password"
                value={apiKeyInput}
                onChange={(event) => setApiKeyInput(event.target.value)}
                placeholder={hasApiKey ? "••••••（留空不修改）" : "sk-..."}
                autoComplete="off"
                disabled={IS_LOCAL}
              />
            </div>
          </div>
          <div className="setting-row">
            <div className="setting-info">
              <b>连接测试</b>
              <span>会先保存 AI 配置，再发一条最小请求</span>
            </div>
            <div className="setting-control">
              <button type="button" className="btn soft sm" onClick={() => void testAi()} disabled={testing || IS_LOCAL}>
                {testing ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
                {testing ? "测试中…" : "测试连接"}
              </button>
            </div>
          </div>
          {testResult ? (
            <div
              className="error-box"
              style={
                testResult.ok
                  ? { background: "var(--green-soft)", borderColor: "color-mix(in srgb, var(--green) 30%, transparent)", color: "var(--ink)", whiteSpace: "pre-wrap" }
                  : { whiteSpace: "pre-wrap" }
              }
            >
              {testResult.ok ? <CheckCircle2 size={14} style={{ marginRight: 6, verticalAlign: -2, color: "var(--green)" }} /> : null}
              {testResult.text}
            </div>
          ) : null}
        </section>

        <section className="card setting-card" id="section-data">
          <div className="card-head">
            <div>
              <div className="card-title">
                <Database size={14} style={{ marginRight: 6, verticalAlign: -2, color: "var(--brand-ink)" }} />
                数据与媒体
              </div>
              <div className="card-sub">学习记录保存在 data/app.db，音频直接读牌组目录，不复制</div>
            </div>
          </div>
          <div className="setting-row">
            <div className="setting-info">
              <b>音频目录</b>
              <span style={{ wordBreak: "break-all" }}>
                {IS_LOCAL
                  ? "离线安装版使用设备系统 TTS，不读取牌组音频文件。"
                  : media?.root || "未配置（使用浏览器 TTS）"}
              </span>
            </div>
            <div className="setting-control">
              <span className={`badge ${media?.configured ? "soft" : "freq-low"}`}>
                <HardDrive size={12} /> {media?.configured ? `${media.files.toLocaleString()} 个文件` : "未连接"}
              </span>
            </div>
          </div>
          <div className="setting-row">
            <div className="setting-info">
              <b>导出备份</b>
              <span>导出学习进度、复习记录、收藏与设置（不含 API Key）</span>
            </div>
            <div className="setting-control">
              <a
                className="btn ghost sm"
                href="#"
                onClick={(event) => {
                  event.preventDefault();
                  void exportBackup();
                }}
                aria-disabled={exporting}
              >
                {exporting ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
                {exporting ? "导出中…" : "导出 JSON"}
              </a>
            </div>
          </div>
          <div className="setting-row">
            <div className="setting-info">
              <b>重置学习进度</b>
              <span>清空卡片状态、复习记录与错题，保留收藏和设置</span>
            </div>
            <div className="setting-control">
              <button type="button" className="btn danger sm" onClick={() => setResetScope("progress")}>
                <RotateCcw size={13} />
                重置进度
              </button>
            </div>
          </div>
          <div className="setting-row">
            <div className="setting-info">
              <b>清空全部本地数据</b>
              <span>包括收藏、AI 对话历史和设置；不可撤销</span>
            </div>
            <div className="setting-control">
              <button type="button" className="btn danger sm" onClick={() => setResetScope("all")}>
                <Trash2 size={13} />
                全部重置
              </button>
            </div>
          </div>
        </section>

        <section className="card setting-card" id="section-about">
          <div className="card-head">
            <div>
              <div className="card-title">
                <ShieldCheck size={14} style={{ marginRight: 6, verticalAlign: -2, color: "var(--brand-ink)" }} />
                关于与许可
              </div>
              <div className="card-sub">Kotoba 言葉 {meta?.app.version || "0.1.0"} · {IS_LOCAL ? "离线安装版" : "本地服务版"} · 本地优先</div>
            </div>
          </div>
          <div className="about-block">
            <p style={{ marginTop: 0 }}>
              词条、例句、释义与 27,000 余条音频来自 <b>egg rolls · JLPT N1-N5 一万词 v3.5</b>，采用{" "}
              <a href="https://creativecommons.org/licenses/by-nc/4.0/" target="_blank" rel="noreferrer">
                CC BY-NC 4.0
              </a>{" "}
              许可，仅用于个人非商业学习。原项目：
              <a href="https://github.com/5mdld/anki-jlpt-decks" target="_blank" rel="noreferrer">
                github.com/5mdld/anki-jlpt-decks
              </a>
              。
            </p>
            <p>
              复习调度使用开源 FSRS（ts-fsrs）算法；界面参考 Sakurairo 与 VerbaGather 的设计语言，未复制其受保护资产。
            </p>
            <p>
              当前词库：{meta?.counts.words.toLocaleString() || "10,654"} 词 ·{" "}
              {meta?.counts.sentences.toLocaleString() || "18,215"} 条例句。API Key 只保存在本机数据库，不会发送到配置之外的服务。
            </p>
            <p style={{ marginBottom: 0 }}>导出于 {formatDate(Date.now())} · 无账号、无云同步，数据默认不出本机。</p>
          </div>
        </section>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, paddingBottom: 20 }}>
          <button type="button" className="btn ghost" onClick={() => setDraft(settings)} disabled={!dirty}>
            还原
          </button>
          <button type="button" className="btn primary" onClick={() => void save()} disabled={saving || !dirty}>
            {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
            {saving ? "保存中…" : "保存设置"}
          </button>
        </div>
      </div>

      <Modal
        open={Boolean(resetScope)}
        title={resetScope === "all" ? "清空全部本地数据？" : "重置学习进度？"}
        onClose={() => setResetScope(null)}
        footer={
          <>
            <button type="button" className="btn ghost sm" onClick={() => setResetScope(null)}>
              取消
            </button>
            <button type="button" className="btn danger sm" onClick={() => void confirmReset()}>
              确认重置
            </button>
          </>
        }
      >
        <p style={{ margin: 0, fontSize: 13, lineHeight: 1.8 }}>
          {resetScope === "all"
            ? "将删除学习进度、复习记录、错题、收藏、AI 对话和设置。词库与音频文件不会受影响。"
            : "将清空卡片状态、复习记录和错题；收藏与设置会保留。词库与音频文件不会受影响。"}
        </p>
      </Modal>
    </div>
  );
}

export default SettingsPage;
