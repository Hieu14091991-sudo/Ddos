
const $ = id => document.getElementById(id);

const urlInput = $("targetUrl");
const startBtn = $("startBtn");
const stopBtn = $("stopBtn");
const terminal = $("terminal");

let running = false;
let timer = null;
let uptimeTimer = null;
let startedAt = 0;
let checks = 0;
let busy = false;

const INTERVAL = 15000;
const TIMEOUT = 8000;

function log(message, type = "info") {
  const line = document.createElement("p");
  line.className = "log-" + type;

  const time = new Date().toLocaleTimeString();
  line.textContent = `[${time}] ${message}`;

  terminal.appendChild(line);
  terminal.scrollTop = terminal.scrollHeight;

  while (terminal.children.length > 80) {
    terminal.removeChild(terminal.firstChild);
  }
}

function setStatus(active) {
  $("statusDot").classList.toggle("active", active);
  $("systemStatus").textContent = active ? "ACTIVE" : "STANDBY";

  $("engineState").textContent =
    active ? "● ON" : "● OFF";

  $("engineState").className =
    active ? "on" : "off";

  startBtn.disabled = active;
  stopBtn.disabled = !active;
  urlInput.disabled = active;
}

function getTarget() {
  const raw = urlInput.value.trim();

  if (!raw) {
    throw new Error("Please enter a website URL.");
  }

  const url = new URL(raw);

  if (!["http:", "https:"].includes(url.protocol)) {
    throw new Error("Only HTTP and HTTPS URLs are supported.");
  }

  if (url.username || url.password) {
    throw new Error("URLs containing credentials are not supported.");
  }

  return url.href;
}

function updateUptime() {
  if (!running) return;

  const seconds = Math.floor(
    (Date.now() - startedAt) / 1000
  );

  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);

  $("uptime").textContent =
    hours > 0 ? `${hours}h ${minutes % 60}m` :
    minutes > 0 ? `${minutes}m ${seconds % 60}s` :
    `${seconds}s`;
}

async function checkWebsite(target) {
  if (!running || busy) return;

  busy = true;
  checks++;

  $("checkCount").textContent = checks;
  $("httpStatus").textContent = "...";
  $("httpLabel").textContent = "CHECKING";

  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(), TIMEOUT
  );

  const start = performance.now();

  try {
    const response = await fetch(target, {
      method: "HEAD",
      mode: "cors",
      cache: "no-store",
      signal: controller.signal
    });

    const elapsed = Math.round(
      performance.now() - start
    );

    $("httpStatus").textContent = response.status;
    $("responseTime").textContent = elapsed;
    $("httpLabel").textContent =
      response.ok ? "ONLINE" : "HTTP ERROR";

    log(
      `HTTP ${response.status} | ${elapsed} ms`,
      response.ok ? "success" : "error"
    );

  } catch (error) {
    $("httpStatus").textContent = "---";
    $("responseTime").textContent = "---";
    $("httpLabel").textContent =
      error.name === "AbortError" ? "TIMEOUT" : "BLOCKED";

    log(
      error.name === "AbortError"
        ? "Request timed out."
        : "Request failed or browser CORS policy blocked access.",
      "error"
    );

  } finally {
    clearTimeout(timeout);
    busy = false;
  }
}

function scheduleNext(target) {
  if (!running) return;

  timer = setTimeout(async () => {
    await checkWebsite(target);
    scheduleNext(target);
  }, INTERVAL);
}

function stopMonitor() {
  running = false;

  clearTimeout(timer);
  clearInterval(uptimeTimer);

  setStatus(false);
  log("Monitoring stopped.", "info");
}

startBtn.addEventListener("click", async () => {
  if (running) return;

  let target;

  try {
    target = getTarget();
  } catch (error) {
    log(error.message, "error");
    return;
  }

  running = true;
  checks = 0;
  startedAt = Date.now();

  $("checkCount").textContent = "0";
  $("httpStatus").textContent = "---";
  $("responseTime").textContent = "---";
  $("uptime").textContent = "0s";

  setStatus(true);

  log(`Target: ${target}`);
  log("Monitoring started. Interval: 15 seconds.");

  uptimeTimer = setInterval(updateUptime, 1000);

  await checkWebsite(target);
  scheduleNext(target);
});

stopBtn.addEventListener("click", stopMonitor);

$("clearBtn").addEventListener("click", () => {
  terminal.innerHTML = "";
  log("Terminal cleared.");
});

window.addEventListener("pagehide", () => {
  running = false;
  clearTimeout(timer);
  clearInterval(uptimeTimer);
});
