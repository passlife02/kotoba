import { ArrowRight, CheckCircle2, ClipboardList, RotateCcw, Sparkles, Volume2, XCircle } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import { AudioButton } from "../components/AudioButton";
import { Ruby } from "../components/Ruby";
import { api } from "../lib/api";
import { useApp } from "../lib/app-context";
import { playOrSpeak } from "../lib/audio";
import { cn, levelClass } from "../lib/utils";
import type { Level, QuizGrade, QuizQuestion } from "../lib/types";

const LEVELS: Level[] = ["N5", "N4", "N3", "N2", "N1"];

const TYPES = [
  { value: "jp2cn", label: "看日选中" },
  { value: "cn2jp", label: "看中选日" },
  { value: "listening", label: "听音选义" },
  { value: "spelling", label: "拼写读音" },
  { value: "fill", label: "例句填空" },
];

const TYPE_LABEL: Record<string, string> = {
  jp2cn: "看日选中",
  cn2jp: "看中选日",
  listening: "听音选义",
  spelling: "拼写读音",
  fill: "例句填空",
};

type Phase = "setup" | "loading" | "quiz" | "result";

export function QuizPage() {
  const { settings, toast } = useApp();
  const navigate = useNavigate();
  const [phase, setPhase] = useState<Phase>("setup");
  const [levels, setLevels] = useState<Level[]>(settings["study.targetLevels"]?.length ? settings["study.targetLevels"] : ["N5"]);
  const [count, setCount] = useState(10);
  const [types, setTypes] = useState<string[]>(TYPES.map((item) => item.value));
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState<string | null>(null);
  const [grade, setGrade] = useState<QuizGrade | null>(null);
  const [spelling, setSpelling] = useState("");
  const [correctCount, setCorrectCount] = useState(0);
  const [wrong, setWrong] = useState<{ question: QuizQuestion; grade: QuizGrade }[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const question = questions[index];

  const start = useCallback(async () => {
    if (!levels.length) {
      toast("至少选择一个 JLPT 等级", "error");
      return;
    }
    if (!types.length) {
      toast("至少选择一种题型", "error");
      return;
    }
    setPhase("loading");
    setError(null);
    try {
      const data = await api.quiz({ levels: levels.join(","), count, types: types.join(",") });
      if (!data.questions.length) {
        setError("没有生成题目，试试放宽等级或题型。");
        setPhase("setup");
        return;
      }
      setQuestions(data.questions);
      setIndex(0);
      setAnswer(null);
      setGrade(null);
      setSpelling("");
      setCorrectCount(0);
      setWrong([]);
      setPhase("quiz");
    } catch (err) {
      setError(err instanceof Error ? err.message : "生成题目失败");
      setPhase("setup");
    }
  }, [levels, count, types, toast]);

  const submit = async (value: string) => {
    if (!question || grade || submitting) return;
    setSubmitting(true);
    setAnswer(value);
    try {
      const result = await api.quizGrade(question.id, value);
      setGrade(result);
      if (result.correct) setCorrectCount((current) => current + 1);
      else setWrong((current) => [...current, { question, grade: result }]);
    } catch (err) {
      toast(err instanceof Error ? err.message : "判分失败", "error");
      setAnswer(null);
    } finally {
      setSubmitting(false);
    }
  };

  const next = () => {
    if (index + 1 >= questions.length) {
      setPhase("result");
      return;
    }
    setIndex((current) => current + 1);
    setAnswer(null);
    setGrade(null);
    setSpelling("");
  };

  useEffect(() => {
    if (phase !== "quiz" || !question) return;
    if (question.type !== "listening" && question.type !== "jp2cn") return;
    if (!settings["study.autoAudio"]) return;
    const timer = window.setTimeout(() => {
      void playOrSpeak(question.prompt.audio, question.prompt.text || "", {
        rate: Number(settings["audio.ttsRate"]) || 0.95,
        voiceURI: settings["audio.ttsVoice"] || undefined,
      });
    }, 240);
    return () => window.clearTimeout(timer);
  }, [phase, question, settings]);

  useEffect(() => {
    if (phase === "quiz" && question?.type === "spelling") {
      window.setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [phase, question]);

  useEffect(() => {
    if (phase !== "quiz") return;
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (grade) {
        if (event.key === "Enter") {
          event.preventDefault();
          next();
        }
        return;
      }
      if (question?.type === "spelling") return;
      const number = Number(event.key);
      if (number >= 1 && number <= 4 && question?.options[number - 1]) {
        event.preventDefault();
        void submit(question.options[number - 1].key);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, grade, question, index]);

  if (phase === "setup" || phase === "loading") {
    return (
      <div className="quiz-setup">
        <section className="card card-pad">
          <div className="card-head">
            <div>
              <div className="page-kicker">QUIZ</div>
              <div className="card-title" style={{ fontSize: 22, marginTop: 4 }}>
                小测 · 检查这一周的记忆
              </div>
              <div className="card-sub">看日选中、看中选日、听音选义、拼写读音和例句填空，答错自动进错题本。</div>
            </div>
            <span className="badge soft">{count} 题</span>
          </div>

          <div className="setting-row">
            <div className="setting-info">
              <b>考试等级</b>
              <span>可以多选，题目会从所选等级的词汇里抽取。</span>
            </div>
            <div className="level-checks">
              {LEVELS.map((level) => (
                <button
                  key={level}
                  type="button"
                  className={cn("chip", levels.includes(level) && "active")}
                  onClick={() =>
                    setLevels((current) =>
                      current.includes(level) ? current.filter((item) => item !== level) : [...current, level],
                    )
                  }
                >
                  {level}
                </button>
              ))}
            </div>
          </div>

          <div className="setting-row">
            <div className="setting-info">
              <b>题量</b>
              <span>建议 10 题一组，控制在 5 分钟内完成。</span>
            </div>
            <div className="seg">
              {[5, 8, 10, 15].map((option) => (
                <button key={option} type="button" className={count === option ? "active" : ""} onClick={() => setCount(option)}>
                  {option}
                </button>
              ))}
            </div>
          </div>

          <div className="setting-row">
            <div className="setting-info">
              <b>题型</b>
              <span>关闭不熟悉的题型，先用选择题热身。</span>
            </div>
            <div className="level-checks">
              {TYPES.map((type) => (
                <button
                  key={type.value}
                  type="button"
                  className={cn("chip", types.includes(type.value) && "active")}
                  onClick={() =>
                    setTypes((current) =>
                      current.includes(type.value) ? current.filter((item) => item !== type.value) : [...current, type.value],
                    )
                  }
                >
                  {type.label}
                </button>
              ))}
            </div>
          </div>

          {error ? <div className="error-box" style={{ marginTop: 12 }}>{error}</div> : null}

          <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
            <button type="button" className="btn primary lg" onClick={() => void start()} disabled={phase === "loading"}>
              <Sparkles size={16} />
              {phase === "loading" ? "正在出题…" : "开始小测"}
              <ArrowRight size={15} />
            </button>
            <button type="button" className="btn ghost lg" onClick={() => navigate("/vocabulary")}>
              先去背词
            </button>
          </div>
        </section>
      </div>
    );
  }

  if (phase === "result") {
    const accuracy = questions.length ? Math.round((correctCount / questions.length) * 100) : 0;
    return (
      <div className="quiz-result">
        <section className="card card-pad" style={{ textAlign: "center" }}>
          <div className="empty-icon" style={{ width: 62, height: 62, margin: "0 auto 10px" }}>
            <ClipboardList size={28} />
          </div>
          <div className="page-kicker">RESULT</div>
          <div className="quiz-score">
            {correctCount}
            <small> / {questions.length}</small>
          </div>
          <p className="muted" style={{ fontSize: 12.5, margin: 0 }}>
            正确率 {accuracy}%{accuracy >= 80 ? "，这组词掌握得不错。" : "，建议把错题加入今天的复习。"}
          </p>
          <div style={{ display: "flex", gap: 10, justifyContent: "center", marginTop: 18 }}>
            <button type="button" className="btn primary" onClick={() => void start()}>
              <RotateCcw size={15} />
              再来一组
            </button>
            <button type="button" className="btn ghost" onClick={() => setPhase("setup")}>
              调整题型
            </button>
            <button type="button" className="btn ghost" onClick={() => navigate("/stats")}>
              看错题统计
            </button>
          </div>
        </section>

        {wrong.length ? (
          <section className="card card-pad" style={{ marginTop: 16, textAlign: "left" }}>
            <div className="card-head">
              <div>
                <div className="card-title">这组错题</div>
                <div className="card-sub">已经记入错题本，复习时会再次出现</div>
              </div>
              <span className="badge soft">{wrong.length} 题</span>
            </div>
            <div>
              {wrong.map((item, wrongIndex) => (
                <div className="mistake-row" key={`${item.question.id}-${wrongIndex}`}>
                  <span className="w">{item.grade.word?.headword || item.question.prompt.text || "—"}</span>
                  <span className="d">
                    {item.grade.word?.kana} · {item.grade.word?.defSC || item.question.prompt.defSC}
                  </span>
                  <span className="n">{TYPE_LABEL[item.question.type]}</span>
                </div>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    );
  }

  if (!question) return null;

  const answered = Boolean(grade);
  const progress = ((index + (answered ? 1 : 0)) / questions.length) * 100;

  return (
    <div className="quiz-shell">
      <div className="quiz-progress">
        <span className="study-count">
          {index + 1} / {questions.length}
        </span>
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${progress}%` }} />
        </div>
        <span className="study-count">答对 {correctCount}</span>
      </div>

      <section className="quiz-card">
        <span className="quiz-type">
          {question.type === "listening" ? <Volume2 size={12} /> : <Sparkles size={12} />}
          {TYPE_LABEL[question.type]}
          {question.level ? <span style={{ marginLeft: 4, opacity: 0.7 }}>· {question.level}</span> : null}
        </span>

        {question.type === "listening" ? (
          <>
            <div className="quiz-prompt">{question.prompt.title}</div>
            <div className="quiz-audio">
              <AudioButton file={question.prompt.audio} text="" size="lg" tone="soft" />
              <div>
                <div style={{ fontSize: 13, fontWeight: 600 }}>听一遍，再选词义</div>
                <div className="muted" style={{ fontSize: 11 }}>
                  听不清可以点按钮再听
                </div>
              </div>
            </div>
          </>
        ) : question.type === "fill" ? (
          <>
            <div className="quiz-prompt">{question.prompt.title}</div>
            <div className="study-sentence" style={{ marginTop: 6 }}>
              <Ruby segments={question.prompt.segments || []} />
            </div>
            {question.prompt.defSC ? (
              <div className="muted" style={{ fontSize: 12 }}>
                译文：{question.prompt.defSC}
              </div>
            ) : null}
          </>
        ) : question.type === "spelling" ? (
          <>
            <div className="quiz-prompt">{question.prompt.title}</div>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div className="quiz-word">{question.prompt.text}</div>
              <AudioButton file={question.prompt.audio} text={question.prompt.text || ""} />
            </div>
          </>
        ) : (
          <>
            <div className="quiz-prompt">{question.prompt.title}</div>
            {question.type === "cn2jp" ? (
              <div className="quiz-cn">{question.prompt.text}</div>
            ) : (
              <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                <div className="quiz-word">{question.prompt.text}</div>
                {question.prompt.kana ? <span className="muted">{question.prompt.kana}</span> : null}
                <AudioButton file={question.prompt.audio} text={question.prompt.kana || question.prompt.text} />
              </div>
            )}
          </>
        )}

        {question.type === "spelling" ? (
          <form
            className="quiz-input-row"
            onSubmit={(event) => {
              event.preventDefault();
              if (spelling.trim()) void submit(spelling.trim());
            }}
          >
            <input
              ref={inputRef}
              className="input"
              value={spelling}
              onChange={(event) => setSpelling(event.target.value)}
              placeholder="输入假名（也接受 romaji）"
              disabled={answered}
              aria-label="输入读音"
            />
            <button type="submit" className="btn primary" disabled={answered || !spelling.trim()}>
              提交
            </button>
          </form>
        ) : (
          <div className="quiz-options" role="group" aria-label="选项">
            {question.options.map((option, optionIndex) => {
              const chosen = answer === option.key;
              const isCorrect = answered && option.key === grade?.answerKey;
              const isWrong = answered && chosen && !grade?.correct;
              return (
                <button
                  key={option.key}
                  type="button"
                  className={cn("option", isCorrect && "correct", isWrong && "wrong", answered && !isCorrect && !isWrong && "dim")}
                  onClick={() => void submit(option.key)}
                  disabled={answered || submitting}
                >
                  <span className="key">{optionIndex + 1}</span>
                  <span>{option.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {grade ? (
          <div className={`quiz-feedback ${grade.correct ? "ok" : "bad"}`}>
            <div className="fb-title">
              {grade.correct ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
              {grade.correct ? "答对了" : "答错了"}
            </div>
            <div className="fb-word">
              {grade.word ? (
                <>
                  <b style={{ fontFamily: "var(--font-serif)", fontSize: 16 }}>{grade.word.headword}</b>
                  <span className="muted">
                    （{grade.word.kana}）· {grade.word.defSC}
                  </span>
                  {question.type === "spelling" && grade.revealed ? (
                    <span className="muted"> · 正确读音：{grade.revealed}</span>
                  ) : null}
                </>
              ) : null}
            </div>
            {grade.word?.sentences?.[0] ? (
              <div className="sentence" style={{ marginTop: 10 }}>
                <div className="sentence-jp">
                  <Ruby
                    segments={
                      grade.word.sentences[0].segments?.length
                        ? grade.word.sentences[0].segments
                        : [{ t: grade.word.sentences[0].kanji }]
                    }
                  />
                </div>
                {grade.word.sentences[0].defSC ? (
                  <div className="sentence-cn">{grade.word.sentences[0].defSC}</div>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="quiz-foot">
          <span className="muted" style={{ fontSize: 11 }}>
            {answered ? "按 Enter 进入下一题" : question.type === "spelling" ? "输入假名后按 Enter 提交" : "按 1-4 选择答案"}
          </span>
          {answered ? (
            <button type="button" className="btn primary" onClick={next}>
              {index + 1 >= questions.length ? "查看结果" : "下一题"}
              <ArrowRight size={15} />
            </button>
          ) : null}
        </div>
      </section>

      <div style={{ marginTop: 12, display: "flex", gap: 8, justifyContent: "center" }}>
        <button type="button" className="btn ghost sm" onClick={() => setPhase("setup")}>
          重新设置
        </button>
        <button type="button" className="btn ghost sm" onClick={() => navigate("/stats")}>
          统计
        </button>
      </div>
    </div>
  );
}

export default QuizPage;
