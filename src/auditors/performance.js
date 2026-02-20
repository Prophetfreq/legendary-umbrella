/**
 * Performance audit — resource analysis, page weight, and common issues.
 */
export function auditPerformance($, url, headers, responseTimeMs) {
  const issues = [];
  const info = {};

  info.responseTimeMs = responseTimeMs;
  if (responseTimeMs > 3000)
    issues.push({
      severity: "error",
      msg: `Slow server response: ${responseTimeMs}ms (should be <600ms)`,
    });
  else if (responseTimeMs > 1000)
    issues.push({
      severity: "warning",
      msg: `Server response: ${responseTimeMs}ms (ideally <600ms)`,
    });

  // Scripts
  const scripts = $("script");
  const externalScripts = [];
  const inlineScripts = [];
  scripts.each((_, el) => {
    const src = $(el).attr("src");
    if (src) {
      externalScripts.push({
        src: src.slice(0, 120),
        async: $(el).attr("async") !== undefined,
        defer: $(el).attr("defer") !== undefined,
      });
    } else {
      inlineScripts.push($(el).html()?.length ?? 0);
    }
  });
  info.externalScripts = externalScripts.length;
  info.inlineScripts = inlineScripts.length;

  const renderBlocking = externalScripts.filter(
    (s) => !s.async && !s.defer
  );
  if (renderBlocking.length)
    issues.push({
      severity: "warning",
      msg: `${renderBlocking.length} render-blocking script(s) (missing async/defer)`,
      details: renderBlocking.map((s) => s.src),
    });

  // Stylesheets
  const stylesheets = $('link[rel="stylesheet"]');
  info.externalStylesheets = stylesheets.length;
  if (stylesheets.length > 5)
    issues.push({
      severity: "warning",
      msg: `${stylesheets.length} external stylesheets (consider combining)`,
    });

  // Images
  const images = $("img");
  const imageIssues = [];
  let lazyCount = 0;
  let missingSizing = 0;
  images.each((_, el) => {
    const src = $(el).attr("src") ?? "";
    const loading = $(el).attr("loading");
    const width = $(el).attr("width");
    const height = $(el).attr("height");

    if (loading === "lazy") lazyCount++;
    if (!width || !height) missingSizing++;

    // Large unoptimized formats
    if (/\.(bmp|tiff?)$/i.test(src))
      imageIssues.push(`Unoptimized format: ${src.slice(0, 80)}`);
  });
  info.totalImages = images.length;
  info.lazyLoadedImages = lazyCount;
  info.imagesMissingSizing = missingSizing;

  if (missingSizing)
    issues.push({
      severity: "warning",
      msg: `${missingSizing} image(s) missing explicit width/height (causes layout shift)`,
    });
  if (images.length > 3 && lazyCount === 0)
    issues.push({
      severity: "warning",
      msg: "No images use lazy loading — consider loading='lazy' for below-fold images",
    });
  if (imageIssues.length)
    issues.push({
      severity: "warning",
      msg: "Unoptimized image formats detected",
      details: imageIssues,
    });

  // Preconnect / DNS-prefetch
  const preconnects = $('link[rel="preconnect"]').length;
  const dnsPrefetch = $('link[rel="dns-prefetch"]').length;
  info.preconnectHints = preconnects;
  info.dnsPrefetchHints = dnsPrefetch;

  // HTTP headers
  const cacheControl = headers["cache-control"] ?? "";
  info.cacheControl = cacheControl || "(not set)";
  if (!cacheControl)
    issues.push({
      severity: "info",
      msg: "No Cache-Control header set",
    });

  const contentEncoding = headers["content-encoding"] ?? "";
  info.contentEncoding = contentEncoding || "(none)";
  if (!contentEncoding)
    issues.push({
      severity: "warning",
      msg: "Response is not compressed (no gzip/br)",
    });

  // Iframes
  const iframes = $("iframe");
  info.iframes = iframes.length;
  if (iframes.length > 2)
    issues.push({
      severity: "warning",
      msg: `${iframes.length} iframes found — iframes are heavy and slow down page load`,
    });

  // Third-party domains
  const thirdParty = new Set();
  const pageHost = new URL(url).hostname;
  $("[src], [href]").each((_, el) => {
    const val = $(el).attr("src") || $(el).attr("href") || "";
    try {
      const host = new URL(val, url).hostname;
      if (host && host !== pageHost) thirdParty.add(host);
    } catch {}
  });
  info.thirdPartyDomains = [...thirdParty];
  if (thirdParty.size > 10)
    issues.push({
      severity: "warning",
      msg: `${thirdParty.size} third-party domains detected — consider reducing external dependencies`,
    });

  return { url, info, issues };
}
