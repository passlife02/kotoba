import {
  BookOpen,
  ChartLine,
  ClipboardList,
  GraduationCap,
  Home,
  RotateCcw,
  Search,
  Settings,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import { api } from "../lib/api";
import { useWordSheet } from "./WordSheet";
import type { Word } from "../lib/types";

export interface PageEntry {
  path: string;
  kicker: string;
  title: string;
  icon: LucideIcon;
  keywords: string;
}

export const PAGES: PageEntry[] = [
  { path: "/", kicker: "DASHBOARD", title: "学习台", icon: Home, keywords: "首页 学习 仪表盘 dashboard 今日" },
  { path: "/vocabulary", kicker: "LEXICON", title: "词库", icon: BookOpen, keywords: "词库 单词 词汇 查询 搜索 jlpt" },
  { path: "/study", kicker: "STUDY", title: "新学", icon: GraduationCap, keywords: "新学 学习 卡片 单词 study" },
  { path: "/review", kicker: "REVIEW", title: "复习", icon: RotateCcw, keywords: "复习 复习队列 fsrs 间隔 review" },
  { path: "/quiz", kicker: "QUIZ", title: "小测", icon: ClipboardList, keywords: "小测 测验 做题 quiz" },
  { path: "/stats", kicker: "INSIGHTS", title: "学习统计", icon: ChartLine, keywords: "统计 数据 热力图 趋势 stats" },
  { path: "/tutor", kicker: "AI TUTOR", title: "AI 老师", icon: Sparkles, keywords: "ai 老师 答疑 语法 解释 tutor" },
  { path: "/settings", kicker: "SETTINGS", title: "设置", icon: Settings, keywords: "设置 配置 主题 音频 数据 settings" },
];

interface SearchPaletteProps {
  open: boolean;
  onClose: () => void;
}

export function SearchPalette({ open, onClose }: SearchPaletteProps) {
  const navigate = useNavigate();
  const { openWord } = useWordSheet();
  const [query, setQuery] = useState("");
  const [words, setWords] = useState<Word[]>([]);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const pages = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return PAGES;
    return PAGES.filter(
      (page) =>
        page.title.toLowerCase().includes(q) ||
        page.kicker.toLowerCase().includes(q) ||
        page.keywords.toLowerCase().includes(q),
    );
  }, [query]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setWords([]);
    setActive(0);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 30);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const q = query.trim();
    if (!q) {
      setWords([]);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        const data = await api.words({ q, pageSize: 8 });
        setWords(data.items);
        setActive(0);
      } catch {
        setWords([]);
      } finally {
        setLoading(false);
      }
    }, 220);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [query, open]);

  const items = useMemo(() => {
    const list: { kind: "page" | "word"; key: string }[] = [];
    pages.forEach((page) => list.push({ kind: "page", key: page.path }));
    words.forEach((word) => list.push({ kind: "word", key: word.id }));
    return list;
  }, [pages, words]);

  const go = (index: number) => {
    const item = items[index];
    if (!item) return;
    if (item.kind === "page") {
      navigate(item.key);
      onClose();
    } else {
      const word = words.find((entry) => entry.id === item.key);
      if (word) {
        openWord(word.id);
        onClose();
      }
    }
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
        return;
      }
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setActive((current) => (items.length ? (current + 1) % items.length : 0));
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setActive((current) => (items.length ? (current - 1 + items.length) % items.length : 0));
      } else if (event.key === "Enter") {
        event.preventDefault();
        go(active);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, items, active, onClose]);

  if (!open) return null;

  let pageStart = 0;
  const wordStart = pages.length;

  return (
    <div className="modal-backdrop" style={{ alignItems: "flex-start", paddingTop: 0 }} onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="palette" role="dialog" aria-modal="true" aria-label="全局搜索">
        <div className="palette-input-row">
          <Search size={17} style={{ color: "var(--ink-3)" }} />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索单词、假名、释义，或跳转页面"
            aria-label="搜索"
          />
          <span className="kbd">Esc</span>
        </div>
        <div className="palette-list">
          {pages.length ? <div className="palette-group">页面</div> : null}
          {pages.map((page, index) => {
            const Icon = page.icon;
            const isActive = items[active]?.kind === "page" && index === active - pageStart;
            return (
              <button
                type="button"
                key={page.path}
                className={`palette-item${isActive ? " active" : ""}`}
                onMouseEnter={() => setActive(index)}
                onClick={() => go(index)}
              >
                <Icon size={15} style={{ color: "var(--ink-3)" }} />
                <b style={{ fontFamily: "var(--font-ui)", fontSize: 13 }}>{page.title}</b>
                <span className="sub">{page.kicker}</span>
              </button>
            );
          })}
          {words.length ? <div className="palette-group">词条</div> : null}
          {words.map((word, index) => {
            const itemIndex = wordStart + index;
            return (
              <button
                type="button"
                key={word.id}
                className={`palette-item${items[active]?.key === word.id ? " active" : ""}`}
                onMouseEnter={() => setActive(itemIndex)}
                onClick={() => go(itemIndex)}
              >
                <b>{word.headword}</b>
                <span className="sub">
                  {word.kana} · {word.defSC}
                </span>
              </button>
            );
          })}
          {!pages.length && !words.length ? (
            <div className="palette-empty">{loading ? "正在搜索…" : "没有找到相关内容"}</div>
          ) : null}
          {!query && !loading ? (
            <div className="palette-group" style={{ paddingTop: 14, textTransform: "none", letterSpacing: 0 }}>
              输入汉字、假名或中文释义开始搜索
            </div>
          ) : null}
        </div>
        <div className="palette-foot">
          <span>
            <span className="kbd">↑</span> <span className="kbd">↓</span> 选择
          </span>
          <span>
            <span className="kbd">Enter</span> 打开
          </span>
          <span>
            <span className="kbd">Esc</span> 关闭
          </span>
          {loading ? <span style={{ marginLeft: "auto" }}>搜索中…</span> : null}
        </div>
      </div>
    </div>
  );
}
