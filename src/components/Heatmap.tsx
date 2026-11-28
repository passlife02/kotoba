import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import type { HeatmapDay } from "../lib/types";

const WEEK = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

interface HeatmapProps {
  data: HeatmapDay[];
  variant?: "compact" | "full";
  className?: string;
  showLegend?: boolean;
}

interface Geometry {
  width: number;
  height: number;
  cell: number;
  gap: number;
  offsetX: number;
  labelHeight: number;
  cols: number;
}

function levelOf(count: number) {
  if (count <= 0) return 0;
  if (count <= 2) return 1;
  if (count <= 4) return 2;
  if (count <= 7) return 3;
  return 4;
}

function fmtDate(key: string) {
  const d = new Date(`${key}T00:00:00`);
  return `${d.getMonth() + 1} 月 ${d.getDate()} 日`;
}

export function Heatmap({ data, variant = "compact", className, showLegend = true }: HeatmapProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [geo, setGeo] = useState<Geometry | null>(null);
  const [hover, setHover] = useState<{ index: number; x: number; y: number } | null>(null);

  const stats = useMemo(() => {
    let active = 0;
    let total = 0;
    let max = 0;
    let maxIndex = 0;
    let streak = 0;
    let maxStreak = 0;
    let previous: string | null = null;
    data.forEach((day, index) => {
      total += day.count;
      if (day.count > 0) active += 1;
      if (day.count > max) {
        max = day.count;
        maxIndex = index;
      }
      const isNext = previous ? new Date(`${day.date}T00:00:00`).getTime() - new Date(`${previous}T00:00:00`).getTime() === 86400000 : false;
      streak = day.count > 0 && isNext ? streak + 1 : day.count > 0 ? 1 : 0;
      maxStreak = Math.max(maxStreak, streak);
      previous = day.date;
    });
    return { active, total, max, maxIndex, maxStreak };
  }, [data]);

  const layout = useCallback(() => {
    const wrap = wrapRef.current;
    if (!wrap || !data.length) return;
    const width = wrap.clientWidth;
    if (!width) return;
    const full = variant === "full";
    const gutter = full ? 24 : 0;
    const labelHeight = full ? 22 : 14;
    const first = new Date(`${data[0]?.date || "2026-01-01"}T00:00:00`);
    const offset = first.getDay();
    const cols = Math.ceil((offset + data.length) / 7);
    const ratio = 0.17;
    const cell = Math.max(3, (width - gutter) / (cols + (cols - 1) * ratio));
    const gap = cell * ratio;
    const height = Math.round(labelHeight + 7 * cell + 6 * gap + 1);
    setGeo({ width, height, cell, gap, offsetX: gutter, labelHeight, cols });
  }, [data, variant]);

  useLayoutEffect(() => {
    layout();
    const wrap = wrapRef.current;
    if (!wrap || typeof ResizeObserver === "undefined") return;
    let lastWidth = wrap.clientWidth;
    const observer = new ResizeObserver(() => {
      if (wrap.clientWidth === lastWidth) return;
      lastWidth = wrap.clientWidth;
      layout();
    });
    observer.observe(wrap);
    return () => observer.disconnect();
  }, [layout]);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const onLeave = () => setHover(null);
    wrap.addEventListener("pointerleave", onLeave);
    return () => wrap.removeEventListener("pointerleave", onLeave);
  }, []);

  const onMove = (event: React.PointerEvent<SVGSVGElement>) => {
    const target = event.target as Element;
    const value = target.getAttribute?.("data-i");
    if (value === null || value === undefined) return;
    const index = Number(value);
    if (!geo || !data[index]) return;
    const first = new Date(`${data[0].date}T00:00:00`);
    const cellIndex = first.getDay() + index;
    const col = Math.floor(cellIndex / 7);
    const row = cellIndex % 7;
    const x = geo.offsetX + col * (geo.cell + geo.gap) + geo.cell / 2;
    const y = geo.labelHeight + row * (geo.cell + geo.gap);
    setHover({ index, x, y });
  };

  const months = useMemo(() => {
    if (!data.length) return [];
    const out: { label: string; col: number }[] = [];
    let lastMonth = -1;
    let lastCol = -2;
    data.forEach((day, index) => {
      const d = new Date(`${day.date}T00:00:00`);
      if (d.getMonth() !== lastMonth) {
        lastMonth = d.getMonth();
        const cellIndex = new Date(`${data[0].date}T00:00:00`).getDay() + index;
        const col = Math.floor(cellIndex / 7);
        if (col <= lastCol) return;
        lastCol = col;
        out.push({ label: `${d.getMonth() + 1}月`, col });
      }
    });
    return out;
  }, [data]);

  const full = variant === "full";
  const hovered = hover ? data[hover.index] : null;
  const busy = !geo || !data.length;

  return (
    <div className={className}>
      <div className="heatmap-wrap" ref={wrapRef}>
        {!busy && geo ? (
          <svg
            className="heatmap-svg"
            width={geo.width}
            height={geo.height}
            viewBox={`0 0 ${geo.width} ${geo.height}`}
            role="img"
            aria-label={`最近 ${data.length} 天的学习热力图，共 ${stats.total} 次复习`}
            onPointerMove={onMove}
          >
            {months.map((month) => (
              <text
                key={month.label + month.col}
                className="heatmap-label"
                x={geo.offsetX + month.col * (geo.cell + geo.gap)}
                y={geo.labelHeight - 6}
              >
                {full ? month.label : month.label.replace("月", "")}
              </text>
            ))}
            {full
              ? [
                  { label: "一", row: 1 },
                  { label: "三", row: 3 },
                  { label: "五", row: 5 },
                ].map((item) => (
                  <text
                    key={item.label}
                    className="heatmap-label"
                    x={0}
                    y={geo.labelHeight + item.row * (geo.cell + geo.gap) + geo.cell * 0.86}
                  >
                    {item.label}
                  </text>
                ))
              : null}
            {data.map((day, index) => {
              const first = new Date(`${data[0].date}T00:00:00`);
              const cellIndex = first.getDay() + index;
              const col = Math.floor(cellIndex / 7);
              const row = cellIndex % 7;
              return (
                <rect
                  key={day.date}
                  className={`heatmap-cell l${levelOf(day.count)}${hover?.index === index ? " on" : ""}`}
                  x={geo.offsetX + col * (geo.cell + geo.gap)}
                  y={geo.labelHeight + row * (geo.cell + geo.gap)}
                  width={geo.cell}
                  height={geo.cell}
                  rx={Math.min(geo.cell * 0.24, 3)}
                  data-i={index}
                />
              );
            })}
          </svg>
        ) : (
          <div className="skeleton" style={{ height: full ? 130 : 80 }} />
        )}
        <div
          className={`heatmap-tip${hover ? " on" : ""}`}
          style={hover ? { left: hover.x, top: hover.y } : undefined}
        >
          {hovered ? (
            <>
              <b>{fmtDate(hovered.date)}</b> {WEEK[new Date(`${hovered.date}T00:00:00`).getDay()]} ·{" "}
              {hovered.count ? `${hovered.count} 次` : "无记录"}
            </>
          ) : null}
        </div>
      </div>
      {showLegend ? (
        <div className="heatmap-foot">
          <span>
            {stats.active} 天有记录 · 最长连续 {stats.maxStreak} 天
          </span>
          <span className="heatmap-legend" aria-hidden="true">
            少
            <i className="l0" />
            <i className="l1" />
            <i className="l2" />
            <i className="l3" />
            <i className="l4" />
            多
          </span>
        </div>
      ) : null}
    </div>
  );
}

export { levelOf };
