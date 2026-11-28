const SYSTEM_PROMPT = `你是 Kotoba（言葉）里的日语私教，服务对象是中文母语的日语学习者。
规则：
1. 用简体中文解释，日语原词保留汉字与假名（必要时用「汉字（假名）」格式）。
2. 先给结论，再给最少但够用的例子；不超过 6 行，除非用户要求展开。
3. 讲解词义时区分词性、常用搭配和语感；讲解语法时给接续和 2 个例句。
4. 不确定的内容直说，不要编造出处、真题或评分。
5. 不主动推销、不输出医疗/法律等无关建议。`;

export function normalizeBaseUrl(baseUrl) {
  let base = String(baseUrl || "").trim().replace(/\/+$/, "");
  if (!base) return "";
  if (base.endsWith("/chat/completions")) return base;
  return `${base}/chat/completions`;
}

export async function chatCompletion({ settings, messages }) {
  const apiKey = settings["ai.apiKey"];
  const base = normalizeBaseUrl(settings["ai.baseUrl"]);
  const model = settings["ai.model"];
  if (!apiKey || !base || !model) {
    const err = new Error("AI 尚未配置，请先在设置里填写 Base URL、模型和 API Key");
    err.code = "AI_NOT_CONFIGURED";
    throw err;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45000);
  try {
    const response = await fetch(base, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.6,
        max_tokens: 900,
        messages: [{ role: "system", content: SYSTEM_PROMPT }, ...messages],
      }),
      signal: controller.signal,
    });
    const text = await response.text();
    if (!response.ok) {
      const err = new Error(`AI 服务返回 ${response.status}：${text.slice(0, 300)}`);
      err.code = "AI_UPSTREAM";
      throw err;
    }
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      const err = new Error("AI 服务返回了非 JSON 内容，请检查 Base URL 是否为 OpenAI 兼容接口");
      err.code = "AI_BAD_RESPONSE";
      throw err;
    }
    const content = data?.choices?.[0]?.message?.content;
    if (!content) {
      const err = new Error("AI 没有返回内容，请稍后重试");
      err.code = "AI_EMPTY";
      throw err;
    }
    return { content, model: data.model || model };
  } catch (err) {
    if (err.name === "AbortError") {
      const timeout = new Error("AI 请求超时（45 秒），请检查网络或稍后重试");
      timeout.code = "AI_TIMEOUT";
      throw timeout;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export function localExplanation(word) {
  if (!word) return "没有找到这个词。";
  const lines = [];
  lines.push(`【${word.headword}】${word.kana ? `（${word.kana}）` : ""} ${word.pitch ? `音调 ${word.pitch}` : ""}`.trim());
  lines.push(`词性：${word.posLabels?.join("、") || word.pos || "未标注"} · 等级：${word.level || "-"}${word.freqClass ? ` · ${word.freqClass}` : ""}`);
  lines.push(`释义：${word.defSC || "暂无"}`);
  if (word.plus) lines.push(`补充：${word.plus}`);
  const examples = (word.sentences || []).filter((s) => s.type === "例").slice(0, 2);
  if (examples.length) {
    lines.push("例句：");
    for (const s of examples) lines.push(`· ${s.kanji}${s.defSC ? ` —— ${s.defSC}` : ""}`);
  }
  const related = (word.sentences || []).filter((s) => s.type === "関").slice(0, 2);
  const antonym = (word.sentences || []).filter((s) => s.type === "対").slice(0, 2);
  if (related.length) lines.push(`近义/关联：${related.map((s) => s.kanji).join("、")}`);
  if (antonym.length) lines.push(`反义：${antonym.map((s) => s.kanji).join("、")}`);
  lines.push("提示：先回忆读音和意思，再对照例句朗读一遍；把不熟的词加入复习队列，第二天再自测。");
  return lines.join("\n");
}
