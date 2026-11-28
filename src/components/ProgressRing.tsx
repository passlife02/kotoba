import { useId } from "react";

interface ProgressRingProps {
  value: number;
  size?: number;
  stroke?: number;
  tone?: "brand" | "sky" | "gold" | "green";
  label?: string;
}

const COLORS: Record<string, [string, string]> = {
  brand: ["var(--brand)", "var(--sky)"],
  sky: ["var(--sky)", "var(--brand)"],
  gold: ["var(--gold)", "var(--brand)"],
  green: ["var(--green)", "var(--sky)"],
};

export function ProgressRing({ value, size = 62, stroke = 6, tone = "brand", label }: ProgressRingProps) {
  const id = useId().replace(/:/g, "");
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, value));
  const [from, to] = COLORS[tone] || COLORS.brand;
  return (
    <div className="kring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <defs>
          <linearGradient id={`ring-${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={from} />
            <stop offset="100%" stopColor={to} />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="color-mix(in srgb, var(--ink) 10%, transparent)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={`url(#ring-${id})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${(clamped / 100) * circumference} ${circumference}`}
          style={{ transition: "stroke-dasharray 0.6s cubic-bezier(.2,.8,.25,1)" }}
        />
      </svg>
      <span>{label ?? `${Math.round(clamped)}%`}</span>
    </div>
  );
}
