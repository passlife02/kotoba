import { Loader2, Volume2 } from "lucide-react";
import { useState } from "react";

import { useApp } from "../lib/app-context";
import { playOrSpeak } from "../lib/audio";
import { cn } from "../lib/utils";

interface AudioButtonProps {
  file?: string | null;
  text?: string;
  size?: "sm" | "md" | "lg";
  tone?: "soft" | "ghost" | "plain";
  className?: string;
  label?: string;
  title?: string;
}

export function AudioButton({ file, text, size = "md", tone = "ghost", className, label, title }: AudioButtonProps) {
  const { settings, toast } = useApp();
  const [playing, setPlaying] = useState(false);

  const play = async (event: React.MouseEvent) => {
    event.stopPropagation();
    event.preventDefault();
    if (playing) return;
    setPlaying(true);
    try {
      await playOrSpeak(file, text || "", {
        rate: Number(settings["audio.ttsRate"]) || 0.95,
        voiceURI: settings["audio.ttsVoice"] || undefined,
      });
    } catch {
      toast("这条音频暂时无法播放", "error");
    } finally {
      setPlaying(false);
    }
  };

  const dims = size === "sm" ? 28 : size === "lg" ? 48 : 36;
  const icon = size === "sm" ? 14 : size === "lg" ? 20 : 16;

  return (
    <button
      type="button"
      className={cn("icon-btn", tone === "plain" && "plain-audio", className)}
      style={{
        width: label ? "auto" : dims,
        height: dims,
        padding: label ? "0 12px" : 0,
        borderRadius: size === "lg" ? 14 : 10,
        whiteSpace: "nowrap",
        ...(tone === "plain"
          ? { border: "1px solid transparent", background: "transparent" }
          : undefined),
      }}
      onClick={play}
      title={title || "播放日语发音"}
      aria-label={title || "播放日语发音"}
    >
      {playing ? <Loader2 size={icon} className="animate-spin" /> : <Volume2 size={icon} />}
      {label ? <span style={{ marginLeft: 6, fontSize: 12 }}>{label}</span> : null}
    </button>
  );
}
