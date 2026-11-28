import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Flame,
  GraduationCap,
  RotateCcw,
  Sparkles,
  Target,
  Volume2,
} from "lucide-react";
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

import { AudioButton } from "../components/AudioButton";
import { Heatmap } from "../components/Heatmap";
import { ProgressRing } from "../components/ProgressRing";
import { Ruby } from "../components/Ruby";
import { useWordSheet } from "../components/WordSheet";
import { useApp } from "../lib/app-context";
import { dayLabel, formatDate, greeting, levelClass, pct, todayCN } from "../lib/utils";

export function DashboardPage() {
  const { dashboard, refreshDashboard, loading, error } = useApp();
  const navigate = useNavigate();
  const { openWord } = useWordSheet();

  useEffect(() => {
    void refreshDashboard();
  }, [refreshDashboard]);

  if (error && !dashboard) {
    return (
      <div className="card card-pad" style={{ marginTop: 20 }}>
        <div className="error-box">{error}</div>
        <p className="muted" style={{ fontSize: 12, marginTop: 10 }}>
          本地服务可能未启动。请运行 <code className="mono">npm run dev</code> 或 <code className="mono">npm start</code>。
        </p>
      </div>
    );
  }

  if (!dashboard || loading) {
    return (
      <>
        <div className="skeleton" style={{ height: 190 }} />
        <div className="stat-grid">
          {Array.from({ length: 4 }).map((_, index) => (
            <div className="skeleton" style={{ height: 108 }} key={index} />
          ))}
        </div>
        <div className="dash-grid">
          <div className="skeleton" style={{ height: 280 }} />
          <div className="skeleton" style={{ height: 280 }} />
        </div>
      </>
    );
  }

  const { plan, targets, levels, dailySentence, heatmap, recent } = dashboard;
  const newPct = pct(plan.newToday, plan.dailyNew);
  const reviewTotal = plan.reviewToday + plan.due;
  const reviewPct = pct(plan.reviewToday, Math.max(reviewTotal, 1));
  const weekMax = Math.max(1, ...recent.map((day) => day.total));
  const targetText = targets.length ? targets.join(" · ") : "N5";

  return (
    <>
      <section className="hero">
        <div className="hero-main">
          <div className="hero-date">
            <CalendarDays size={13} />
            {todayCN()}
            <b>{targetText}</b>
          </div>
          <h2 className="hero-title">
            {greeting()}，<span>今日も一歩ずつ</span>
          </h2>
          <p className="hero-sub">
            {dashboard.plan.due > 0
              ? `有 ${dashboard.plan.due} 张卡片等待复习，先复习再学新词，记忆会更牢。`
              : `今天还可以学 ${plan.newRemaining} 个新词，学完用 5 分钟小测巩固一下。`}
          </p>
          <div className="hero-actions">
            <button type="button" className="btn primary" onClick={() => navigate("/study")} disabled={plan.newRemaining <= 0}>
              <GraduationCap size={16} />
              开始新学
              <ArrowRight size={15} />
            </button>
            <button type="button" className="btn ghost" onClick={() => navigate("/review")}>
              <RotateCcw size={15} />
              复习 {plan.due > 0 ? plan.due : ""}
            </button>
            <button type="button" className="btn ghost" onClick={() => navigate("/quiz")}>
              <Sparkles size={15} />
              来一轮小测
            </button>
          </div>
        </div>
        <div className="hero-side">
          <div className="hero-side-row">
            <ProgressRing value={newPct} size={52} stroke={5} label={`${plan.newToday}`} />
            <div>
              <div className="hero-side-label">今日新词</div>
              <div className="hero-side-value">
                {plan.newToday} <span style={{ color: "var(--ink-3)", fontSize: 12 }}>/ {plan.dailyNew}</span>
              </div>
            </div>
          </div>
          <div className="hero-side-row">
            <ProgressRing value={reviewPct} size={52} stroke={5} tone="sky" label={`${plan.reviewToday}`} />
            <div>
              <div className="hero-side-label">今日复习</div>
              <div className="hero-side-value">
                {plan.reviewToday} <span style={{ color: "var(--ink-3)", fontSize: 12 }}>/ {reviewTotal || 0}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-icon">
              <Target size={17} />
            </span>
            <span className="stat-foot">{plan.newRemaining} 个可用</span>
          </div>
          <div className="stat-value">
            {plan.newToday}
            <small>词</small>
          </div>
          <div className="stat-label">今日新学</div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-icon sky">
              <RotateCcw size={17} />
            </span>
            <span className="stat-foot">到期 {plan.due}</span>
          </div>
          <div className="stat-value">
            {plan.due}
            <small>张</small>
          </div>
          <div className="stat-label">待复习卡片</div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-icon gold">
              <Flame size={17} />
            </span>
            <span className="stat-foot">最长 {dashboard.maxStreak} 天</span>
          </div>
          <div className="stat-value">
            {dashboard.streak}
            <small>天</small>
          </div>
          <div className="stat-label">连续学习</div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-icon green">
              <BookOpen size={17} />
            </span>
            <span className="stat-foot">共 {dashboard.totalWords.toLocaleString()} 词</span>
          </div>
          <div className="stat-value">
            {dashboard.totalLearned.toLocaleString()}
            <small>词</small>
          </div>
          <div className="stat-label">已学词汇</div>
        </div>
      </div>

      <div className="dash-grid">
        <section className="card card-pad">
          <div className="card-head">
            <div>
              <div className="card-title">今日目标</div>
              <div className="card-sub">按自己的节奏，完成今天的日语练习</div>
            </div>
            <span className="badge soft">{targetText}</span>
          </div>

          <div className="goal-list">
            <div className="goal">
              <ProgressRing value={newPct} size={62} stroke={6} label={`${newPct}%`} />
              <div className="goal-body">
                <div className="goal-title">
                  新学单词
                  <span>
                    {plan.newToday} / {plan.dailyNew}
                  </span>
                </div>
                <div className="goal-sub">先测后学，答对两次自动标记为掌握</div>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${newPct}%` }} />
                </div>
              </div>
            </div>
            <div className="goal">
              <ProgressRing value={reviewPct} size={62} stroke={6} tone="sky" label={`${reviewPct}%`} />
              <div className="goal-body">
                <div className="goal-title">
                  间隔复习
                  <span>
                    {plan.reviewToday} / {reviewTotal}
                  </span>
                </div>
                <div className="goal-sub">FSRS 根据你的作答安排下一次复习</div>
                <div className="progress-track">
                  <div className="progress-fill sky" style={{ width: `${reviewPct}%` }} />
                </div>
              </div>
            </div>
          </div>

          <div className="section-title" style={{ marginTop: 22 }}>
            等级进度
          </div>
          <div>
            {levels.map((level) => (
              <div className="level-row" key={level.level}>
                <span className={levelClass(level.level)}>{level.level}</span>
                <div className="bar">
                  <i style={{ width: `${Math.max(level.pct, level.learned ? 2 : 0)}%` }} />
                </div>
                <span className="num">
                  {level.learned}/{level.total}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="card card-pad daily-card">
          <div className="card-head" style={{ marginBottom: 4 }}>
            <div>
              <div className="card-title">每日一句</div>
              <div className="card-sub">从今天的句子里，记一个词</div>
            </div>
            {dailySentence ? (
              <AudioButton file={dailySentence.sentence.audio} text={dailySentence.sentence.kanji} size="sm" />
            ) : null}
          </div>
          {dailySentence ? (
            <>
              <div className="daily-jp">
                <Ruby
                  segments={
                    dailySentence.sentence.segments?.length
                      ? dailySentence.sentence.segments
                      : [{ t: dailySentence.sentence.kanji }]
                  }
                />
              </div>
              <div className="daily-cn">{dailySentence.sentence.defSC || "（暂无译文）"}</div>
              <div className="daily-meta">
                <span className={levelClass(dailySentence.word.level)}>{dailySentence.word.level}</span>
                <button
                  type="button"
                  className="chip"
                  onClick={() => openWord(dailySentence.word.id)}
                  style={{ height: 24, fontSize: 11 }}
                >
                  <Volume2 size={12} />
                  {dailySentence.word.headword}
                </button>
                <span>{dailySentence.word.defSC}</span>
              </div>
            </>
          ) : (
            <div className="muted" style={{ fontSize: 12 }}>
              还没有可用例句。
            </div>
          )}

          <div className="section-title" style={{ marginTop: 16 }}>
            近 7 天
          </div>
          <div className="recent-bars">
            {recent.map((day) => (
              <div className="recent-bar" key={day.date} title={`${day.date} · ${day.total} 次`}>
                <i style={{ height: `${Math.max(4, (day.total / weekMax) * 58)}px` }} />
                <span>{dayLabel(day.date)}</span>
              </div>
            ))}
          </div>
          <div className="stat-foot" style={{ marginTop: 6 }}>
            {dashboard.accuracy30 != null ? `近 30 天正确率 ${dashboard.accuracy30}%` : "完成第一次复习后开始统计"}
          </div>
        </section>
      </div>

      <section className="card card-pad" style={{ marginTop: 16 }}>
        <div className="card-head">
          <div>
            <div className="card-title">学习轨迹</div>
            <div className="card-sub">最近半年每天的复习次数</div>
          </div>
          <span className="badge soft">共 {dashboard.activeDays} 天有记录</span>
        </div>
        <Heatmap data={heatmap} variant="compact" />
      </section>

      {!dashboard.mediaReady ? (
        <div className="error-box" style={{ marginTop: 16 }}>
          没有找到音频目录，单词发音会退回到浏览器 TTS。可在设置 → 数据里修改音频根目录。
        </div>
      ) : null}
    </>
  );
}

export default DashboardPage;
