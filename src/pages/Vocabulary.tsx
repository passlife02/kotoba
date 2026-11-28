import { BookOpen, ChevronRight, Heart, Loader2, Search } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { AudioButton } from "../components/AudioButton";
import { EmptyState } from "../components/EmptyState";
import { useWordSheet } from "../components/WordSheet";
import { api } from "../lib/api";
import { useApp } from "../lib/app-context";
import { cn, freqClass, levelClass, stateDot, stateLabel } from "../lib/utils";
import type { Level, Word } from "../lib/types";

const LEVELS: (Level | "all")[] = ["all", "N5", "N4", "N3", "N2", "N1"];
const FREQS = ["all", "高频", "中频", "低频"];
const STATUS = [
  { value: "all", label: "全部状态" },
  { value: "new", label: "未学" },
  { value: "learning", label: "学习中" },
  { value: "review", label: "复习中" },
  { value: "favorite", label: "收藏" },
];
const SORTS = [
  { value: "default", label: "默认顺序" },
  { value: "frequency", label: "按词频" },
  { value: "kana", label: "按假名" },
  { value: "newest", label: "最近学习" },
];

export function VocabularyPage() {
  const { meta, toast } = useApp();
  const { openWord } = useWordSheet();
  const [queryInput, setQueryInput] = useState("");
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState<"all" | Level>("all");
  const [freq, setFreq] = useState("all");
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState("default");
  const [pos, setPos] = useState("all");
  const [items, setItems] = useState<Word[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(queryInput.trim()), 280);
    return () => window.clearTimeout(timer);
  }, [queryInput]);

  const fetchPage = useCallback(
    async (nextPage: number, append: boolean) => {
      const id = ++requestId.current;
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError(null);
      try {
        const data = await api.words({
          q: query,
          level,
          freq,
          status,
          sort,
          pos,
          page: nextPage,
          pageSize: 40,
        });
        if (id !== requestId.current) return;
        setItems((current) => (append ? [...current, ...data.items] : data.items));
        setTotal(data.total);
        setPage(data.page);
        setHasMore(data.hasMore);
      } catch (err) {
        if (id !== requestId.current) return;
        setError(err instanceof Error ? err.message : "加载失败");
      } finally {
        if (id === requestId.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [query, level, freq, status, sort, pos],
  );

  useEffect(() => {
    void fetchPage(1, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, level, freq, status, sort, pos]);

  const toggleFavorite = async (word: Word) => {
    try {
      const result = await api.favorite(word.id);
      setItems((current) => current.map((item) => (item.id === word.id ? { ...item, favorite: result.favorite } : item)));
      toast(result.favorite ? "已加入收藏" : "已取消收藏", "success");
    } catch (err) {
      toast(err instanceof Error ? err.message : "操作失败", "error");
    }
  };

  const posOptions = [
    { value: "all", label: "全部词性" },
    { value: "名", label: "名词" },
    { value: "動", label: "动词" },
    { value: "形", label: "形容词" },
    { value: "副", label: "副词" },
    { value: "助", label: "助词 / 助动词" },
  ];

  return (
    <>
      <div className="filters">
        <div className="search">
          <Search size={15} />
          <input
            className="input"
            value={queryInput}
            onChange={(event) => setQueryInput(event.target.value)}
            placeholder="搜索汉字、假名、罗马音或中文释义…"
            aria-label="搜索词库"
          />
        </div>
        <div className="seg" role="tablist" aria-label="JLPT 等级">
          {LEVELS.map((item) => (
            <button
              key={item}
              type="button"
              className={level === item ? "active" : ""}
              onClick={() => setLevel(item)}
            >
              {item === "all" ? "全部" : item}
            </button>
          ))}
        </div>
        <select className="select" value={status} onChange={(event) => setStatus(event.target.value)} aria-label="学习状态">
          {STATUS.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
        <select className="select" value={pos} onChange={(event) => setPos(event.target.value)} aria-label="词性">
          {posOptions.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
        <select className="select" value={sort} onChange={(event) => setSort(event.target.value)} aria-label="排序">
          {SORTS.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
      </div>

      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "2px 2px 12px" }}>
        {FREQS.map((item) => (
          <button
            key={item}
            type="button"
            className={cn("chip", freq === item && "active")}
            onClick={() => setFreq(item)}
          >
            {item === "all" ? "全部词频" : item}
          </button>
        ))}
        <span style={{ marginLeft: "auto", fontSize: 11.5, color: "var(--ink-3)", alignSelf: "center" }}>
          {meta ? `${meta.counts.words.toLocaleString()} 词 · ${meta.counts.sentences.toLocaleString()} 例句` : ""}
        </span>
      </div>

      <div className="list-meta">
        <span>
          {loading ? "正在检索…" : `共 ${total.toLocaleString()} 个词条`}
          {query ? ` · 关键词「${query}」` : ""}
        </span>
        <span>点击词条查看释义、例句与发音</span>
      </div>

      {error ? <div className="error-box" style={{ marginBottom: 12 }}>{error}</div> : null}

      {loading && !items.length ? (
        <div className="word-list">
          {Array.from({ length: 6 }).map((_, index) => (
            <div className="skeleton" style={{ height: 66 }} key={index} />
          ))}
        </div>
      ) : items.length ? (
        <>
          <div className="word-list">
            {items.map((word) => (
              <div
                className="word-row"
                key={word.id}
                onClick={() => openWord(word.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    openWord(word.id);
                  }
                }}
              >
                <div className="word-main">
                  <div className="word-head">
                    <b lang="ja">{word.headword}</b>
                    <span className="word-kana">{word.kana}</span>
                    <span className={levelClass(word.level)}>{word.level}</span>
                    {word.freqClass ? <span className={freqClass(word.freqClass)}>{word.freqClass}</span> : null}
                  </div>
                  <div className="word-def">{word.defSC}</div>
                </div>
                <div className="word-side">
                  {word.pitch ? <span className="word-pitch">{word.pitch}</span> : null}
                  <span
                    className={stateDot(word.state)}
                    title={stateLabel(word.state)}
                    style={{ width: 6, height: 6 }}
                  />
                  <AudioButton file={word.audio} text={word.kana || word.headword} size="sm" />
                  <button
                    type="button"
                    className={`star-btn${word.favorite ? " on" : ""}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      void toggleFavorite(word);
                    }}
                    aria-label={word.favorite ? "取消收藏" : "收藏"}
                  >
                    <Heart size={15} fill={word.favorite ? "currentColor" : "none"} />
                  </button>
                  <ChevronRight size={15} style={{ color: "var(--ink-3)" }} />
                </div>
              </div>
            ))}
          </div>
          <div className="pager">
            {hasMore ? (
              <button type="button" className="btn ghost" disabled={loadingMore} onClick={() => void fetchPage(page + 1, true)}>
                {loadingMore ? <Loader2 size={14} className="animate-spin" /> : null}
                {loadingMore ? "加载中…" : `加载更多（还有 ${Math.max(0, total - items.length)} 条）`}
              </button>
            ) : (
              <span className="muted" style={{ fontSize: 11.5 }}>
                已经到底了 · 共 {total.toLocaleString()} 个词条
              </span>
            )}
          </div>
        </>
      ) : (
        <div className="card">
          <EmptyState
            icon={<BookOpen size={22} />}
            title="没有匹配的词条"
            description="试试换个关键词，或放宽等级 / 词频 / 状态筛选。"
            action={
              <button
                type="button"
                className="btn ghost sm"
                onClick={() => {
                  setQueryInput("");
                  setQuery("");
                  setLevel("all");
                  setFreq("all");
                  setStatus("all");
                  setPos("all");
                }}
              >
                重置筛选
              </button>
            }
          />
        </div>
      )}
    </>
  );
}

export default VocabularyPage;
