# Shopify Hydrogen Skills — Installer

You are an AI agent. Read this file carefully and follow every step in order.
Do **not** skip ahead — wait for the user's response before proceeding.

---

## Quick Install (Recommended)

### Claude Code: Skills and MCP Together

With [Claude Code 2.1.292 or later](https://code.claude.com/docs/en/plugins/install#add-and-install-from-your-shell),
run one command in your terminal:

```bash
claude plugin install weaverse --marketplace Weaverse/shopify-hydrogen-skills
```

This adds the repository-hosted `weaverse` marketplace and installs the
`weaverse` plugin at user scope. All skills stay in their existing `skills/`
folders; the plugin also registers `weaverse` as an HTTP MCP server at
`https://mcp.weaverse.io/mcp`.

On an older Claude Code version that supports plugins, add the marketplace first:

```bash
claude plugin marketplace add Weaverse/shopify-hydrogen-skills
claude plugin install weaverse@weaverse
```

Start a new session, open `/mcp`, and authenticate the Weaverse server. Sign in
with the Shopify store you want to connect and review its requested access.
Uncheck the optional permissions for read-only use. Ask the agent to call
`list_projects`; it should show only that store's projects. Invoke plugin skills
with their namespace, for example `/weaverse:setup-weaverse-project`.

Installing does not approve store access. No Content API key is needed for this
hosted connection. Review or disconnect it in
[Dashboard → Account → Connected AI apps](https://studio.weaverse.io/dashboard/account).

Update with `claude plugin update weaverse@weaverse`; auto-update is off by default
for third-party marketplaces. Enable it in `/plugin` → **Marketplaces** →
**weaverse** → **Enable auto-update** ([guide](https://code.claude.com/docs/en/plugins/install#keep-plugins-updated)).

If you already installed the skills with `npx skills add`, keep that install and
add only the hosted server:

```bash
claude mcp add --transport http weaverse https://mcp.weaverse.io/mcp
```

Then authenticate through `/mcp` as above. This command uses Claude Code's
default local scope (only you, in the current project).

### Skills Only: Codex, Cursor, and Other Agents

```bash
npx skills add Weaverse/shopify-hydrogen-skills
```

Select your agents and installation scope when prompted. Powered by [skills.sh](https://skills.sh).

This installs skills, not store access. In Codex, add the hosted server and sign
in with your Shopify store. No Content API key is needed:

```bash
codex mcp add weaverse --url https://mcp.weaverse.io/mcp
```

Cursor and other MCP clients use the local `npx -y @weaverse/mcp` server with a
Content API key. Create the key in
[Dashboard → Account → API Keys](https://studio.weaverse.io/dashboard/account),
then use the [Cursor or other client configuration](https://docs.weaverse.io/developer-tools/weaverse-mcp#client-configuration).
Keep the key private and out of version control. Revoke it under **API Keys**;
**Connected AI apps** manages hosted sign-in connections, not API keys.

Claude, ChatGPT and Shopify Shell need no key: they sign in to the hosted server.
Follow the [hosted connector steps](https://docs.weaverse.io/developer-tools/weaverse-mcp#hosted-connector-for-claude-and-chatgpt).

If `npx skills add` works, skip to [Step 4](#step-4--confirm-installation) to
confirm the skills.

If you prefer manual per-agent setup or `npx skills` isn't available, continue below.

---

## Step 1 — Choose Installation Scope

Ask the user:

> "Where would you like to install the Shopify Hydrogen skills?
>
> 1. **Global** — available across all your projects
> 2. **Local** — only for the current project"

Store the answer as `SCOPE` (`global` or `local`).

---

## Step 2 — Choose Agent(s)

Ask the user which AI agent(s) they use (they can pick multiple). Every agent
below finds skills by itself in these folders, so no config file has to list them:

| Agent | `local` (from the project's root) | `global` |
|---|---|---|
| Claude Code | `.claude/skills/` | `~/.claude/skills/` |
| Codex, Cursor, GitHub Copilot, OpenCode, OpenClaw, Gemini CLI, Windsurf (now Devin Desktop) | `.agents/skills/` | `~/.agents/skills/` |

For another agent, look up its skills folder in its documentation. If it has
none, copy the skills to `.agents/skills/` and add a line to its instructions
file (often `AGENTS.md`): "Before working on a Shopify Hydrogen or Weaverse task,
read the matching `SKILL.md` in `.agents/skills/`."

---

## Step 3 — Copy the Skills

Set `DEST` to the folder from the table, and repeat the last two lines for a
second folder:

```bash
SRC="$(mktemp -d)"
git clone --depth=1 https://github.com/Weaverse/shopify-hydrogen-skills "$SRC"

DEST=.agents/skills   # or ~/.agents/skills, .claude/skills, ~/.claude/skills
mkdir -p "$DEST" && cp -R "$SRC"/skills/* "$DEST"/
```

The skills have to land flat inside the folder (`$DEST/weaverse-hydrogen/SKILL.md`),
not in a subfolder. Their scripts are copied with them: the shared live-doc
helpers are in `shopify-hydrogen/scripts/`, and `theme-update`,
`weaverse-content-api`, `figma-to-weaverse` and `generating-weaverse-project-json`
carry their own. Copy all skills, because most of them use the helpers in
`shopify-hydrogen`.

An earlier manual install may have left copies in `~/.cursor/skills/`,
`~/.windsurf/skills/`, `~/.opencode/skills/` or the project's `skills/`, and a
"Shopify Hydrogen Skills" block in the agent's instructions file. Show them to
the user and ask before you remove them.

---

## Step 4 — Confirm Installation

Start a new agent session, check that it lists the skills, then report back:

```
✅ Shopify Hydrogen Skills installed!

Method:   npx skills add / manual
Scope:    global / local
Agents:   Claude Code, Cursor, ...

Skills copied to:
  - .claude/skills/          (Claude Code)
  - .agents/skills/          (Cursor, Codex)

  Each destination now contains:
  ├── shopify-hydrogen/
  │   └── scripts/          (search_shopify_docs, search_weaverse_docs, get_weaverse_page)
  ├── weaverse-hydrogen/
  ├── weaverse-integration/
  └── ... (one folder per skill, 14 in total)

You're ready to build Hydrogen storefronts with live doc support.
```
