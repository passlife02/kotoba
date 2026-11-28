import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  GraduationCap,
  RotateCcw,
  Sparkles,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import { AudioButton } from "../components/AudioButton";
import { EmptyState } from "../components/EmptyState";
import { Ruby } from "../components/Ruby";
import { api } from "../lib/api";
import { useApp } from "../lib/app-context";
import { playOrSpeak } from "../lib/audio";
import { levelClass } from "../lib/utils";
import type { Level, Segment, Word } from "../lib/types";

type Phase = "setup" | "loading" | "test" | "reveal" | "done";

const COUNT_OPTIONS = [10, 20, 30];

const RATING_META = [
  { rating: 1, label: "忘记了", tone: "again" },
  { rating: 2, label: "有点难", tone: "hard" },
  { rating: 3, label: "记住了", tone: "good" },
  { rating: 4, label: "太简单", tone: "easy" },
] as const;

function blanked(segments: Segment[]): Segment[] {
  const out: Segment[] = [];
  let done = false;
  for (const segment of segments) {
    if (segment.hi && !done) {
      done = true;
      out.push({ t: "＿＿＿", blank: true });
    } else {
      out.push(segment);
    }
  }
  return out;
}

export function StudyPage() {
  const { settings, dashboard, refreshDashboard, toast, meta } = useApp();
  const navigate = useNavigate();
  const [phase, setPhase] = useState<Phase>("setup");
  const [count, setCount] = useState(20);
  const [items, setItems] = useState<Word[]>([]);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const startedAt = useRef<number>(Date.now());
  const cardShownAt = useRef<number>(Date.now());
  const sessionSaved = useRef(false);

  const targets = settings["study.targetLevels"]?.length ? settings["study.targetLevels"] : (["N5"] as Level[]);

  const start = useCallback(async () => {
    setPhase("loading");
    setError(null);
    try {
      const data = await api.queue("new", count);
      setItems(data.items);
      setRemaining(data.meta.remaining ?? null);
      setIndex(0);
      setSelected(null);
      setCorrectCount(0);
      sessionSaved.current = false;
      startedAt.current = Date.now();
      cardShownAt.current = Date.now();
      setPhase(data.items.length ? "test" : "done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "无法开始学习");
      setPhase("setup");
    }
  }, [count]);

  const current = items[index];

  useEffect(() => {
    if (phase !== "test" && phase !== "reveal") return;
    if (current && settings["study.autoAudio"]) {
      const timer = window.setTimeout(() => {
        void playOrSpeak(current.audio, current.kana, {
          rate: Number(settings["audio.ttsRate"]) || 0.95,
          voiceURI: settings["audio.ttsVoice"] || undefined,
        });
      }, 260);
      return () => window.clearTimeout(timer);
    }
  }, [current, phase, settings]);

  useEffect(() => {
    if (phase !== "setup" && phase !== "done") return;
    void refreshDashboard();
  }, [phase, refreshDashboard]);

  useEffect(() => {
    if (phase !== "done" || sessionSaved.current) return;
    sessionSaved.current = true;
    const endedAt = Date.now();
    void api
      .session({
        kind: "study",
        startedAt: startedAt.current,
        endedAt,
        total: items.length,
        correct: correctCount,
        newCount: items.length,
        reviewCount: 0,
        durationMs: endedAt - startedAt.current,
      })
      .catch(() => undefined);
  }, [phase, items.length, correctCount]);

  const choose = (key: string) => {
    if (phase !== "test" || !current?.pretest) return;
    setSelected(key);
    const isCorrect = key === current.pretest.answerKey;
    if (isCorrect) setCorrectCount((value) => value + 1);
    setPhase("reveal");
  };

  const rate = async (rating: number) => {
    if (!current || saving) return;
    setSaving(true);
    try {
      await api.grade({
        wordId: current.id,
        rating,
        mode: "study",
        durationMs: Date.now() - cardShownAt.current,
      });
      const next = index + 1;
      if (next >= items.length) {
        setPhase("done");
        void refreshDashboard();
      } else {
        setIndex(next);
        setSelected(null);
        cardShownAt.current = Date.now();
        setPhase("test");
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : "保存失败", "error");
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    if (phase !== "test" && phase !== "reveal") return;
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (phase === "test") {
        const number = Number(event.key);
        if (number >= 1 && number <= 4 && current?.pretest?.options[number - 1]) {
          event.preventDefault();
          choose(current.pretest.options[number - 1].key);
        }
      } else if (phase === "reveal") {
        const number = Number(event.key);
        if (number >= 1 && number <= 4) {
          event.preventDefault();
          void rate(number);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, current, saving]);

  const progress = items.length ? (index / items.length) * 100 : 0;

  if (phase === "setup") {
    return (
      <div className="study-shell">
        <section className="card card-pad">
          <div className="card-head">
            <div>
              <div className="page-kicker">NEW WORDS</div>
              <div className="card-title" style={{ fontSize: 22, marginTop: 4 }}>
                新学 · 先测后学
              </div>
              <div className="card-sub">先看例句与选项，猜出词义；再对照词条，最后用四档自评交给 FSRS 安排复习。</div>
            </div>
            <span className="badge soft">{targets.join(" · ")}</span>
          </div>

          <div className="setting-row" style={{ borderBottom: "1px solid var(--line)" }}>
            <div className="setting-info">
              <b>本轮词数</b>
              <span>今天还可学 {dashboard?.plan.newRemaining ?? "—"} 个新词；每天上限 {dashboard?.plan.dailyNew ?? 20} 个。</span>
            </div>
            <div className="seg">
              {COUNT_OPTIONS.map((option) => (
                <button key={option} type="button" className={count === option ? "active" : ""} onClick={() => setCount(option)}>
                  {option}
                </button>
              ))}
            </div>
          </div>

          <div className="setting-row">
            <div className="setting-info">
              <b>学习目标</b>
              <span>在设置里可以调整 JLPT 等级与每日新词上限。</span>
            </div>
            <button type="button" className="btn ghost sm" onClick={() => navigate("/settings")}>
              修改目标
            </button>
          </div>

          {error ? <div className="error-box" style={{ marginTop: 12 }}>{error}</div> : null}

          <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
            <button type="button" className="btn primary lg" onClick={() => void start()} disabled={(dashboard?.plan.newRemaining ?? 0) <= 0}>
              <GraduationCap size={17} />
              开始本轮（{count} 词）
              <ArrowRight size={16} />
            </button>
            <button type="button" className="btn ghost lg" onClick={() => navigate("/review")}>
              <RotateCcw size={16} />
              先复习
            </button>
          </div>
          {(dashboard?.plan.newRemaining ?? 0) <= 0 ? (
            <p className="muted" style={{ fontSize: 12, marginTop: 10 }}>
              今天的新词已经学完，去复习或小测巩固一下；也可以在设置里提高每日上限。
            </p>
          ) : null}
        </section>

        <section className="card card-pad" style={{ marginTop: 16 }}>
          <div className="card-title" style={{ marginBottom: 10 }}>
            学习流程
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
            {[
              { icon: <Sparkles size={16} />, title: "先猜一次", text: "看例句空格和四个释义，先判断词义。" },
              { icon: <BookOpen size={16} />, title: "核对词条", text: "读音、音调、词性、例句一次看全。" },
              { icon: <RotateCcw size={16} />, title: "四档自评", text: "FSRS 按记忆强度安排下次复习。" },
            ].map((step) => (
              <div key={step.title} style={{ padding: 14, borderRadius: 14, background: "color-mix(in srgb, var(--ink) 4%, transparent)" }}>
                <div style={{ color: "var(--brand-ink)", marginBottom: 6 }}>{step.icon}</div>
                <b style={{ fontSize: 13 }}>{step.title}</b>
                <p className="muted" style={{ fontSize: 11.5, margin: "4px 0 0", lineHeight: 1.6 }}>
                  {step.text}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  if (phase === "loading") {
    return (
      <div className="study-shell">
        <div className="skeleton" style={{ height: 60, marginBottom: 12 }} />
        <div className="skeleton" style={{ height: 380 }} />
      </div>
    );
  }

  if (phase === "done") {
    const minutes = Math.max(1, Math.round((Date.now() - startedAt.current) / 60000));
    return (
      <div className="study-shell">
        <section className="card session-summary">
          <div className="empty-icon" style={{ width: 64, height: 64 }}>
            <CheckCircle2 size={30} />
          </div>
          <h2>本轮完成</h2>
          <p className="muted" style={{ fontSize: 12.5, margin: 0 }}>
            新学的词已经进入 FSRS 队列，稍后回来复习一次，记忆会更稳。
          </p>
          <div className="summary-grid">
            <div className="summary-cell">
              <b>{items.length}</b>
              <span>学完词数</span>
            </div>
            <div className="summary-cell">
              <b>{items.length ? Math.round((correctCount / items.length) * 100) : 0}%</b>
              <span>先测正确率</span>
            </div>
            <div className="summary-cell">
              <b>{minutes}</b>
              <span>用时（分钟）</span>
            </div>
          </div>
          <div style={{ display: "flex", gap: 10, marginTop: 8 }}>
            <button type="button" className="btn primary" onClick={() => navigate("/review")}>
              <RotateCcw size={15} />
              去复习
            </button>
            <button type="button" className="btn ghost" onClick={() => setPhase("setup")}>
              再来一轮
            </button>
            <button type="button" className="btn ghost" onClick={() => navigate("/")}>
              回学习台
            </button>
          </div>
        </section>
      </div>
    );
  }

  if (!current) {
    return (
      <div className="study-shell">
        <div className="card">
          <EmptyState
            icon={<GraduationCap size={22} />}
            title="今天的新词已经学完"
            description="去复习到期卡片，或者做一轮小测；也可以在设置里提高每日新词上限。"
            action={
              <div style={{ display: "flex", gap: 8 }}>
                <button type="button" className="btn primary sm" onClick={() => navigate("/review")}>
                  去复习
                </button>
                <button type="button" className="btn ghost sm" onClick={() => navigate("/settings")}>
                  调整上限
                </button>
              </div>
            }
          />
        </div>
      </div>
    );
  }

  const pretest = current.pretest;
  const promptSegments = current.promptSentence?.segments?.length
    ? blanked(current.promptSentence.segments)
    : [{ t: "＿＿＿", blank: true }] as Segment[];
  const selectedWrong = selected !== null && pretest && selected !== pretest.answerKey;
  const isCorrect = selected !== null && pretest && selected === pretest.answerKey;

  return (
    <div className="study-shell">
      <div className="study-top">
        <span className="study-count">
          {index + 1} / {items.length}
        </span>
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${progress}%` }} />
        </div>
        <span className="study-count">正确 {correctCount}</span>
      </div>

      <section className="study-card">
        <div className="study-prompt">
          <span className="study-word" lang="ja">
            {current.headword}
          </span>
          <AudioButton file={current.audio} text={current.kana || current.headword} />
          <span className="study-kana">{current.kana}</span>
          <span className={levelClass(current.level)}>{current.level}</span>
          {current.posLabels?.length ? <span className="badge soft">{current.posLabels[0]}</span> : null}
        </div>

        <div className="study-sentence">
          <Ruby segments={promptSegments} highlight={false} />
        </div>

        {pretest ? (
          <div className="options" role="group" aria-label="选择词义">
            {pretest.options.map((option, optionIndex) => {
              const chosen = selected === option.key;
              const correct = option.key === pretest.answerKey;
              const className = [
                "option",
                selected && correct ? "correct" : "",
                selected && chosen && !correct ? "wrong" : "",
                selected && !chosen && !correct ? "dim" : "",
              ]
                .filter(Boolean)
                .join(" ");
              return (
                <button
                  key={option.key}
                  type="button"
                  className={className}
                  onClick={() => choose(option.key)}
                  disabled={selected !== null}
                >
                  <span className="key">{optionIndex + 1}</span>
                  <span>{option.label}</span>
                </button>
              );
            })}
          </div>
        ) : null}

        {phase === "reveal" ? (
          <div className="study-reveal">
            <div className="reveal-grid">
              <span className="kv">
                <b>读音</b>
                {current.kana}
              </span>
              {current.pitch ? (
                <span className="kv">
                  <b>音调</b>
                  {current.pitch}
                </span>
              ) : null}
              <span className="kv">
                <b>词性</b>
                {current.posLabels?.join("、") || current.pos}
              </span>
              {current.freqClass ? (
                <span className="kv">
                  <b>词频</b>
                  {current.freqClass}
                </span>
              ) : null}
            </div>
            <div className="reveal-def">{current.defSC}</div>
            {current.plus ? <div className="muted" style={{ fontSize: 12, marginBottom: 8 }}>{current.plus}</div> : null}
            <div className="sentence-list">
              {(current.sentences || []).slice(0, 3).map((sentence) => (
                <div className="sentence" key={sentence.id}>
                  <div className="sentence-head">
                    <span className={`sentence-type ${sentence.type === "関" ? "related" : sentence.type === "対" ? "antonym" : ""}`}>
                      {sentence.type === "例" ? "例句" : sentence.type === "関" ? "关联" : "反义"}
                    </span>
                    <span style={{ marginLeft: "auto" }}>
                      <AudioButton file={sentence.audio} text={sentence.kanji} size="sm" tone="plain" />
                    </span>
                  </div>
                  <div className="sentence-jp">
                    <Ruby segments={sentence.segments?.length ? sentence.segments : [{ t: sentence.kanji }]} />
                  </div>
                  {sentence.defSC ? <div className="sentence-cn">{sentence.defSC}</div> : null}
                </div>
              ))}
            </div>
            <div className="rating-bar">
              {RATING_META.map((item) => (
                <button
                  key={item.rating}
                  type="button"
                  className={`rating-btn ${item.tone}`}
                  onClick={() => void rate(item.rating)}
                  disabled={saving}
                >
                  <span>{item.label}</span>
                  <small>{current.preview?.[String(item.rating)]?.label || ""}</small>
                  <span className="kbd">{item.rating}</span>
                </button>
              ))}
            </div>
            {selected ? (
              <p className="muted" style={{ fontSize: 11.5, marginTop: 10, display: "flex", alignItems: "center", gap: 6 }}>
                {isCorrect ? <CheckCircle2 size={14} style={{ color: "var(--green)" }} /> : <XCircle size={14} style={{ color: "var(--red)" }} />}
                {isCorrect ? "先测答对，说明这个词你已经有点印象了。" : selectedWrong ? "先测答错没关系，看看例句再自评一次。" : ""}
              </p>
            ) : null}
          </div>
        ) : null}
      </section>

      <div className="study-foot">
        <span className="muted" style={{ fontSize: 11 }}>
          {phase === "test" ? "按 1-4 选择释义" : "按 1-4 自评，继续下一个词"}
        </span>
        <span className="muted" style={{ fontSize: 11 }}>
          今日剩余 {remaining ?? "—"} 个新词 · 目标 {targets.join(" / ")}
        </span>
      </div>
    </div>
  );
}

export default StudyPage;
