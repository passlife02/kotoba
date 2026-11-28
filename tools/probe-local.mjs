import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const TMP = path.join(ROOT, ".tmp");
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PORT = 9334;
const BASE = "http://127.0.0.1:5180/";
const PROFILE = path.join(TMP, "cdp-local");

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
      }, 30000);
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

async function waitEndpoint() {
  for (let i = 0; i < 80; i += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      if (response.ok) return;
    } catch {
      /* not ready */
    }
    await sleep(250);
  }
  throw new Error("Edge DevTools endpoint not ready");
}

async function main() {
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

  try {
    await waitEndpoint();
    const targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
    const page = targets.find((item) => item.type === "page");
    const cdp = new CDP(page.webSocketDebuggerUrl);
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await cdp.send("Log.enable");
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });

    const evaluate = async (expression) => {
      const result = await cdp.send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
      if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
      return result.result?.value;
    };
    const waitFor = async (expression, timeout = 25000) => {
      const started = Date.now();
      while (Date.now() - started < timeout) {
        if (await evaluate(expression)) return true;
        await sleep(300);
      }
      return false;
    };
    const shot = async (name) => {
      const result = await cdp.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
      fs.writeFileSync(path.join(TMP, `local-${name}.png`), Buffer.from(result.data, "base64"));
      console.log("shot", name);
    };
    const clickText = async (text) => {
      const clicked = await evaluate(`(() => {
        const target = ${JSON.stringify(text.replace(/\s+/g, ""))};
        const element = [...document.querySelectorAll("button, a")].find((node) => node.textContent.replace(/\\s+/g, "").includes(target));
        if (!element) return false;
        element.click();
        return true;
      })()`);
      if (!clicked) console.log("click missed", text);
      await sleep(700);
      return clicked;
    };

    await cdp.send("Page.navigate", { url: BASE });
    const loaded = await waitFor("Boolean(document.querySelector('.heatmap-svg'))");
    console.log("app loaded:", loaded);
    const summary = await evaluate(
      "JSON.stringify({title: document.title, mode: document.documentElement.dataset.mode, hash: location.hash, text: document.body.innerText.slice(0, 120)})",
    );
    console.log("summary", summary);
    await shot("dashboard");

    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await evaluate("location.hash = '#/'");
    await sleep(900);
    const mobile = await evaluate("JSON.stringify({innerWidth, scrollWidth: document.documentElement.scrollWidth})");
    console.log("mobile", mobile);
    await shot("mobile");
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });

    await evaluate("location.hash = '#/study'");
    await sleep(800);
    await shot("study-setup");
    await clickText("开始本轮");
    const studyReady = await waitFor("Boolean(document.querySelector('.option'))");
    console.log("study ready:", studyReady);
    await shot("study-question");
    await evaluate("document.querySelector('.option')?.click()");
    await sleep(600);
    await evaluate("document.querySelector('.rating-btn')?.click()");
    await sleep(1200);
    await shot("study-after-grade");

    await evaluate("location.hash = '#/'");
    await sleep(1200);
    const learned = await evaluate(
      "(() => { const card = [...document.querySelectorAll('.stat-card')].find((node) => node.textContent.includes('已学词汇')); return card?.querySelector('.stat-value')?.innerText; })()",
    );
    console.log("learned after one card:", learned);

    await cdp.send("Page.reload", { ignoreCache: false });
    await waitFor("Boolean(document.querySelector('.heatmap-svg'))");
    const learnedReload = await evaluate(
      "(() => { const card = [...document.querySelectorAll('.stat-card')].find((node) => node.textContent.includes('已学词汇')); return card?.querySelector('.stat-value')?.innerText; })()",
    );
    console.log("learned after reload:", learnedReload);

    await evaluate("location.hash = '#/quiz'");
    await sleep(900);
    await clickText("开始小测");
    const quizReady = await waitFor("Boolean(document.querySelector('.option'))");
    console.log("quiz ready:", quizReady);
    await evaluate("document.querySelector('.option')?.click()");
    await sleep(800);
    await shot("quiz-feedback");

    const sw = await evaluate("navigator.serviceWorker.getRegistrations().then((items) => items.length)");
    console.log("service workers:", sw);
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
