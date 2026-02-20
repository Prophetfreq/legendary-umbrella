/**
 * Utility for fetching and parsing web pages.
 */
import * as cheerio from "cheerio";

const DEFAULT_TIMEOUT = 15_000;
const USER_AGENT =
  "WebflowSiteAuditor/1.0 (MCP; +https://github.com/user/webflow-auditor)";

export async function fetchPage(url, timeoutMs = DEFAULT_TIMEOUT) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const start = Date.now();
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": USER_AGENT },
      redirect: "follow",
    });
    const elapsed = Date.now() - start;
    const html = await res.text();

    return {
      url: res.url,
      status: res.status,
      headers: Object.fromEntries(res.headers.entries()),
      html,
      $: cheerio.load(html),
      responseTimeMs: elapsed,
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function checkUrl(url, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      method: "HEAD",
      signal: controller.signal,
      headers: { "User-Agent": USER_AGENT },
      redirect: "follow",
    });
    return { url, status: res.status, ok: res.ok };
  } catch (err) {
    return { url, status: 0, ok: false, error: err.message };
  } finally {
    clearTimeout(timer);
  }
}
