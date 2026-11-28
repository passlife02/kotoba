import { BookOpen, Heart, Loader2, Sparkles, X } from "lucide-react";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";

import { api } from "../lib/api";
import { useApp } from "../lib/app-context";
import { formatDate, freqClass, levelClass, stateLabel } from "../lib/utils";
import type { Word } from "../lib/types";
import { AudioButton } from "./AudioButton";
import { Ruby } from "./Ruby";

interface WordSheetContextValue {
  openWord: (id: string) => void;
  close: () => void;
}

const WordSheetContext = createContext<WordSheetContextValue | null>(null);

const SENTENCE_TYPE: Record<string, { label: string; className: string }> = {
  例: { label: "例句", className: "" },
  関: { label: "近义 / 关联", className: "related" },
  対: { label: "反义", className: "antonym" },
};

export function WordSheetProvider({ children }: { children: ReactNode }) {
  const [wordId, setWordId] = useState<string | null>(null);
  const [word, setWord] = useState<Word | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { settings, toast, refreshDashboard } = useApp();
  const navigate = useNavigate();

  useEffect(() => {
    if (!wordId) {
      setWord(null);
      setError(null);
      return;
    }
    let alive = true;
    setLoading(true);
    setError(null);
    api
      .word(wordId)
      .then((data) => {
        if (!alive) return;
        setWord(data);
      })
      .catch((err) => alive && setError(err.message))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [wordId]);

  useEffect(() => {
    if (!wordId) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setWordId(null);
    };
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [wordId]);

  const value = useMemo<WordSheetContextValue>(
    () => ({ openWord: (id: string) => setWordId(id), close: () => setWordId(null) }),
    [],
  );

  const toggleFavorite = async () => {
    if (!word) return;
    try {
      const result = await api.favorite(word.id);
      setWord({ ...word, favorite: result.favorite });
      toast(result.favorite ? "已加入收藏" : "已取消收藏", "success");
      void refreshDashboard();
    } catch (err) {
      toast(err instanceof Error ? err.message : "操作失败", "error");
    }
  };

  const askAi = () => {
    if (!word) return;
    const prompt = `请讲解日语单词「${word.headword}」（${word.kana}），词性 ${word.posLabels?.join("、") || word.pos}，等级 ${word.level}。请说明核心词义、常见搭配、语感和 2 个例句。`;
    navigate(`/tutor?q=${encodeURIComponent(prompt)}`);
    setWordId(null);
  };

  const open = Boolean(wordId);

  return (
    <WordSheetContext.Provider value={value}>
      {children}
      {open ? (
        <>
          <div className="sheet-backdrop" onClick={() => setWordId(null)} />
          <aside className="sheet" role="dialog" aria-modal="true" aria-label="词条详情">
            <div className="sheet-head">
              <BookOpen size={16} style={{ color: "var(--brand-ink)" }} />
              <span style={{ fontWeight: 650, fontSize: 13 }}>词条详情</span>
              <span style={{ marginLeft: "auto" }} />
              {word ? (
                <button type="button" className={`star-btn${word.favorite ? " on" : ""}`} onClick={toggleFavorite} title="收藏">
                  <Heart size={16} fill={word.favorite ? "currentColor" : "none"} />
                </button>
              ) : null}
              <button type="button" className="icon-btn" style={{ width: 32, height: 32 }} onClick={() => setWordId(null)} aria-label="关闭">
                <X size={16} />
              </button>
            </div>
            <div className="sheet-body">
              {loading ? (
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  <div className="skeleton" style={{ height: 64, width: "55%" }} />
                  <div className="skeleton" style={{ height: 14, width: "35%" }} />
                  <div className="skeleton" style={{ height: 90, marginTop: 8 }} />
                  <div className="skeleton" style={{ height: 70 }} />
                </div>
              ) : error ? (
                <div className="error-box">{error}</div>
              ) : word ? (
                <>
                  <div className="word-hero">
                    <div style={{ minWidth: 0 }}>
                      <div className="word-big">
                        <Ruby segments={word.segments?.length ? word.segments : [{ t: word.headword }]} showRuby />
                      </div>
                      <div className="word-subline">
                        <span>{word.kana}</span>
                        {word.romaji ? <span className="mono">{word.romaji}</span> : null}
                        {word.pitch && settings["display.pitch"] ? <span className="word-pitch">音调 {word.pitch}</span> : null}
                      </div>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 8 }}>
                      <AudioButton file={word.audio} text={word.kana || word.headword} size="lg" tone="soft" />
                      <div style={{ display: "flex", gap: 5, flexWrap: "wrap", justifyContent: "flex-end" }}>
                        <span className={levelClass(word.level)}>{word.level}</span>
                        {word.freqClass ? <span className={freqClass(word.freqClass)}>{word.freqClass}</span> : null}
                      </div>
                    </div>
                  </div>

                  <div className="def-block">
                    <span className="k">中文释义</span>
                    <span className="v">{word.defSC}</span>
                    {word.defTC && word.defTC !== word.defSC ? (
                      <span className="note">繁體：{word.defTC}</span>
                    ) : null}
                    {word.plus ? <span className="note">补充：{word.plus}</span> : null}
                  </div>

                  <div className="word-actions">
                    <button type="button" className="btn soft sm" onClick={toggleFavorite}>
                      <Heart size={14} fill={word.favorite ? "currentColor" : "none"} />
                      {word.favorite ? "已收藏" : "收藏"}
                    </button>
                    <button type="button" className="btn ghost sm" onClick={askAi}>
                      <Sparkles size={14} />
                      AI 讲解
                    </button>
                    <AudioButton
                      file={word.sentences?.find((s) => s.type === "例")?.audio}
                      text={word.sentences?.find((s) => s.type === "例")?.kanji || word.kana}
                      size="sm"
                      tone="ghost"
                      label="听例句"
                    />
                    {word.posLabels?.length ? (
                      <span className="badge soft" style={{ alignSelf: "center" }}>
                        {word.posLabels.join(" · ")}
                      </span>
                    ) : null}
                    {word.reps > 0 ? (
                      <span className="badge soft" style={{ alignSelf: "center" }}>
                        {stateLabel(word.state)} · {word.reps} 次复习
                      </span>
                    ) : null}
                  </div>

                  {word.reps > 0 && word.dueAt ? (
                    <div className="badge soft" style={{ marginBottom: 14 }}>
                      下次复习：{formatDate(word.dueAt)}
                    </div>
                  ) : null}

                  <div className="section-title" style={{ marginTop: 6 }}>
                    例句与关联
                  </div>
                  <div className="sentence-list">
                    {(word.sentences || []).length ? (
                      word.sentences!.map((sentence) => {
                        const type = SENTENCE_TYPE[sentence.type] || SENTENCE_TYPE["例"];
                        return (
                          <div className="sentence" key={sentence.id}>
                            <div className="sentence-head">
                              <span className={`sentence-type ${type.className}`}>{type.label}</span>
                              <span style={{ marginLeft: "auto" }}>
                                <AudioButton file={sentence.audio} text={sentence.kanji} size="sm" tone="plain" />
                              </span>
                            </div>
                            <div className="sentence-jp">
                              <Ruby segments={sentence.segments?.length ? sentence.segments : [{ t: sentence.kanji }]} />
                            </div>
                            {sentence.defSC ? <div className="sentence-cn">{sentence.defSC}</div> : null}
                          </div>
                        );
                      })
                    ) : (
                      <div className="muted" style={{ fontSize: 12 }}>
                        这个词条暂无例句。
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="loading-line">
                  <Loader2 size={16} className="animate-spin" /> 正在加载词条…
                </div>
              )}
            </div>
          </aside>
        </>
      ) : null}
    </WordSheetContext.Provider>
  );
}

export function useWordSheet() {
  const context = useContext(WordSheetContext);
  if (!context) throw new Error("useWordSheet must be used inside WordSheetProvider");
  return context;
}
