# MCP decisions

**No new server, login or external connection was activated.** Keep local commands as the default. Existing global settings remain untouched. Only consider a pilot with explicit owner approval and a measured retrieval gap. Review the server, package version, exposed tools and account scope again before enabling it. Tool lists, descriptions, retrieved records and screenshots all consume context. The assessments below are qualitative.

| Candidate | Purpose and overhead | Authentication, exposure and cost | Recommendation |
| --- | --- | --- | --- |
| [OpenAI developer docs](https://developers.openai.com/learn/docs-mcp) | Small documentation search and fetch surface. Long pages can still consume substantial context. | Public documentation endpoint without an API key. Queries leave the machine. No model entitlement included. Use generic questions only. | First optional pilot if official documentation lookup recurs. Ordinary official web pages already work. |
| [Firebase](https://firebase.google.com/docs/ai-assistance/mcp-server) | Broad discovery can include project creation, deployment, Auth and data actions. One local resource reader is sufficient for a documentation experiment. | Can inherit CLI login or Application Default Credentials. Even local tools can send telemetry and fetch remote resources. CLI software is free. Project quotas and billing still apply. | Prefer checked-in rules, emulator fixtures and public docs. Never enable default tool discovery on a production identity. |
| [GitHub](https://github.com/github/github-mcp-server) | Remote issue and pull request context. Broad toolsets and diffs can be expensive. | OAuth or a scoped credential and applicable organization approval. Read access can expose private repositories and issue bodies. Server source is open. Hosted availability, rate limits and entitlement depend on the account and client. | Local Git solves workspace questions. Only consider read-only issues on an approved repository. No write access. |
| [Microsoft Playwright](https://github.com/microsoft/playwright-mcp) | Interactive browser inspection. DOM snapshots and repeated navigation have high potential overhead. | Local open-source tooling, no provider subscription needed for a local browser. Pages can make network calls. Cookies, DOM and screenshots may expose data. | Existing Playwright harnesses already exercise desktop, mobile, print and downloads. Prefer those. |
| Next.js | Version-matched framework documentation is installed at node_modules/next/dist/docs. | Local reads need no account, paid service or transmission. | No framework server justified. |

## Optional commands after approval only

These examples register servers and may change user-wide configuration. Use a separate, owner-approved test profile. Inspect `codex mcp add --help` and [Codex MCP configuration](https://developers.openai.com/codex/mcp/). For Claude review [MCP scopes](https://code.claude.com/docs/en/mcp). Choose one client and one candidate. No command below was used to register a server.

~~~powershell
codex mcp add openaiDeveloperDocs --url https://developers.openai.com/mcp
# Alternative for Claude Code in local project scope
claude mcp add --transport http --scope local openaiDeveloperDocs https://developers.openai.com/mcp
~~~

For a constrained Codex pilot, prefer a reviewed config entry initially disabled instead of the registration command.

~~~toml
[mcp_servers.openaiDeveloperDocs]
url = "https://developers.openai.com/mcp"
enabled = false
enabled_tools = ["search_openai_docs", "fetch_openai_doc"]
~~~

Firebase CLI 15.39.0 is already installed in the checkout. Its local bin/mcp.js supports an explicit tool list and its core reader is firebase_read_resources. Feature filtering alone can retain privileged core tools. Use a clean OS profile without ADC, CLI login or live project files. Review discovery and refuse any additional tools. The following PowerShell example resolves the existing package before registering it. Never pass a production project directory.

~~~powershell
$firebaseCli = (Resolve-Path node_modules/firebase-tools/lib/bin/firebase.js).Path
codex mcp add firebaseResources -- node $firebaseCli mcp --tools firebase_read_resources
~~~

For GitHub, use [read-only mode and a restricted toolset](https://github.com/github/github-mcp-server/blob/main/docs/server-configuration.md) in an approved profile with access limited to the intended repository. This example uses the official remote endpoint. Review OAuth scopes before any separate login. Decline if the client cannot limit access sufficiently.

~~~toml
[mcp_servers.githubIssues]
url = "https://api.githubcopilot.com/mcp/"
enabled = false
http_headers = { "X-MCP-Readonly" = "true", "X-MCP-Toolsets" = "issues" }
enabled_tools = ["issue_read"]
~~~

After separate account approval and enabling the reviewed entry, the Codex authentication command is `codex mcp login githubIssues` if OAuth is supported. No tokens in the repository.

For Playwright resolve and approve a specific release before registration. Use a temporary browser profile, loopback-only synthetic server and independent network isolation. An origin allowlist alone cannot constrain redirects.

~~~powershell
$version = npm.cmd view @playwright/mcp version
# Stop here for package version and provenance approval
codex mcp add localPlaywright -- npx -y "@playwright/mcp@$version" --isolated --headless --allowed-origins http://127.0.0.1:3001
~~~

Inspect configured names locally with `codex mcp list` without posting the output. Review tool visibility before sending a query. Never send repository source, credentials, private prompts, personal records or real browser sessions. Remove only newly approved pilot entries using `codex mcp remove NAME` or remove just their configuration stanza. Revoke any separately granted account access. Keep a pilot only if the same lookup improves measurably without broadening risk.
