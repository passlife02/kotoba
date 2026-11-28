import { Capacitor } from "@capacitor/core";
import { TextToSpeech } from "@capacitor-community/text-to-speech";

import { IS_LOCAL } from "./runtime";

let currentAudio: HTMLAudioElement | null = null;
let voiceCache: SpeechSynthesisVoice[] = [];

export interface SpeakOptions {
  rate?: number;
  voiceURI?: string;
  pitch?: number;
  onEnd?: () => void;
}

export function mediaUrl(name: string): string {
  return `/media/${encodeURIComponent(name)}`;
}

export function stopAll() {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio = null;
  }
  if (Capacitor.isNativePlatform()) {
    void TextToSpeech.stop().catch(() => undefined);
  }
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
}

export function playFile(name: string): Promise<void> {
  stopAll();
  return new Promise((resolve, reject) => {
    const audio = new Audio(mediaUrl(name));
    currentAudio = audio;
    audio.onended = () => resolve();
    audio.onerror = () => reject(new Error("音频加载失败"));
    audio.play().catch(reject);
  });
}

function pickVoice(voiceURI?: string): SpeechSynthesisVoice | null {
  if (!("speechSynthesis" in window)) return null;
  if (!voiceCache.length) voiceCache = window.speechSynthesis.getVoices();
  const voices = voiceCache.length ? voiceCache : window.speechSynthesis.getVoices();
  if (voiceURI) {
    const found = voices.find((voice) => voice.voiceURI === voiceURI);
    if (found) return found;
  }
  return (
    voices.find((voice) => /ja[-_]JP/i.test(voice.lang) && /kyoko|otoya|nanami|keita|haruka|ichiro/i.test(voice.name)) ||
    voices.find((voice) => /ja[-_]JP/i.test(voice.lang)) ||
    voices.find((voice) => /^ja/i.test(voice.lang)) ||
    null
  );
}

export function listJapaneseVoices(): { uri: string; name: string }[] {
  if (Capacitor.isNativePlatform()) {
    return [{ uri: "native", name: "设备系统日语语音" }];
  }
  if (!("speechSynthesis" in window)) return [];
  if (!voiceCache.length) voiceCache = window.speechSynthesis.getVoices();
  return voiceCache.filter((voice) => /^ja/i.test(voice.lang)).map((voice) => ({ uri: voice.voiceURI, name: voice.name }));
}

export async function speak(text: string, options: SpeakOptions = {}): Promise<void> {
  if (!text.trim()) return;

  if (Capacitor.isNativePlatform()) {
    try {
      if (currentAudio) {
        currentAudio.pause();
        currentAudio = null;
      }
      await TextToSpeech.stop().catch(() => undefined);
      await TextToSpeech.speak({
        text,
        lang: "ja-JP",
        rate: options.rate ?? 0.95,
        pitch: options.pitch ?? 1,
        volume: 1,
      });
      options.onEnd?.();
      return;
    } catch {
      /* fall through to Web Speech API */
    }
  }

  if (!("speechSynthesis" in window)) return;
  stopAll();
  return new Promise((resolve) => {
    const utterance = new SpeechSynthesisUtterance(text);
    const voice = pickVoice(options.voiceURI);
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang || "ja-JP";
    utterance.rate = options.rate ?? 0.95;
    utterance.pitch = options.pitch ?? 1;
    utterance.onend = () => {
      options.onEnd?.();
      resolve();
    };
    utterance.onerror = () => resolve();
    window.speechSynthesis.speak(utterance);
    window.speechSynthesis.onvoiceschanged = () => {
      voiceCache = window.speechSynthesis.getVoices();
    };
  });
}

/** Play a deck audio file in server mode; fall back to Japanese TTS everywhere else. */
export async function playOrSpeak(
  file: string | null | undefined,
  fallbackText: string,
  options: SpeakOptions = {},
): Promise<void> {
  if (!IS_LOCAL && file) {
    try {
      await playFile(file);
      return;
    } catch {
      /* fall through to TTS */
    }
  }
  await speak(fallbackText, options);
}
