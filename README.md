# Webflow Site Auditor — MCP Server

An MCP (Model Context Protocol) server that lets Claude audit your Webflow site for SEO, accessibility, performance, and broken links.

## Tools

| Tool | Description |
|------|-------------|
| `crawl_page` | Fetch a page and get a structural summary |
| `audit_seo` | SEO audit (title, meta, headings, OG, structured data) |
| `audit_accessibility` | Accessibility/WCAG audit (alt text, labels, landmarks, keyboard) |
| `audit_performance` | Performance audit (response time, blocking resources, compression) |
| `audit_links` | Find broken links and redirects |
| `full_audit` | Run all audits at once |
| `discover_pages` | Crawl the site and list all internal pages |

## Setup

```bash
npm install
```

## Usage with Claude Desktop

Add this to your `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "webflow-auditor": {
      "command": "node",
      "args": ["/FULL/PATH/TO/legendary-umbrella/src/index.js"],
      "env": {
        "WEBFLOW_SITE_URL": "https://ctandle-project.webflow.io"
      }
    }
  }
}
```

**Config file location:**
- macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`
- Windows: `%APPDATA%\Claude\claude_desktop_config.json`

## Usage with Claude Code

Add to your project's `.mcp.json`:

```json
{
  "mcpServers": {
    "webflow-auditor": {
      "command": "node",
      "args": ["src/index.js"],
      "env": {
        "WEBFLOW_SITE_URL": "https://ctandle-project.webflow.io"
      }
    }
  }
}
```

Then restart Claude Code in this directory.

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `WEBFLOW_SITE_URL` | `https://ctandle-project.webflow.io` | Your Webflow site URL |

## Example Prompts

Once connected, you can ask Claude things like:

- "Run a full audit on my homepage"
- "Check the accessibility of /about"
- "Find all broken links on my site"
- "Discover all pages and audit each one for SEO"
- "What's wrong with the performance on /contact"
