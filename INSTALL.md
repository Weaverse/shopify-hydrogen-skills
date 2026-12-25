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
> 1. **Global** — available across all your projects (installed into each agent's global skills directory)
> 2. **Local** — only for the current project (installed into the project's `skills/` directory)"

Store the answer as `SCOPE` (`global` or `local`).

---

## Step 2 — Choose Agent(s)

Ask the user which AI agent(s) they want to install the skills for (they can pick multiple):

> "Which agent(s) do you use? (you can select more than one)
>
> 1. Claude Code
> 2. Cursor
> 3. GitHub Copilot
> 4. Windsurf
> 5. OpenCode
> 6. OpenClaw
> 7. Gemini CLI
> 8. Other (I'll describe it)"

Store the selections as `AGENTS`.

If the user selects **Other**, ask them to describe their agent's config file location and format, then adapt Step 3 accordingly.

---

## Step 3 — Install for Each Selected Agent

For each agent in `AGENTS`, follow the relevant section below.

The **skills source** is: `https://github.com/Weaverse/shopify-hydrogen-skills`

Clone it temporarily, then copy every folder under `skills/` into the destination.
Each skill folder is self-contained: the shared live-doc helpers ship inside
`shopify-hydrogen/scripts/`, and `theme-update`, `weaverse-content-api` and
`generating-weaverse-project-json` carry their own `scripts/`.

These should land flat inside the destination — **not** wrapped in a subfolder.

### General Install Command

```bash
git clone https://github.com/Weaverse/shopify-hydrogen-skills /tmp/h-skills --depth=1
```

Then copy based on scope (see each agent below for specific paths).

> **Note:** Skill-owned scripts (for example `skills/theme-update/scripts/check_pilot_updates.mjs`) are copied along with their skill automatically.

---

### Claude Code

**Skills destination:**
| Scope    | Path                        |
| -------- | --------------------------- |
| `global` | `~/.claude/skills/`         |
| `local`  | `./skills/`                 |

**Copy the skills:**
```bash
# Global
cp -r /tmp/h-skills/skills/* ~/.claude/skills/

# Local
cp -r /tmp/h-skills/skills/* ./skills/
```

**Config file to update:**
| Scope    | File                  |
| -------- | --------------------- |
| `global` | `~/.claude/CLAUDE.md` |
| `local`  | `./CLAUDE.md`         |

**Append** this block (create the file if it doesn't exist):

```markdown
## Shopify Hydrogen Skills

Before working on any Shopify Hydrogen or Weaverse-related task, read:

- {SKILLS_DESTINATION}/shopify-hydrogen/SKILL.md
- {SKILLS_DESTINATION}/hydrogen-cookbooks/SKILL.md
- {SKILLS_DESTINATION}/hydrogen-upgrades/SKILL.md
- {SKILLS_DESTINATION}/weaverse-hydrogen/SKILL.md
- {SKILLS_DESTINATION}/weaverse-nextjs/SKILL.md
- {SKILLS_DESTINATION}/theme-update/SKILL.md
- {SKILLS_DESTINATION}/weaverse-integration/SKILL.md
- {SKILLS_DESTINATION}/cloning-websites-to-weaverse/SKILL.md
- {SKILLS_DESTINATION}/figma-to-weaverse/SKILL.md
- {SKILLS_DESTINATION}/generating-weaverse-project-json/SKILL.md
- {SKILLS_DESTINATION}/weaverse-content-api/SKILL.md
- {SKILLS_DESTINATION}/hydrogen-markets-localization/SKILL.md

For live docs, use the helper scripts shipped inside the `shopify-hydrogen` skill:
- `node {SKILLS_DESTINATION}/shopify-hydrogen/scripts/search_shopify_docs.mjs "<query>"`
- `node {SKILLS_DESTINATION}/shopify-hydrogen/scripts/search_weaverse_docs.mjs "<query>"`
- `node {SKILLS_DESTINATION}/shopify-hydrogen/scripts/get_weaverse_page.mjs "<page-path>"`
```

Replace `{SKILLS_DESTINATION}` with the actual destination path from the table above.

---

### Cursor

**Skills destination:**
| Scope    | Path                        |
| -------- | --------------------------- |
| `global` | `~/.cursor/skills/`         |
| `local`  | `./skills/`                 |

**Copy the skills** (same pattern as Claude Code, adjust destination path).

**Config file to update:**
| Scope    | File                                          |
| -------- | --------------------------------------------- |
| `global` | `~/.cursor/rules/shopify-hydrogen.mdc`        |
| `local`  | `./.cursor/rules/shopify-hydrogen.mdc`        |

Create the file with this content:

```markdown
---
description: Shopify Hydrogen and Weaverse skills
alwaysApply: true
---

Before working on any Shopify Hydrogen or Weaverse-related task, read:

- {SKILLS_DESTINATION}/shopify-hydrogen/SKILL.md
- {SKILLS_DESTINATION}/hydrogen-cookbooks/SKILL.md
- {SKILLS_DESTINATION}/hydrogen-upgrades/SKILL.md
- {SKILLS_DESTINATION}/weaverse-hydrogen/SKILL.md
- {SKILLS_DESTINATION}/weaverse-nextjs/SKILL.md
- {SKILLS_DESTINATION}/theme-update/SKILL.md
- {SKILLS_DESTINATION}/weaverse-integration/SKILL.md
- {SKILLS_DESTINATION}/cloning-websites-to-weaverse/SKILL.md
- {SKILLS_DESTINATION}/figma-to-weaverse/SKILL.md
- {SKILLS_DESTINATION}/generating-weaverse-project-json/SKILL.md
- {SKILLS_DESTINATION}/weaverse-content-api/SKILL.md
- {SKILLS_DESTINATION}/hydrogen-markets-localization/SKILL.md

For live docs, use the helper scripts shipped inside the `shopify-hydrogen` skill:
- `node {SKILLS_DESTINATION}/shopify-hydrogen/scripts/search_shopify_docs.mjs "<query>"`
- `node {SKILLS_DESTINATION}/shopify-hydrogen/scripts/search_weaverse_docs.mjs "<query>"`
- `node {SKILLS_DESTINATION}/shopify-hydrogen/scripts/get_weaverse_page.mjs "<page-path>"`
```

Replace `{SKILLS_DESTINATION}` with the actual destination path.

---

### GitHub Copilot

GitHub Copilot instructions are project-scoped only. If the user selected `global`, inform them that Copilot doesn't support global instructions and proceed with a local install.

**Skills destination:** `./skills/`

**Copy the skills** (local variant from Claude Code section above).

**Config file to update:** `./.github/copilot-instructions.md`

Create `.github/` if it doesn't exist, then **append**:

```markdown
## Shopify Hydrogen Skills

Before working on any Shopify Hydrogen or Weaverse-related task, refer to:

- ./skills/shopify-hydrogen/SKILL.md
- ./skills/hydrogen-cookbooks/SKILL.md
- ./skills/hydrogen-upgrades/SKILL.md
- ./skills/weaverse-hydrogen/SKILL.md
- ./skills/weaverse-nextjs/SKILL.md
- ./skills/theme-update/SKILL.md
- ./skills/weaverse-integration/SKILL.md
- ./skills/cloning-websites-to-weaverse/SKILL.md
- ./skills/generating-weaverse-project-json/SKILL.md
- ./skills/hydrogen-markets-localization/SKILL.md

For live docs, use the helper scripts shipped inside the `shopify-hydrogen` skill:
- `node ./skills/shopify-hydrogen/scripts/search_shopify_docs.mjs "<query>"`
- `node ./skills/shopify-hydrogen/scripts/search_weaverse_docs.mjs "<query>"`
- `node ./skills/shopify-hydrogen/scripts/get_weaverse_page.mjs "<page-path>"`
```

---

### Windsurf

**Skills destination:**
| Scope    | Path                        |
| -------- | --------------------------- |
| `global` | `~/.windsurf/skills/`       |
| `local`  | `./skills/`                 |

**Copy the skills** (same pattern as Claude Code, adjust destination).

**Config file to update:**
| Scope    | File                                     |
| -------- | ---------------------------------------- |
| `global` | `~/.windsurf/rules/shopify-hydrogen.md`  |
| `local`  | `./.windsurfrules`                       |

**Append** this block (create the file if it doesn't exist):

```markdown
## Shopify Hydrogen Skills

Before working on any Shopify Hydrogen or Weaverse-related task, read:

- {SKILLS_DESTINATION}/shopify-hydrogen/SKILL.md
- {SKILLS_DESTINATION}/hydrogen-cookbooks/SKILL.md
- {SKILLS_DESTINATION}/hydrogen-upgrades/SKILL.md
- {SKILLS_DESTINATION}/weaverse-hydrogen/SKILL.md
- {SKILLS_DESTINATION}/weaverse-nextjs/SKILL.md
- {SKILLS_DESTINATION}/theme-update/SKILL.md
- {SKILLS_DESTINATION}/weaverse-integration/SKILL.md
- {SKILLS_DESTINATION}/cloning-websites-to-weaverse/SKILL.md
- {SKILLS_DESTINATION}/figma-to-weaverse/SKILL.md
- {SKILLS_DESTINATION}/generating-weaverse-project-json/SKILL.md
- {SKILLS_DESTINATION}/weaverse-content-api/SKILL.md
- {SKILLS_DESTINATION}/hydrogen-markets-localization/SKILL.md

For live docs, use the helper scripts shipped inside the `shopify-hydrogen` skill:
- `node {SKILLS_DESTINATION}/shopify-hydrogen/scripts/search_shopify_docs.mjs "<query>"`
- `node {SKILLS_DESTINATION}/shopify-hydrogen/scripts/search_weaverse_docs.mjs "<query>"`
- `node {SKILLS_DESTINATION}/shopify-hydrogen/scripts/get_weaverse_page.mjs "<page-path>"`
```

---

### OpenCode

**Skills destination:**
| Scope    | Path                        |
| -------- | --------------------------- |
| `global` | `~/.opencode/skills/`       |
| `local`  | `./skills/`                 |

**Copy the skills** (same pattern as Claude Code, adjust destination).

**Config file to update:**
| Scope    | File                    |
| -------- | ----------------------- |
| `global` | `~/.opencode/AGENTS.md` |
| `local`  | `./AGENTS.md`           |

**Append** this block (create the file if it doesn't exist):

```markdown
## Shopify Hydrogen Skills

Before working on any Shopify Hydrogen or Weaverse-related task, read:

- {SKILLS_DESTINATION}/shopify-hydrogen/SKILL.md
- {SKILLS_DESTINATION}/hydrogen-cookbooks/SKILL.md
- {SKILLS_DESTINATION}/hydrogen-upgrades/SKILL.md
- {SKILLS_DESTINATION}/weaverse-hydrogen/SKILL.md
- {SKILLS_DESTINATION}/weaverse-nextjs/SKILL.md
- {SKILLS_DESTINATION}/theme-update/SKILL.md
- {SKILLS_DESTINATION}/weaverse-integration/SKILL.md
- {SKILLS_DESTINATION}/cloning-websites-to-weaverse/SKILL.md
- {SKILLS_DESTINATION}/figma-to-weaverse/SKILL.md
- {SKILLS_DESTINATION}/generating-weaverse-project-json/SKILL.md
- {SKILLS_DESTINATION}/weaverse-content-api/SKILL.md
- {SKILLS_DESTINATION}/hydrogen-markets-localization/SKILL.md

For live docs, use the helper scripts shipped inside the `shopify-hydrogen` skill:
- `node {SKILLS_DESTINATION}/shopify-hydrogen/scripts/search_shopify_docs.mjs "<query>"`
- `node {SKILLS_DESTINATION}/shopify-hydrogen/scripts/search_weaverse_docs.mjs "<query>"`
- `node {SKILLS_DESTINATION}/shopify-hydrogen/scripts/get_weaverse_page.mjs "<page-path>"`
```

---

### OpenClaw

**Skills destination:**
| Scope    | Path                          |
| -------- | ----------------------------- |
| `global` | `~/.openclaw/workspace/skills/` |
| `local`  | `./skills/`                   |

**Copy the skills:**
```bash
# Global
cp -r /tmp/h-skills/skills/* ~/.openclaw/workspace/skills/
# Local — same as Claude Code local above
```

OpenClaw auto-discovers skills from the workspace skills directory. No config file update needed.

---

### Gemini CLI

**Skills destination:**
| Scope    | Path                        |
| -------- | --------------------------- |
| `global` | `~/.gemini/skills/`         |
| `local`  | `./skills/`                 |

**Copy the skills** (same pattern as Claude Code, adjust destination).

**Config file to update:**
| Scope    | File                              |
| -------- | --------------------------------- |
| `global` | `~/.gemini/settings.json`         |
| `local`  | `./.gemini/settings.json`         |

Add or update the skills reference in the Gemini CLI configuration following their docs.

---

## Step 4 — Confirm Installation

After completing all changes, report back to the user with a summary:

```
✅ Shopify Hydrogen Skills installed!

Method:   npx skills add / manual
Scope:    global / local
Agents:   Claude Code, Cursor, ...

Skills copied to:
  - ~/.claude/skills/          (Claude Code, global)
  - ~/.cursor/skills/          (Cursor, global)
  - ... (list all destinations)

  Each destination now contains:
  ├── shopify-hydrogen/
  │   └── scripts/          (search_shopify_docs, search_weaverse_docs, get_weaverse_page)
  ├── hydrogen-cookbooks/
  ├── hydrogen-upgrades/
  ├── weaverse-hydrogen/
  ├── theme-update/
  ├── weaverse-integration/
  └── ... (one folder per skill)

Config files updated:
  - ~/.claude/CLAUDE.md
  - ~/.cursor/rules/shopify-hydrogen.mdc
  - ... (list all files touched)

You're ready to build Hydrogen storefronts with live doc support.
```
