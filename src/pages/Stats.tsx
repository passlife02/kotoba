import { BarChart3, Clock3, Flame, Target } from "lucide-react";
import { useEffect, useId, useMemo, useState } from "react";

import { EmptyState } from "../components/EmptyState";
import { Heatmap } from "../components/Heatmap";
import { useWordSheet } from "../components/WordSheet";
import { api } from "../lib/api";
import { dayLabel, levelClass } from "../lib/utils";
import type { StatsData } from "../lib/types";

function fmtDuration(ms: number) {
  if (!ms) return "0 分钟";
  const minutes = Math.round(ms / 60000);
  if (minutes < 60) return `${minutes} 分钟`;
  const hours = Math.floor(minutes / 60);
  return `${hours} 小时 ${minutes % 60} 分`;
}

export function StatsPage() {
  const [data, setData] = useState<StatsData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const gradientId = useId().replace(/:/g, "");
  const { openWord } = useWordSheet();

  useEffect(() => {
    let alive = true;
    api
      .stats()
      .then((value) => alive && setData(value))
      .catch((err) => alive && setError(err.message))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  const heatStats = useMemo(() => {
    if (!data) return { total: 0, active: 0, max: 0, maxStreak: 0 };
    let total = 0;
    let active = 0;
    let max = 0;
    let streak = 0;
    let maxStreak = 0;
    let previous: string | null = null;
    for (const day of data.heatmap) {
      total += day.count;
      if (day.count > 0) active += 1;
      max = Math.max(max, day.count);
      const next = previous
        ? new Date(`${day.date}T00:00:00`).getTime() - new Date(`${previous}T00:00:00`).getTime() === 86400000
        : false;
      streak = day.count > 0 ? (next ? streak + 1 : 1) : 0;
      maxStreak = Math.max(maxStreak, streak);
      previous = day.date;
    }
    return { total, active, max, maxStreak };
  }, [data]);

  if (loading) {
    return (
      <>
        <div className="stat-grid">
          {Array.from({ length: 4 }).map((_, index) => (
            <div className="skeleton" style={{ height: 108 }} key={index} />
          ))}
        </div>
        <div className="skeleton" style={{ height: 240, marginTop: 16 }} />
      </>
    );
  }

  if (error || !data) {
    return (
      <div className="card">
        <EmptyState
          icon={<BarChart3 size={22} />}
          title="还没有学习数据"
          description={error || "完成第一次新学或复习后，这里会出现热力图、复习预测和错题统计。"}
        />
      </div>
    );
  }

  const forecastMax = Math.max(1, ...data.forecast.map((day) => day.due));
  const trendMax = Math.max(1, ...data.trend.map((day) => day.total));
  const trendWidth = 600;
  const trendHeight = 140;
  const points = data.trend.map((day, index) => {
    const x = (index / Math.max(1, data.trend.length - 1)) * trendWidth;
    const y = trendHeight - (day.total / trendMax) * (trendHeight - 22) - 6;
    const yCorrect = trendHeight - (day.correct / trendMax) * (trendHeight - 22) - 6;
    return { x, y, yCorrect, ...day };
  });
  const linePath = points.map((point, index) => `${index ? "L" : "M"}${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(" ");
  const areaPath = `${linePath} L${trendWidth},${trendHeight} L0,${trendHeight} Z`;
  const correctPath = points.map((point, index) => `${index ? "L" : "M"}${point.x.toFixed(1)},${point.yCorrect.toFixed(1)}`).join(" ");
  const masteryTotal = Object.values(data.mastery).reduce((sum, value) => sum + value, 0);

  return (
    <>
      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-icon">
              <BarChart3 size={17} />
            </span>
            <span className="stat-foot">合计</span>
          </div>
          <div className="stat-value">
            {data.totals.reviews.toLocaleString()}
            <small>次</small>
          </div>
          <div className="stat-label">累计复习</div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-icon green">
              <Target size={17} />
            </span>
            <span className="stat-foot">近 30 天 {data.totals.reviews30}</span>
          </div>
          <div className="stat-value">
            {data.totals.accuracy != null ? `${data.totals.accuracy}%` : "—"}
          </div>
          <div className="stat-label">总体正确率</div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-icon gold">
              <Flame size={17} />
            </span>
            <span className="stat-foot">最长 {data.maxStreak} 天</span>
          </div>
          <div className="stat-value">
            {data.streak}
            <small>天</small>
          </div>
          <div className="stat-label">当前连续学习</div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-icon sky">
              <Clock3 size={17} />
            </span>
            <span className="stat-foot">累计</span>
          </div>
          <div className="stat-value" style={{ fontSize: 21 }}>
            {fmtDuration(data.totals.studyMs)}
          </div>
          <div className="stat-label">学习时长</div>
        </div>
      </div>

      <section className="card card-pad" style={{ marginTop: 16 }}>
        <div className="card-head">
          <div>
            <div className="card-title">学习热力图</div>
            <div className="card-sub">最近一年每天的复习次数，颜色越深代表记得越勤</div>
          </div>
          <span className="badge soft">{data.activeDays} 天有记录</span>
        </div>
        <div className="stats" style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginBottom: 14 }}>
          {[
            { k: "全年记录", v: heatStats.total, unit: "次" },
            { k: "有记录天数", v: heatStats.active, unit: "天" },
            { k: "最长连续", v: heatStats.maxStreak, unit: "天" },
            { k: "单日最高", v: heatStats.max, unit: "次" },
          ].map((item) => (
            <div key={item.k} style={{ padding: "12px 14px", borderRadius: 13, background: "color-mix(in srgb, var(--ink) 4%, transparent)" }}>
              <span style={{ fontSize: 10.5, color: "var(--ink-3)" }}>{item.k}</span>
              <div style={{ fontSize: 21, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
                {item.v}
                <small style={{ fontSize: 11, fontWeight: 500, color: "var(--ink-3)", marginLeft: 3 }}>{item.unit}</small>
              </div>
            </div>
          ))}
        </div>
        <Heatmap data={data.heatmap} variant="full" />
      </section>

      <div className="stats-grid">
        <section className="card stat-panel">
          <div className="card-head">
            <div>
              <div className="card-title">未来 7 天复习预测</div>
              <div className="card-sub">FSRS 按当前记忆强度排出的到期卡片</div>
            </div>
          </div>
          <div className="forecast">
            {data.forecast.map((day) => (
              <div className="forecast-day" key={day.date}>
                <b>{day.due}</b>
                <i style={{ height: `${Math.max(4, (day.due / forecastMax) * 84)}px` }} />
                <span>{dayLabel(day.date)}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="card stat-panel">
          <div className="card-head">
            <div>
              <div className="card-title">记忆状态</div>
              <div className="card-sub">已学词汇在 FSRS 中的分布</div>
            </div>
          </div>
          {masteryTotal ? (
            <div>
              {[
                { state: "1", label: "学习中", color: "var(--gold)" },
                { state: "2", label: "复习中", color: "var(--green)" },
                { state: "3", label: "重学", color: "var(--red)" },
              ].map((item) => {
                const value = data.mastery[item.state] || 0;
                return (
                  <div className="mastery-row" key={item.state}>
                    <span style={{ width: 52, color: "var(--ink-2)" }}>{item.label}</span>
                    <div className="bar">
                      <i style={{ width: `${(value / masteryTotal) * 100}%`, background: item.color }} />
                    </div>
                    <span style={{ width: 44, textAlign: "right", color: "var(--ink-3)", fontVariantNumeric: "tabular-nums" }}>
                      {value}
                    </span>
                  </div>
                );
              })}
              <div className="divider" />
              <div className="muted" style={{ fontSize: 11.5 }}>
                已学 {data.totals.newWords.toLocaleString()} 个词 · 正在复习 {masteryTotal} 个
              </div>
            </div>
          ) : (
            <div className="muted" style={{ fontSize: 12, padding: "14px 0" }}>
              还没有进入复习的词汇。
            </div>
          )}
        </section>
      </div>

      <div className="stats-grid">
        <section className="card stat-panel">
          <div className="card-head">
            <div>
              <div className="card-title">近 14 天节奏</div>
              <div className="card-sub">柱线叠图：面积是复习量，细线是答对量</div>
            </div>
          </div>
          <svg className="trend-svg" viewBox={`0 0 ${trendWidth} ${trendHeight}`} preserveAspectRatio="none" role="img" aria-label="近 14 天复习量趋势">
            <defs>
              <linearGradient id={`trend-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--brand)" stopOpacity="0.35" />
                <stop offset="100%" stopColor="var(--brand)" stopOpacity="0.02" />
              </linearGradient>
            </defs>
            <path d={areaPath} fill={`url(#trend-${gradientId})`} />
            <path d={linePath} fill="none" stroke="var(--brand)" strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" />
            <path d={correctPath} fill="none" stroke="var(--green)" strokeWidth={1.4} strokeDasharray="4 4" />
            {points.map((point) => (
              <circle key={point.date} cx={point.x} cy={point.y} r={2.4} fill="var(--brand)" />
            ))}
          </svg>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 9.5, color: "var(--ink-3)" }}>
            {data.trend.map((day, index) =>
              index % 2 === 0 ? <span key={day.date}>{dayLabel(day.date)}</span> : <span key={day.date} />,
            )}
          </div>
        </section>

        <section className="card stat-panel">
          <div className="card-head">
            <div>
              <div className="card-title">等级进度</div>
              <div className="card-sub">各 JLPT 等级已学词数</div>
            </div>
          </div>
          {data.levels.map((level) => (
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
        </section>
      </div>

      <section className="card card-pad" style={{ marginTop: 16 }}>
        <div className="card-head">
          <div>
            <div className="card-title">错题本</div>
            <div className="card-sub">小测答错的词，点开可以看词条</div>
          </div>
          <span className="badge soft">{data.mistakes.length} 个</span>
        </div>
        {data.mistakes.length ? (
          <div>
            {data.mistakes.map((mistake) => (
              <button
                type="button"
                key={mistake.id}
                className="mistake-row"
                style={{ width: "100%", border: 0, borderBottom: "1px solid var(--line)", background: "transparent", textAlign: "left", cursor: "pointer" }}
                onClick={() => openWord(mistake.id)}
              >
                <span className="w">{mistake.headword}</span>
                <span className="d">
                  {mistake.kana} · {mistake.defSC}
                </span>
                <span className={levelClass(mistake.level)}>{mistake.level}</span>
                <span className="n">错 {mistake.count} 次</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="muted" style={{ fontSize: 12, padding: "12px 0" }}>
            还没有错题。去做一轮小测试试。
          </div>
        )}
      </section>
    </>
  );
}

export default StatsPage;
