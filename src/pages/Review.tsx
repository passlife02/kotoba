import { CheckCircle2, Clock3, RotateCcw, Sparkles } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import { AudioButton } from "../components/AudioButton";
import { EmptyState } from "../components/EmptyState";
import { Ruby } from "../components/Ruby";
import { api } from "../lib/api";
import { useApp } from "../lib/app-context";
import { playOrSpeak } from "../lib/audio";
import { levelClass } from "../lib/utils";
import type { Word } from "../lib/types";

const RATINGS = [
  { rating: 1, label: "忘记了", tone: "again" },
  { rating: 2, label: "有点难", tone: "hard" },
  { rating: 3, label: "记住了", tone: "good" },
  { rating: 4, label: "太简单", tone: "easy" },
] as const;

type Phase = "loading" | "empty" | "review" | "done";

export function ReviewPage() {
  const { settings, refreshDashboard, toast } = useApp();
  const navigate = useNavigate();
  const [phase, setPhase] = useState<Phase>("loading");
  const [items, setItems] = useState<Word[]>([]);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [correct, setCorrect] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const cubeRef = useRef<HTMLSpanElement | null>(null);
  const flipRef = useRef<HTMLDivElement | null>(null);
  const startedAt = useRef(Date.now());
  const cardShownAt = useRef(Date.now());
  const sessionSaved = useRef(false);
  const reduceMotion = Boolean(settings["display.reduceMotion"]);

  const current = items[index];

  const load = useCallback(async () => {
    setPhase("loading");
    setError(null);
    try {
      const data = await api.queue("review", 200);
      setItems(data.items);
      setIndex(0);
      setFlipped(false);
      setCorrect(0);
      startedAt.current = Date.now();
      cardShownAt.current = Date.now();
      sessionSaved.current = false;
      setPhase(data.items.length ? "review" : "empty");
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载复习队列失败");
      setPhase("empty");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (phase !== "review" || !current) return;
    if (reduceMotion) return;
    const cube = cubeRef.current;
    if (cube) cube.style.transform = "rotateY(0deg)";
    setFlipped(false);
    if (settings["study.autoAudio"]) {
      const timer = window.setTimeout(() => {
        void playOrSpeak(current.audio, current.kana || current.headword, {
          rate: Number(settings["audio.ttsRate"]) || 0.95,
          voiceURI: settings["audio.ttsVoice"] || undefined,
        });
      }, 200);
      return () => window.clearTimeout(timer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, phase, reduceMotion]);

  const flipTo = (back: boolean) => {
    if (busy || !cubeRef.current) {
      if (busy) return;
    }
    const cube = cubeRef.current;
    if (!cube) return;
    if (reduceMotion) {
      cube.style.transform = back ? "rotateY(180deg)" : "rotateY(0deg)";
      setFlipped(back);
      return;
    }
    const from = back ? 0 : 180;
    const to = back ? 180 : 0;
    const dir = to > from ? 1 : -1;
    setBusy(true);
    const animation = cube.animate(
      [
        { transform: `rotateY(${from}deg) scale(1)` },
        { transform: `rotateY(${to + dir * 7}deg) scale(1.016)`, offset: 0.78 },
        { transform: `rotateY(${to}deg) scale(1)` },
      ],
      { duration: 550, easing: "cubic-bezier(.2,.85,.3,1)", fill: "forwards" },
    );
    animation.onfinish = () => {
      cube.style.transform = `rotateY(${to}deg)`;
      animation.cancel();
      setBusy(false);
      setFlipped(back);
    };
  };

  const rate = async (rating: number) => {
    if (!current || saving) return;
    setSaving(true);
    try {
      await api.grade({
        wordId: current.id,
        rating,
        mode: "review",
        durationMs: Date.now() - cardShownAt.current,
      });
      if (rating >= 3) setCorrect((value) => value + 1);
      const next = index + 1;
      if (next >= items.length) {
        setPhase("done");
        void refreshDashboard();
      } else {
        setIndex(next);
        cardShownAt.current = Date.now();
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : "保存失败", "error");
    } finally {
      setSaving(false);
      setFlipped(false);
    }
  };

  useEffect(() => {
    if (phase !== "done" || sessionSaved.current) return;
    sessionSaved.current = true;
    const endedAt = Date.now();
    void api
      .session({
        kind: "review",
        startedAt: startedAt.current,
        endedAt,
        total: items.length,
        correct,
        newCount: 0,
        reviewCount: items.length,
        durationMs: endedAt - startedAt.current,
      })
      .catch(() => undefined);
  }, [phase, items.length, correct]);

  useEffect(() => {
    if (phase !== "review") return;
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.code === "Space") {
        event.preventDefault();
        if (!flipped) flipTo(true);
        else flipTo(false);
        return;
      }
      if (event.key === "Enter" && !flipped) {
        event.preventDefault();
        flipTo(true);
        return;
      }
      if (flipped) {
        const number = Number(event.key);
        if (number >= 1 && number <= 4) {
          event.preventDefault();
          void rate(number);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, flipped, busy, saving, current]);

  if (phase === "loading") {
    return (
      <div className="study-shell">
        <div className="skeleton" style={{ height: 54, marginBottom: 12 }} />
        <div className="skeleton" style={{ height: 360 }} />
      </div>
    );
  }

  if (phase === "empty") {
    return (
      <div className="study-shell">
        <div className="card">
          <EmptyState
            icon={<Clock3 size={22} />}
            title="现在没有待复习的卡片"
            description={error || "所有到期卡片都复习完了。等一会儿再来，或者去学几个新词。"}
            action={
              <div style={{ display: "flex", gap: 8 }}>
                <button type="button" className="btn primary sm" onClick={() => navigate("/study")}>
                  学新词
                </button>
                <button type="button" className="btn ghost sm" onClick={() => void load()}>
                  <RotateCcw size={13} />
                  刷新队列
                </button>
              </div>
            }
          />
        </div>
      </div>
    );
  }

  if (phase === "done") {
    const minutes = Math.max(1, Math.round((Date.now() - startedAt.current) / 60000));
    const accuracy = items.length ? Math.round((correct / items.length) * 100) : 0;
    return (
      <div className="study-shell">
        <section className="card session-summary">
          <div className="empty-icon" style={{ width: 64, height: 64 }}>
            <CheckCircle2 size={30} />
          </div>
          <h2>复习完成</h2>
          <p className="muted" style={{ fontSize: 12.5, margin: 0 }}>
            这一轮的记忆已经写入复习记录，下一次到期会重新出现在队列里。
          </p>
          <div className="summary-grid">
            <div className="summary-cell">
              <b>{items.length}</b>
              <span>复习卡片</span>
            </div>
            <div className="summary-cell">
              <b>{accuracy}%</b>
              <span>记住比例</span>
            </div>
            <div className="summary-cell">
              <b>{minutes}</b>
              <span>用时（分钟）</span>
            </div>
          </div>
          <div style={{ display: "flex", gap: 10, marginTop: 8 }}>
            <button type="button" className="btn primary" onClick={() => void load()}>
              <RotateCcw size={15} />
              再拉一次队列
            </button>
            <button type="button" className="btn ghost" onClick={() => navigate("/stats")}>
              看统计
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
    return null;
  }

  const example = current.sentences?.find((sentence) => sentence.type === "例") || current.sentences?.[0];

  return (
    <div className="study-shell">
      <div className="study-top">
        <span className="study-count">
          {index + 1} / {items.length}
        </span>
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${(index / items.length) * 100}%` }} />
        </div>
        <span className="study-count">记住 {correct}</span>
      </div>

      <div className="flip-stage">
        <div
          className="flip"
          ref={flipRef}
          role="button"
          tabIndex={0}
          aria-label={flipped ? "已显示释义，按空格翻回正面" : "按空格查看释义"}
          onClick={() => flipTo(!flipped)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              flipTo(!flipped);
            }
          }}
        >
          <span className="flip-cube" ref={cubeRef} style={{ transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)" }}>
            <span className="flip-face front">
              <div className="flip-face-head" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span className={levelClass(current.level)}>{current.level}</span>
                <span className="flip-status">{current.posLabels?.join(" · ") || current.pos}</span>
                <AudioButton file={current.audio} text={current.kana || current.headword} size="sm" />
              </div>
              <div className="front-center">
                <div className="flip-word" lang="ja">
                  {current.headword}
                </div>
                <div className="flip-kana">{current.kana}</div>
                <div className="flip-status">
                  第 {current.reps + 1} 次见面 · 上次间隔 {current.scheduledDays || 0} 天
                </div>
              </div>
              <div className="flip-hint">空格 / 点击翻面</div>
            </span>
            <span className="flip-face back">
              <div className="back-head">
                <div>
                  <div className="flip-word" style={{ fontSize: 30 }}>
                    {current.headword}
                  </div>
                  <div className="flip-kana">
                    {current.kana}
                    {current.pitch ? ` · 音调 ${current.pitch}` : ""}
                  </div>
                </div>
                <AudioButton file={current.audio} text={current.kana || current.headword} size="sm" />
              </div>
              <div className="back-def">{current.defSC}</div>
              {current.plus ? (
                <div className="muted" style={{ fontSize: 12, marginBottom: 6 }}>
                  {current.plus}
                </div>
              ) : null}
              <div className="back-sentences">
                {(current.sentences || []).slice(0, 2).map((sentence) => (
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
              <div className="flip-hint">再按空格翻回正面</div>
            </span>
          </span>
        </div>

        <div className="review-actions">
          {flipped ? (
            <div className="rating-bar">
              {RATINGS.map((item) => (
                <button
                  key={item.rating}
                  type="button"
                  className={`rating-btn ${item.tone}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    void rate(item.rating);
                  }}
                  disabled={saving}
                >
                  <span>{item.label}</span>
                  <small>{current.preview?.[String(item.rating)]?.label || ""}</small>
                  <span className="kbd">{item.rating}</span>
                </button>
              ))}
            </div>
          ) : (
            <button type="button" className="btn primary lg block" onClick={() => flipTo(true)}>
              <Sparkles size={16} />
              显示答案（空格）
            </button>
          )}
        </div>

        <div className="review-foot">
          <span>{example ? "先回忆读音和词义，再翻面对照例句" : "先回忆读音和词义，再翻面核对"}</span>
          {error ? <span style={{ color: "var(--red)" }}>{error}</span> : null}
        </div>
      </div>
    </div>
  );
}

export default ReviewPage;
