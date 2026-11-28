import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const TMP = path.join(ROOT, ".tmp");
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PORT = 9333;
const BASE = "http://127.0.0.1:5178";
const PROFILE = path.join(TMP, "cdp-profile");

fs.mkdirSync(TMP, { recursive: true });
fs.rmSync(PROFILE, { recursive: true, force: true });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class CDP {
  constructor(url) {
    this.ws = new WebSocket(url);
    this.id = 0;
    this.pending = new Map();
    this.errors = [];
    this.ready = new Promise((resolve) => {
      this.ws.onopen = resolve;
    });
    this.ws.onmessage = (event) => {
      const message = JSON.parse(event.data);
      if (message.id && this.pending.has(message.id)) {
        const { resolve, reject } = this.pending.get(message.id);
        this.pending.delete(message.id);
        if (message.error) reject(new Error(message.error.message));
        else resolve(message.result);
        return;
      }
      if (message.method === "Runtime.exceptionThrown") {
        this.errors.push(message.params.exceptionDetails?.exception?.description || "exception");
      }
      if (message.method === "Log.entryAdded" && message.params.entry.level === "error") {
        this.errors.push(message.params.entry.text);
      }
    };
  }
  async send(method, params = {}) {
    await this.ready;
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`timeout: ${method}`));
      }, 20000);
      this.pending.set(id, {
        resolve: (value) => {
          clearTimeout(timer);
          resolve(value);
        },
        reject: (error) => {
          clearTimeout(timer);
          reject(error);
        },
      });
    });
  }
  close() {
    this.ws.close();
  }
}

async function waitForEndpoint() {
  for (let i = 0; i < 80; i += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      if (response.ok) return await response.json();
    } catch {
      /* not ready */
    }
    await sleep(250);
  }
  throw new Error("Edge DevTools endpoint not ready");
}

async function main() {
  // Kill only headless instances from earlier runs.
  const edge = spawn(
    EDGE,
    [
      "--headless=new",
      "--no-sandbox",
      "--disable-gpu",
      "--hide-scrollbars",
      "--no-first-run",
      "--no-default-browser-check",
      `--remote-debugging-port=${PORT}`,
      `--user-data-dir=${PROFILE}`,
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  edge.on("exit", (code) => console.log("edge exit", code));

  try {
    await waitForEndpoint();
    const target = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
    const page = target.find((item) => item.type === "page");
    const cdp = new CDP(page.webSocketDebuggerUrl);
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await cdp.send("Log.enable");

    const evaluate = async (expression) => {
      const result = await cdp.send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
      if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
      return result.result?.value;
    };
    const waitReady = async () => {
      for (let i = 0; i < 60; i += 1) {
        const state = await evaluate("document.readyState");
        if (state === "complete") break;
        await sleep(200);
      }
      await sleep(900);
    };
    const goto = async (route) => {
      await cdp.send("Page.navigate", { url: `${BASE}${route}` });
      await waitReady();
    };
    const shot = async (name) => {
      const result = await cdp.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
      fs.writeFileSync(path.join(TMP, `probe-${name}.png`), Buffer.from(result.data, "base64"));
      console.log("shot", name);
    };
    const clickText = async (text) => {
      const clicked = await evaluate(`(() => {
        const el = [...document.querySelectorAll('button, a')].find((node) => node.textContent.replace(/\\s+/g, '').includes(${JSON.stringify(text.replace(/\s+/g, ""))}));
        if (!el) return false;
        el.click();
        return true;
      })()`);
      if (!clicked) console.log("click missed:", text);
      await sleep(700);
      return clicked;
    };

    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 390,
      height: 844,
      deviceScaleFactor: 2,
      mobile: true,
    });
    await goto("/");
    const metrics = await evaluate(
      "JSON.stringify({innerWidth, innerHeight, docScroll: document.documentElement.scrollWidth, bodyScroll: document.body.scrollWidth})",
    );
    console.log("mobile metrics", metrics);
    await shot("mobile-home");

    await cdp.send("Emulation.clearDeviceMetricsOverride");
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });

    await goto("/vocabulary");
    await evaluate("document.querySelector('.word-row')?.click()");
    await sleep(900);
    await shot("word-sheet");
    await evaluate("document.querySelector('.sheet-head .icon-btn')?.click()");

    await goto("/");
    await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", modifiers: 2, key: "k", code: "KeyK", windowsVirtualKeyCode: 75 });
    await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", modifiers: 2, key: "k", code: "KeyK", windowsVirtualKeyCode: 75 });
    await sleep(400);
    await cdp.send("Input.insertText", { text: "高校" });
    await sleep(900);
    await shot("search-palette");
    await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
    await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
    await sleep(300);

    await goto("/study");
    await clickText("开始本轮");
    await sleep(900);
    await shot("study-question");
    await evaluate("document.querySelector('.option')?.click()");
    await sleep(500);
    await shot("study-reveal");

    await goto("/quiz");
    await clickText("开始小测");
    await sleep(1400);
    await shot("quiz-question");
    await evaluate("document.querySelector('.option')?.click()");
    await sleep(600);
    await shot("quiz-feedback");

    await goto("/review");
    const hasCard = await evaluate("Boolean(document.querySelector('.flip'))");
    console.log("review has card:", hasCard);
    if (hasCard) {
      await evaluate("document.querySelector('.flip')?.click()");
      await sleep(900);
      await shot("review-back");
    } else {
      await shot("review-empty");
    }

    await goto("/");
    await evaluate("document.querySelectorAll('.topbar-right .icon-btn')[0]?.click()");
    await sleep(500);
    await shot("dark-home");
    const theme = await evaluate("document.documentElement.dataset.theme");
    console.log("theme", theme);

    console.log("console errors:", cdp.errors.length ? cdp.errors.slice(0, 10) : "none");
    cdp.close();
  } finally {
    edge.kill();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
