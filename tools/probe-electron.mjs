import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const TMP = path.join(ROOT, ".tmp");
const EXE = path.join(ROOT, "release", "win-unpacked", "Kotoba.exe");
const PORT = 9335;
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
    };
  }
  async send(method, params = {}) {
    await this.ready;
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`timeout ${method}`)), 30000);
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

async function main() {
  if (!fs.existsSync(EXE)) throw new Error(`missing ${EXE}`);
  const child = spawn(EXE, [`--remote-debugging-port=${PORT}`], { stdio: "ignore" });
  try {
    let page = null;
    for (let i = 0; i < 100; i += 1) {
      try {
        const targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
        page = targets.find((item) => item.type === "page" && item.url.startsWith("http://127.0.0.1"));
        if (page) break;
      } catch {
        /* wait */
      }
      await sleep(300);
    }
    if (!page) throw new Error("Electron page target not found");
    console.log("target", page.url);
    const cdp = new CDP(page.webSocketDebuggerUrl);
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    const evaluate = async (expression) => {
      const result = await cdp.send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
      return result.result?.value;
    };
    for (let i = 0; i < 80; i += 1) {
      const ready = await evaluate("document.body.innerText.includes('10,654')");
      if (ready) break;
      await sleep(300);
    }
    const summary = await evaluate(
      "JSON.stringify({title: document.title, mode: document.documentElement.dataset.mode, hash: location.hash, words: document.body.innerText.includes('10,654'), body: document.body.innerText.slice(0, 90)})",
    );
    console.log("summary", summary);
    const shot = await cdp.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
    fs.writeFileSync(path.join(TMP, "electron-dashboard.png"), Buffer.from(shot.data, "base64"));
    console.log("console errors:", cdp.errors.length ? cdp.errors : "none");
    cdp.close();
  } finally {
    child.kill();
    await sleep(800);
    try {
      process.kill(child.pid, "SIGKILL");
    } catch {
      /* already gone */
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
