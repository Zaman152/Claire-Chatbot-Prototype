const http = require("http");
const https = require("https");
const fs = require("fs");
const path = require("path");

const root = __dirname;
const port = 4599;
const WEBHOOK_URL = "https://projectre.app.n8n.cloud/webhook/james-bot-chat/chat";

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
};

// Server-side proxy to n8n so the browser avoids CORS.
function proxyToN8n(req, res) {
  let payload = "";
  req.on("data", (chunk) => (payload += chunk));
  req.on("end", () => {
    const upstream = https.request(
      WEBHOOK_URL,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(payload),
        },
      },
      (up) => {
        let body = "";
        up.on("data", (c) => (body += c));
        up.on("end", () => {
          res.writeHead(up.statusCode || 502, {
            "Content-Type": "application/json; charset=utf-8",
          });
          res.end(body);
        });
      }
    );
    upstream.on("error", (e) => {
      res.writeHead(502, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: "proxy_failed", detail: e.message }));
    });
    upstream.write(payload);
    upstream.end();
  });
}

http
  .createServer((req, res) => {
    if (req.method === "POST" && req.url.split("?")[0] === "/api/chat") {
      return proxyToN8n(req, res);
    }
    let urlPath = decodeURIComponent(req.url.split("?")[0]);
    if (urlPath === "/") urlPath = "/index.html";
    const filePath = path.join(root, urlPath);
    if (!filePath.startsWith(root)) {
      res.writeHead(403);
      return res.end("Forbidden");
    }
    fs.readFile(filePath, (err, data) => {
      if (err) {
        res.writeHead(404);
        return res.end("Not found");
      }
      res.writeHead(200, {
        "Content-Type": types[path.extname(filePath)] || "application/octet-stream",
      });
      res.end(data);
    });
  })
  .listen(port, () => console.log("Serving on http://localhost:" + port));
