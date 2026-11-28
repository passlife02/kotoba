import clsx, { type ClassValue } from "clsx";

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

export function pad(n: number) {
  return String(n).padStart(2, "0");
}

export function formatDate(ms: number | Date | string) {
  const d = new Date(ms);
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`;
}

export function dayLabel(key: string) {
  const d = new Date(`${key}T00:00:00`);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

export function weekdayCN(ms: number | Date | string) {
  return "日一二三四五六"[new Date(ms).getDay()];
}

export function todayCN() {
  const d = new Date();
  const weekdays = "日一二三四五六";
  return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日 · 星期${weekdays[d.getDay()]}`;
}

export function greeting() {
  const h = new Date().getHours();
  if (h < 5) return "夜深了";
  if (h < 11) return "おはよう";
  if (h < 14) return "こんにちは";
  if (h < 18) return "こんにちは";
  return "こんばんは";
}

export function levelClass(level: string) {
  return `badge level-${String(level).toLowerCase()}`;
}

export function freqClass(freq: string | null) {
  if (!freq) return "badge soft";
  if (freq === "高频") return "badge freq-high";
  if (freq === "中频") return "badge freq-mid";
  return "badge freq-low";
}

export function stateLabel(state: number) {
  switch (state) {
    case 0:
      return "未学";
    case 1:
      return "学习中";
    case 2:
      return "复习中";
    case 3:
      return "重学";
    default:
      return "未学";
  }
}

export function stateDot(state: number) {
  switch (state) {
    case 1:
      return "dot learning";
    case 2:
      return "dot review";
    case 3:
      return "dot relearning";
    default:
      return "dot new";
  }
}

export function pct(value: number, total: number) {
  if (!total) return 0;
  return Math.max(0, Math.min(100, Math.round((value / total) * 100)));
}

export function shortNum(n: number) {
  if (n >= 10000) return `${(n / 10000).toFixed(1)}w`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

export function initials(name: string) {
  const trimmed = (name || "").trim();
  if (!trimmed) return "学";
  return trimmed.slice(0, 1).toUpperCase();
}

export function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function daysAgo(n: number) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - n);
  return d;
}
