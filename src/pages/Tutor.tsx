import { ArrowRight, BookOpen, MessageCircle, Send, Settings, Sparkles, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { api } from "../lib/api";
import { useApp } from "../lib/app-context";
import { IS_LOCAL } from "../lib/runtime";
import type { AiStatus, Word } from "../lib/types";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
}

const QUICK_PROMPTS = [
  "区别「は」和「が」的用法",
  "帮我制定一周的 JLPT 复习计划",
  "「〜てしまう」是什么语感？",
  "怎样判断动词是自动词还是他动词？",
];

export function TutorPage() {
  const { settings, hasApiKey, toast } = useApp();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState<AiStatus | null>(null);
  const [lookup, setLookup] = useState("");
  const [lookupWord, setLookupWord] = useState<Word | null>(null);
  const [lookupText, setLookupText] = useState("");
  const [lookupBusy, setLookupBusy] = useState(false);
  const logRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const query = searchParams.get("q");
    if (query) setInput(query);
  }, [searchParams]);

  useEffect(() => {
    let alive = true;
    api
      .aiStatus()
      .then((value) => alive && setStatus(value))
      .catch(() => undefined);
    api
      .aiHistory()
      .then((data) => {
        if (!alive) return;
        setMessages(
          data.items.map((item) => ({
            id: String(item.id),
            role: item.role,
            content: item.content,
          })),
        );
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [messages, sending]);

  const configured = Boolean(status?.configured ?? (settings["ai.enabled"] && hasApiKey));

  const send = async (text?: string) => {
    const content = (text ?? input).trim();
    if (!content || sending) return;
    if (!configured) {
      toast("请先在设置里配置 AI Provider", "error");
      return;
    }
    const userMessage: Message = { id: `u-${Date.now()}`, role: "user", content };
    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setInput("");
    setSending(true);
    try {
      const result = await api.aiChat(nextMessages.map((message) => ({ role: message.role, content: message.content })));
      setMessages((current) => [
        ...current,
        { id: `a-${Date.now()}`, role: "assistant", content: result.content },
      ]);
    } catch (err) {
      const message = err instanceof Error ? err.message : "请求失败";
      setMessages((current) => [
        ...current,
        { id: `e-${Date.now()}`, role: "assistant", content: `（AI 请求失败）${message}` },
      ]);
    } finally {
      setSending(false);
    }
  };

  const clearHistory = async () => {
    try {
      await api.aiClear();
      setMessages([]);
      toast("对话已清空", "success");
    } catch {
      toast("清空失败", "error");
    }
  };

  const runLookup = async () => {
    const q = lookup.trim();
    if (!q || lookupBusy) return;
    setLookupBusy(true);
    setLookupText("");
    setLookupWord(null);
    try {
      const data = await api.words({ q, pageSize: 1 });
      if (!data.items.length) {
        setLookupText("词库里没有找到这个词，试试输入汉字或假名。");
        return;
      }
      const result = await api.explain(data.items[0].id);
      setLookupWord(result.word);
      setLookupText(result.text);
    } catch (err) {
      setLookupText(err instanceof Error ? err.message : "查询失败");
    } finally {
      setLookupBusy(false);
    }
  };

  return (
    <div className="tutor-grid">
      <section className="card chat-panel">
        <div style={{ padding: "16px 20px 12px", borderBottom: "1px solid var(--line)", display: "flex", alignItems: "center", gap: 10 }}>
          <Sparkles size={17} style={{ color: "var(--brand-ink)" }} />
          <div style={{ flex: 1 }}>
            <div className="card-title">AI 日语老师</div>
            <div className="card-sub">结构化讲解、例句、学习计划；未配置时仍可使用右侧本地词条讲解</div>
          </div>
          <span className={`ai-status${configured ? " on" : ""}`}>
            <span className="dot" />
            {configured ? status?.model || "已连接" : "未连接"}
          </span>
          {messages.length ? (
            <button type="button" className="icon-btn" style={{ width: 32, height: 32 }} onClick={() => void clearHistory()} title="清空对话">
              <Trash2 size={14} />
            </button>
          ) : null}
        </div>

        {!configured ? (
          <div className="error-box" style={{ margin: "14px 20px 0" }}>
            {IS_LOCAL ? (
              <>
                当前是<strong>离线安装版</strong>：不连接在线模型。左侧词条速查会直接读本地词库，给出词义、词性、例句与关联词；
                需要 AI 对话请在开发版（`npm start`）里配置。
              </>
            ) : (
              <>
                AI 还没有配置。请前往设置 → AI 私教，填写 OpenAI 兼容的 Base URL、模型和 API Key；配置只能保存在本机。
                <div style={{ marginTop: 8 }}>
                  <button type="button" className="btn ghost sm" onClick={() => navigate("/settings")}>
                    <Settings size={13} />
                    去配置
                  </button>
                </div>
              </>
            )}
          </div>
        ) : null}

        <div className="chat-log" ref={logRef}>
          {!messages.length ? (
            <div className="msg assistant">
              我是 Kotoba 的日语私教。可以问我单词辨析、助词用法、例句改写，或者让我按你的 JLPT 目标排一周学习计划。{"\n\n"}
              提示：左侧会显示本地词库里的例句；AI 回答只是练习参考，不要当作官方真题或评分。
            </div>
          ) : (
            messages.map((message) => (
              <div key={message.id} className={`msg ${message.role}`}>
                {message.content}
              </div>
            ))
          )}
          {sending ? (
            <div className="msg assistant typing">
              <i />
              <i />
              <i />
            </div>
          ) : null}
        </div>

        <div className="quick-chips">
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              className="chip"
              onClick={() => {
                setInput(prompt);
                textareaRef.current?.focus();
              }}
              disabled={!configured}
            >
              {prompt}
            </button>
          ))}
        </div>

        <form
          className="chat-compose"
          onSubmit={(event) => {
            event.preventDefault();
            void send();
          }}
        >
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={
              configured
                ? "输入问题，Enter 发送，Shift+Enter 换行"
                : IS_LOCAL
                  ? "离线版不支持在线对话，请使用右侧本地词条讲解"
                  : "配置 AI 后即可对话"
            }
            disabled={!configured || sending}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void send();
              }
            }}
          />
          <button type="submit" className="btn primary" disabled={!configured || sending || !input.trim()}>
            <Send size={15} />
            发送
          </button>
        </form>
      </section>

      <aside className="tutor-side">
        <section className="card card-pad">
          <div className="card-head" style={{ marginBottom: 8 }}>
            <div>
              <div className="card-title">本地词条讲解</div>
              <div className="card-sub">不消耗 token，直接读词库和例句</div>
            </div>
            <BookOpen size={16} style={{ color: "var(--ink-3)" }} />
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              className="input"
              value={lookup}
              onChange={(event) => setLookup(event.target.value)}
              onKeyDown={(event) => event.key === "Enter" && void runLookup()}
              placeholder="输入单词，如 食べる"
            />
            <button type="button" className="btn soft" onClick={() => void runLookup()} disabled={lookupBusy}>
              <ArrowRight size={15} />
            </button>
          </div>
          {lookupWord ? (
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 10 }}>
              <span className="badge soft">{lookupWord.level}</span>
              <b style={{ fontFamily: "var(--font-serif)", fontSize: 17 }}>{lookupWord.headword}</b>
              <span className="muted" style={{ fontSize: 11 }}>
                {lookupWord.kana}
              </span>
            </div>
          ) : null}
          <div
            style={{
              marginTop: 10,
              fontSize: 11.5,
              lineHeight: 1.8,
              whiteSpace: "pre-wrap",
              color: "var(--ink-2)",
              maxHeight: 300,
              overflowY: "auto",
            }}
          >
            {lookupBusy ? "正在查词…" : lookupText || "输入一个词，这里会给出词义、词性、例句和关联词。"}
          </div>
        </section>

        <section className="card card-pad">
          <div className="card-title" style={{ marginBottom: 8 }}>
            使用建议
          </div>
          <ul style={{ margin: 0, paddingLeft: 16, fontSize: 11.5, lineHeight: 1.9, color: "var(--ink-2)" }}>
            <li>先自己回忆，再看 AI 解释，效果比直接问答案好。</li>
            <li>让 AI 给例句时，要求它标注假名和词性。</li>
            <li>AI 生成的题目只当练习，不要当成官方真题。</li>
            <li>网络不可用时，词汇、复习与本地讲解仍然可用。</li>
          </ul>
          <div className="divider" />
          <button type="button" className="btn ghost sm block" onClick={() => navigate("/settings")}>
            <MessageCircle size={14} />
            管理 AI 配置
          </button>
        </section>
      </aside>
    </div>
  );
}

export default TutorPage;
