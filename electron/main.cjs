const { app, BrowserWindow, Menu, shell } = require("electron");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

let mainWindow = null;
let staticServer = null;

function startStaticServer(root) {
  return new Promise((resolve, reject) => {
    staticServer = http.createServer((request, response) => {
      try {
        const url = new URL(request.url, "http://127.0.0.1");
        let pathname = decodeURIComponent(url.pathname);
        if (pathname === "/") pathname = "/index.html";

        const distRoot = path.join(root, "dist");
        const dataRoot = path.join(root, "data");
        const candidate = pathname.startsWith("/data/")
          ? path.join(root, pathname)
          : path.join(distRoot, pathname);

        if (!candidate.startsWith(distRoot) && !candidate.startsWith(dataRoot)) {
          response.writeHead(403);
          response.end("forbidden");
          return;
        }

        let filePath = candidate;
        if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
          if (pathname.startsWith("/assets/") || pathname.startsWith("/data/")) {
            response.writeHead(404);
            response.end("not found");
            return;
          }
          filePath = path.join(distRoot, "index.html");
        }

        const ext = path.extname(filePath).toLowerCase();
        response.writeHead(200, {
          "Content-Type": MIME[ext] || "application/octet-stream",
          "Cache-Control": ext === ".html" ? "no-cache" : "public, max-age=3600",
        });
        fs.createReadStream(filePath).pipe(response);
      } catch (error) {
        response.writeHead(500);
        response.end(String(error && error.message));
      }
    });
    staticServer.listen(0, "127.0.0.1", () => resolve(staticServer.address().port));
    staticServer.on("error", reject);
  });
}

async function createWindow() {
  const root = app.getAppPath();
  const port = await startStaticServer(root);

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 960,
    minHeight: 640,
    title: "Kotoba 言葉",
    backgroundColor: "#f8f2f0",
    icon: path.join(root, "build", "icon.png"),
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  Menu.setApplicationMenu(null);
  await mainWindow.loadURL(`http://127.0.0.1:${port}/`);

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith(`http://127.0.0.1:${port}/`)) {
      event.preventDefault();
      if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    }
  });
  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

const lock = app.requestSingleInstanceLock();
if (!lock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
  app.whenReady().then(createWindow).catch((error) => {
    console.error(error);
    app.quit();
  });
}

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("before-quit", () => {
  if (staticServer) staticServer.close();
});
