#!/usr/bin/env node

/**
 * Webflow Site Auditor — MCP Server
 *
 * Provides tools for auditing a Webflow site's SEO, accessibility,
 * performance, and link health via the Model Context Protocol.
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

import { fetchPage } from "./fetcher.js";
import { auditSeo } from "./auditors/seo.js";
import { auditAccessibility } from "./auditors/accessibility.js";
import { auditPerformance } from "./auditors/performance.js";
import { auditLinks } from "./auditors/links.js";

const DEFAULT_SITE = process.env.WEBFLOW_SITE_URL || "https://ctandle-project.webflow.io";

function formatReport(title, result) {
  const errorCount = result.issues.filter((i) => i.severity === "error").length;
  const warnCount = result.issues.filter((i) => i.severity === "warning").length;
  const infoCount = result.issues.filter((i) => i.severity === "info").length;

  let out = `# ${title}\n`;
  out += `**URL:** ${result.url}\n`;
  out += `**Issues:** ${errorCount} errors, ${warnCount} warnings, ${infoCount} info\n\n`;

  if (result.issues.length) {
    out += "## Issues\n\n";
    for (const issue of result.issues) {
      const icon =
        issue.severity === "error" ? "[ERROR]" :
        issue.severity === "warning" ? "[WARN]" : "[INFO]";
      const rule = issue.rule ? ` (${issue.rule})` : "";
      out += `- ${icon}${rule} ${issue.msg}\n`;
      if (issue.details) {
        const detail =
          typeof issue.details === "string"
            ? issue.details
            : JSON.stringify(issue.details, null, 2);
        out += `  \`\`\`\n  ${detail}\n  \`\`\`\n`;
      }
    }
    out += "\n";
  }

  out += "## Details\n\n```json\n" + JSON.stringify(result.info, null, 2) + "\n```\n";
  return out;
}

function resolveUrl(pageUrl) {
  if (!pageUrl) return DEFAULT_SITE;
  if (pageUrl.startsWith("http")) return pageUrl;
  // Treat as path relative to the default site
  return new URL(pageUrl, DEFAULT_SITE).href;
}

// ── Server Setup ──

const server = new McpServer({
  name: "webflow-site-auditor",
  version: "1.0.0",
});

// ── Tools ──

server.tool(
  "crawl_page",
  "Fetch a page and return its HTML structure summary (headings, links, images, meta). Useful for understanding what's on a page before running audits.",
  {
    url: z.string().optional().describe("Full URL or path (defaults to site homepage)"),
  },
  async ({ url }) => {
    const targetUrl = resolveUrl(url);
    const page = await fetchPage(targetUrl);
    const $ = page.$;

    const summary = {
      url: page.url,
      status: page.status,
      responseTimeMs: page.responseTimeMs,
      title: $("title").text().trim(),
      metaDescription: $('meta[name="description"]').attr("content") ?? "(none)",
      h1: $("h1").map((_, el) => $(el).text().trim()).get(),
      totalLinks: $("a").length,
      totalImages: $("img").length,
      totalScripts: $("script").length,
      totalStylesheets: $('link[rel="stylesheet"]').length,
    };

    return {
      content: [
        {
          type: "text",
          text: `# Page Summary: ${targetUrl}\n\n\`\`\`json\n${JSON.stringify(summary, null, 2)}\n\`\`\``,
        },
      ],
    };
  }
);

server.tool(
  "audit_seo",
  "Run an SEO audit on a page: checks title, meta description, headings, images, Open Graph, structured data, and more.",
  {
    url: z.string().optional().describe("Full URL or path (defaults to site homepage)"),
  },
  async ({ url }) => {
    const targetUrl = resolveUrl(url);
    const page = await fetchPage(targetUrl);
    const result = auditSeo(page.$, page.url);
    return { content: [{ type: "text", text: formatReport("SEO Audit", result) }] };
  }
);

server.tool(
  "audit_accessibility",
  "Run an accessibility audit on a page: checks WCAG compliance including alt text, labels, heading order, landmarks, keyboard access, and more.",
  {
    url: z.string().optional().describe("Full URL or path (defaults to site homepage)"),
  },
  async ({ url }) => {
    const targetUrl = resolveUrl(url);
    const page = await fetchPage(targetUrl);
    const result = auditAccessibility(page.$, page.url);
    return { content: [{ type: "text", text: formatReport("Accessibility Audit", result) }] };
  }
);

server.tool(
  "audit_performance",
  "Run a performance audit on a page: checks response time, render-blocking resources, image optimization, compression, third-party domains, and more.",
  {
    url: z.string().optional().describe("Full URL or path (defaults to site homepage)"),
  },
  async ({ url }) => {
    const targetUrl = resolveUrl(url);
    const page = await fetchPage(targetUrl);
    const result = auditPerformance(page.$, page.url, page.headers, page.responseTimeMs);
    return { content: [{ type: "text", text: formatReport("Performance Audit", result) }] };
  }
);

server.tool(
  "audit_links",
  "Check all links on a page for broken URLs (4xx/5xx) and redirects.",
  {
    url: z.string().optional().describe("Full URL or path (defaults to site homepage)"),
    max_checks: z.number().optional().default(50).describe("Max links to check (default 50)"),
  },
  async ({ url, max_checks }) => {
    const targetUrl = resolveUrl(url);
    const page = await fetchPage(targetUrl);
    const result = await auditLinks(page.$, page.url, { maxChecks: max_checks });
    return { content: [{ type: "text", text: formatReport("Link Audit", result) }] };
  }
);

server.tool(
  "full_audit",
  "Run a comprehensive audit (SEO + Accessibility + Performance + Links) on a page and return a combined report.",
  {
    url: z.string().optional().describe("Full URL or path (defaults to site homepage)"),
  },
  async ({ url }) => {
    const targetUrl = resolveUrl(url);
    const page = await fetchPage(targetUrl);

    const seo = auditSeo(page.$, page.url);
    const a11y = auditAccessibility(page.$, page.url);
    const perf = auditPerformance(page.$, page.url, page.headers, page.responseTimeMs);
    const links = await auditLinks(page.$, page.url);

    const totalErrors = [seo, a11y, perf, links].reduce(
      (sum, r) => sum + r.issues.filter((i) => i.severity === "error").length, 0
    );
    const totalWarnings = [seo, a11y, perf, links].reduce(
      (sum, r) => sum + r.issues.filter((i) => i.severity === "warning").length, 0
    );

    let report = `# Full Site Audit: ${targetUrl}\n`;
    report += `**Total: ${totalErrors} errors, ${totalWarnings} warnings**\n\n---\n\n`;
    report += formatReport("SEO Audit", seo) + "\n---\n\n";
    report += formatReport("Accessibility Audit", a11y) + "\n---\n\n";
    report += formatReport("Performance Audit", perf) + "\n---\n\n";
    report += formatReport("Link Audit", links);

    return { content: [{ type: "text", text: report }] };
  }
);

server.tool(
  "discover_pages",
  "Crawl the site to discover all internal pages linked from the homepage.",
  {
    url: z.string().optional().describe("Starting URL (defaults to site homepage)"),
    depth: z.number().optional().default(2).describe("How many levels deep to crawl (default 2)"),
  },
  async ({ url, depth }) => {
    const startUrl = resolveUrl(url);
    const origin = new URL(startUrl).origin;
    const visited = new Set();
    const toVisit = [startUrl];
    let currentDepth = 0;

    while (currentDepth < depth && toVisit.length > 0) {
      const batch = [...toVisit];
      toVisit.length = 0;

      const results = await Promise.allSettled(
        batch
          .filter((u) => !visited.has(u))
          .slice(0, 20)
          .map(async (pageUrl) => {
            visited.add(pageUrl);
            const page = await fetchPage(pageUrl);
            const links = [];
            page.$("a[href]").each((_, el) => {
              const href = page.$(el).attr("href");
              if (!href) return;
              try {
                const resolved = new URL(href, pageUrl);
                if (resolved.origin === origin && !visited.has(resolved.href)) {
                  // Strip hash and query for deduplication
                  const clean = resolved.origin + resolved.pathname;
                  links.push(clean);
                }
              } catch {}
            });
            return links;
          })
      );

      for (const r of results) {
        if (r.status === "fulfilled") {
          for (const link of r.value) {
            if (!visited.has(link)) toVisit.push(link);
          }
        }
      }
      currentDepth++;
    }

    const pages = [...visited].sort();
    return {
      content: [
        {
          type: "text",
          text: `# Discovered Pages (${pages.length})\n\n${pages.map((p) => `- ${p}`).join("\n")}`,
        },
      ],
    };
  }
);

// ── Start ──

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});
