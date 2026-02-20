/**
 * Accessibility audit — WCAG-aligned checks on the HTML.
 */
export function auditAccessibility($, url) {
  const issues = [];
  const info = {};

  // Lang attribute
  const lang = $("html").attr("lang");
  if (!lang)
    issues.push({
      severity: "error",
      rule: "WCAG 3.1.1",
      msg: "Missing lang attribute on <html>",
    });

  // Images
  const images = $("img");
  let missingAlt = 0;
  images.each((_, el) => {
    const alt = $(el).attr("alt");
    if (alt === undefined) {
      missingAlt++;
    }
  });
  info.totalImages = images.length;
  info.imagesMissingAlt = missingAlt;
  if (missingAlt)
    issues.push({
      severity: "error",
      rule: "WCAG 1.1.1",
      msg: `${missingAlt} image(s) missing alt attribute`,
    });

  // Form labels
  const inputs = $("input, select, textarea").not('[type="hidden"]');
  let unlabeled = 0;
  inputs.each((_, el) => {
    const id = $(el).attr("id");
    const ariaLabel = $(el).attr("aria-label");
    const ariaLabelledby = $(el).attr("aria-labelledby");
    const hasLabel = id && $(`label[for="${id}"]`).length > 0;
    const wrappedInLabel = $(el).closest("label").length > 0;
    if (!hasLabel && !wrappedInLabel && !ariaLabel && !ariaLabelledby) {
      unlabeled++;
    }
  });
  info.totalFormControls = inputs.length;
  info.unlabeledControls = unlabeled;
  if (unlabeled)
    issues.push({
      severity: "error",
      rule: "WCAG 1.3.1",
      msg: `${unlabeled} form control(s) without associated label`,
    });

  // Links
  const links = $("a");
  let emptyLinks = 0;
  let genericLinks = 0;
  const genericTexts = new Set([
    "click here",
    "here",
    "read more",
    "learn more",
    "more",
    "link",
  ]);
  links.each((_, el) => {
    const text = $(el).text().trim();
    const ariaLabel = $(el).attr("aria-label");
    const img = $(el).find("img[alt]");
    if (!text && !ariaLabel && !img.length) {
      emptyLinks++;
    } else if (genericTexts.has(text.toLowerCase()) && !ariaLabel) {
      genericLinks++;
    }
  });
  info.totalLinks = links.length;
  info.emptyLinks = emptyLinks;
  info.genericLinkText = genericLinks;
  if (emptyLinks)
    issues.push({
      severity: "error",
      rule: "WCAG 2.4.4",
      msg: `${emptyLinks} link(s) with no accessible text`,
    });
  if (genericLinks)
    issues.push({
      severity: "warning",
      rule: "WCAG 2.4.4",
      msg: `${genericLinks} link(s) with generic text ("click here", "read more", etc.)`,
    });

  // Heading order
  const headingLevels = [];
  $("h1, h2, h3, h4, h5, h6").each((_, el) => {
    headingLevels.push(parseInt(el.tagName[1], 10));
  });
  let skippedLevels = false;
  for (let i = 1; i < headingLevels.length; i++) {
    if (headingLevels[i] > headingLevels[i - 1] + 1) {
      skippedLevels = true;
      break;
    }
  }
  if (skippedLevels)
    issues.push({
      severity: "warning",
      rule: "WCAG 1.3.1",
      msg: "Heading levels are skipped (e.g., h2 → h4)",
      details: headingLevels,
    });

  // ARIA roles on landmark elements
  const landmarks = $("nav, main, header, footer, aside");
  info.landmarkElements = landmarks.length;
  if (!$("main").length)
    issues.push({
      severity: "warning",
      rule: "WCAG 1.3.1",
      msg: "No <main> landmark element found",
    });

  // Skip navigation link
  const firstLink = $("a").first();
  const hasSkipLink =
    firstLink.attr("href")?.startsWith("#") &&
    /skip/i.test(firstLink.text());
  info.hasSkipLink = hasSkipLink;
  if (!hasSkipLink)
    issues.push({
      severity: "info",
      rule: "WCAG 2.4.1",
      msg: 'No "skip to content" link found',
    });

  // Viewport meta
  const viewport = $('meta[name="viewport"]').attr("content") ?? "";
  if (viewport.includes("user-scalable=no") || viewport.includes("maximum-scale=1"))
    issues.push({
      severity: "error",
      rule: "WCAG 1.4.4",
      msg: "Viewport meta disables user zoom",
    });

  // Tab index > 0
  let badTabIndex = 0;
  $("[tabindex]").each((_, el) => {
    const val = parseInt($(el).attr("tabindex"), 10);
    if (val > 0) badTabIndex++;
  });
  if (badTabIndex)
    issues.push({
      severity: "warning",
      rule: "WCAG 2.4.3",
      msg: `${badTabIndex} element(s) with tabindex > 0 (disrupts natural tab order)`,
    });

  // Inline event handlers (onclick etc. without keyboard equivalent)
  let inlineHandlers = 0;
  $("[onclick], [onmouseover]").each((_, el) => {
    const tag = el.tagName.toLowerCase();
    if (tag !== "a" && tag !== "button") inlineHandlers++;
  });
  if (inlineHandlers)
    issues.push({
      severity: "warning",
      rule: "WCAG 2.1.1",
      msg: `${inlineHandlers} non-interactive element(s) with inline mouse handlers (may not be keyboard accessible)`,
    });

  return { url, info, issues };
}
