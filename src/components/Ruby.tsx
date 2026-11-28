import type { CSSProperties } from "react";

import { useApp } from "../lib/app-context";
import type { Segment } from "../lib/types";

interface RubyProps {
  segments: Segment[];
  showRuby?: boolean;
  highlight?: boolean;
  className?: string;
  style?: CSSProperties;
}

export function Ruby({ segments, showRuby = true, highlight = true, className, style }: RubyProps) {
  const { settings } = useApp();
  const rubyOn = showRuby && Boolean(settings["display.ruby"]);
  return (
    <span className={className} style={style} lang="ja">
      {segments.map((segment, index) => {
        if (segment.blank) {
          return (
            <span key={index} className="blank">
              ＿＿＿
            </span>
          );
        }
        const content =
          segment.r && rubyOn ? (
            <ruby>
              {segment.t}
              <rt>{segment.r}</rt>
            </ruby>
          ) : (
            <span>{segment.t}</span>
          );
        if (segment.hi && highlight) {
          return <mark key={index}>{content}</mark>;
        }
        return <span key={index}>{content}</span>;
      })}
    </span>
  );
}
