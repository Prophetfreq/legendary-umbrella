/**
 * SEO audit — meta tags, headings, images, structured data, Open Graph.
 */
export function auditSeo($, url) {
  const issues = [];
  const info = {};

  // Title
  const title = $("title").text().trim();
  info.title = title || "(missing)";
  if (!title) issues.push({ severity: "error", msg: "Missing <title> tag" });
  else if (title.length > 60)
    issues.push({
      severity: "warning",
      msg: `Title is ${title.length} chars (recommended ≤60)`,
    });

  // Meta description
  const desc =
    $('meta[name="description"]').attr("content")?.trim() ?? "";
  info.metaDescription = desc || "(missing)";
  if (!desc)
    issues.push({ severity: "error", msg: "Missing meta description" });
  else if (desc.length > 160)
    issues.push({
      severity: "warning",
      msg: `Meta description is ${desc.length} chars (recommended ≤160)`,
    });

  // Canonical
  const canonical = $('link[rel="canonical"]').attr("href") ?? "";
  info.canonical = canonical || "(missing)";
  if (!canonical)
    issues.push({ severity: "warning", msg: "Missing canonical URL" });

  // Heading hierarchy
  const headings = {};
  for (let i = 1; i <= 6; i++) {
    const tags = $(`h${i}`);
    if (tags.length)
      headings[`h${i}`] = tags
        .map((_, el) => $(el).text().trim().slice(0, 80))
        .get();
  }
  info.headings = headings;

  const h1Count = $("h1").length;
  if (h1Count === 0)
    issues.push({ severity: "error", msg: "Missing H1 heading" });
  else if (h1Count > 1)
    issues.push({
      severity: "warning",
      msg: `Multiple H1 headings found (${h1Count})`,
    });

  // Images without alt
  const images = $("img");
  const missingAlt = [];
  images.each((_, el) => {
    const alt = $(el).attr("alt");
    if (!alt && alt !== "") {
      missingAlt.push($(el).attr("src")?.slice(0, 120) ?? "(unknown src)");
    } else if (alt === "") {
      // decorative image, fine
    }
  });
  info.totalImages = images.length;
  info.imagesMissingAlt = missingAlt.length;
  if (missingAlt.length)
    issues.push({
      severity: "warning",
      msg: `${missingAlt.length} image(s) missing alt attribute`,
      details: missingAlt.slice(0, 5),
    });

  // Open Graph
  const og = {};
  $("meta[property^='og:']").each((_, el) => {
    og[$(el).attr("property")] = $(el).attr("content");
  });
  info.openGraph = Object.keys(og).length ? og : "(none)";
  if (!og["og:title"])
    issues.push({ severity: "warning", msg: "Missing og:title" });
  if (!og["og:image"])
    issues.push({ severity: "warning", msg: "Missing og:image" });

  // Twitter card
  const twitter = {};
  $("meta[name^='twitter:']").each((_, el) => {
    twitter[$(el).attr("name")] = $(el).attr("content");
  });
  info.twitterCard = Object.keys(twitter).length ? twitter : "(none)";

  // Structured data (JSON-LD)
  const jsonLd = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      jsonLd.push(JSON.parse($(el).html()));
    } catch {}
  });
  info.structuredData = jsonLd.length ? jsonLd : "(none)";
  if (!jsonLd.length)
    issues.push({
      severity: "info",
      msg: "No JSON-LD structured data found",
    });

  // Robots meta
  const robots = $('meta[name="robots"]').attr("content") ?? "";
  info.robotsMeta = robots || "(not set)";
  if (robots.includes("noindex"))
    issues.push({
      severity: "warning",
      msg: "Page is set to noindex",
    });

  // Lang attribute
  const lang = $("html").attr("lang") ?? "";
  info.lang = lang || "(missing)";
  if (!lang)
    issues.push({ severity: "warning", msg: "Missing lang attribute on <html>" });

  return { url, info, issues };
}
