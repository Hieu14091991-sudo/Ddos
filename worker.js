
const ALLOWED_ORIGIN =
  "https://hieu14091991-sudo.github.io";

const HEADERS = {
  "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Content-Type": "application/json",
  "Cache-Control": "no-store"
};

function reply(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: HEADERS
  });
}

export default {
  async fetch(request) {
    const origin = request.headers.get("Origin");

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: HEADERS
      });
    }

    if (origin !== ALLOWED_ORIGIN) {
      return reply({ error: "Origin not allowed" }, 403);
    }

    if (request.method !== "POST") {
      return reply({ error: "POST required" }, 405);
    }

    try {
      const body = await request.json();
      const url = new URL(body.url);

      if (!["http:", "https:"].includes(url.protocol)) {
        return reply({ error: "Invalid protocol" }, 400);
      }

      if (url.username || url.password) {
        return reply({ error: "Credentials not allowed" }, 400);
      }

      const started = Date.now();
      const controller = new AbortController();
      const timeout = setTimeout(
        () => controller.abort(), 8000
      );

      try {
        const response = await fetch(url.href, {
          method: "HEAD",
          redirect: "manual",
          signal: controller.signal
        });

        return reply({
          ok: response.ok,
          status: response.status,
          latency: Date.now() - started,
          checkedAt: new Date().toISOString()
        });
      } finally {
        clearTimeout(timeout);
      }

    } catch (error) {
      return reply({
        error: error.name === "AbortError"
          ? "Target timeout"
          : "Connection failed"
      }, 502);
    }
  }
};
