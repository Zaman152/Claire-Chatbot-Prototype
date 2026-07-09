// Same-origin proxy (see server.js) forwards to the n8n webhook, avoiding browser CORS.
// If you later enable CORS on the n8n webhook, you can point this straight at:
// "https://projectre.app.n8n.cloud/webhook/james-bot-chat/chat"
const WEBHOOK_URL = "/api/chat";

const body = document.getElementById("body");
const form = document.getElementById("composer");
const input = document.getElementById("input");
const sendBtn = document.getElementById("send");

// Stable session id so n8n can keep conversation context.
const sessionId = (() => {
  let id = localStorage.getItem("james-bot-session");
  if (!id) {
    id = "sess-" + Math.random().toString(36).slice(2) + Date.now().toString(36);
    localStorage.setItem("james-bot-session", id);
  }
  return id;
})();

function addMessage(text, who) {
  const el = document.createElement("div");
  el.className = "msg msg--" + who;
  el.textContent = text;
  body.appendChild(el);
  body.scrollTop = body.scrollHeight;
  return el;
}

function showTyping() {
  const el = document.createElement("div");
  el.className = "typing";
  el.innerHTML = "<span></span><span></span><span></span>";
  body.appendChild(el);
  body.scrollTop = body.scrollHeight;
  return el;
}

function showError(text) {
  const el = document.createElement("div");
  el.className = "error";
  el.textContent = text;
  body.appendChild(el);
  body.scrollTop = body.scrollHeight;
}

// Auto-grow textarea
input.addEventListener("input", () => {
  input.style.height = "auto";
  input.style.height = input.scrollHeight + "px";
});

// Enter to send, Shift+Enter for newline
input.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    form.requestSubmit();
  }
});

// Pull a readable reply out of whatever n8n returns.
function extractReply(data) {
  if (data == null) return "";
  if (typeof data === "string") return data;
  if (Array.isArray(data)) {
    return data.map(extractReply).filter(Boolean).join("\n\n");
  }
  const keys = ["output", "text", "message", "reply", "answer", "response", "content", "result"];
  for (const k of keys) {
    if (data[k] != null && data[k] !== "") {
      return typeof data[k] === "string" ? data[k] : extractReply(data[k]);
    }
  }
  return JSON.stringify(data, null, 2);
}

async function sendMessage(text) {
  input.value = "";
  input.style.height = "auto";
  sendBtn.disabled = true;

  const typing = showTyping();

  try {
    const res = await fetch(WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "sendMessage",
        chatInput: text,
        message: text,
        sessionId: sessionId
      })
    });

    const raw = await res.text();
    typing.remove();

    if (!res.ok) {
      showError(`Server responded ${res.status}. Please try again.`);
      return;
    }

    let reply;
    try {
      reply = extractReply(JSON.parse(raw));
    } catch (_) {
      reply = raw; // Non-JSON response — show as-is.
    }

    addMessage(reply && reply.trim() ? reply : "(no response)", "bot");
  } catch (err) {
    typing.remove();
    showError("Couldn't reach the server (possible CORS block). See setup notes.");
  } finally {
    sendBtn.disabled = false;
    input.focus();
  }
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const text = input.value.trim();
  if (!text) return;
  addMessage(text, "user");
  sendMessage(text);
});

input.focus();
