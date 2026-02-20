/**
 * Link audit — find broken internal and external links.
 */
import { checkUrl } from "../fetcher.js";

export async function auditLinks($, url, { maxChecks = 50 } = {}) {
  const issues = [];
  const info = {};

  const pageOrigin = new URL(url).origin;
  const internal = new Set();
  const external = new Set();

  $("a[href]").each((_, el) => {
    const href = $(el).attr("href");
    if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:") || href.startsWith("javascript:"))
      return;

    try {
      const resolved = new URL(href, url);
      if (resolved.origin === pageOrigin) {
        internal.add(resolved.href);
      } else {
        external.add(resolved.href);
      }
    } catch {}
  });

  info.internalLinks = internal.size;
  info.externalLinks = external.size;

  // Check links (internal first, then external up to maxChecks)
  const toCheck = [
    ...Array.from(internal).slice(0, maxChecks),
    ...Array.from(external).slice(0, Math.max(0, maxChecks - internal.size)),
  ];

  const results = await Promise.allSettled(
    toCheck.map((link) => checkUrl(link))
  );

  const broken = [];
  const redirects = [];

  results.forEach((r) => {
    if (r.status === "fulfilled") {
      const { url: checkedUrl, status, ok, error } = r.value;
      if (error) {
        broken.push({ url: checkedUrl, reason: error });
      } else if (status >= 400) {
        broken.push({ url: checkedUrl, status });
      } else if (status >= 300 && status < 400) {
        redirects.push({ url: checkedUrl, status });
      }
    }
  });

  info.checkedLinks = toCheck.length;
  info.brokenLinks = broken;
  info.redirects = redirects;

  if (broken.length)
    issues.push({
      severity: "error",
      msg: `${broken.length} broken link(s) found`,
      details: broken.slice(0, 10),
    });
  if (redirects.length)
    issues.push({
      severity: "info",
      msg: `${redirects.length} link(s) redirect`,
      details: redirects.slice(0, 10),
    });

  return { url, info, issues };
}
