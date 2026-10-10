<div align="center">

<img src="docs/assets/banner.svg" alt="VOICEOS — Your workspace. Your voice. Your command." width="100%" />

<br />

<a href="https://github.com/sagarptdr05/voiceos">
  <img src="https://readme-typing-svg.demolab.com?font=Inter&weight=600&size=24&duration=2600&pause=700&color=4FD1B5&center=true&vCenter=true&width=760&lines=%22Create+a+project+called+Nexus%22;%22Show+high-risk+transactions%22;%22Show+analytics+for+the+last+seven+days%22;%22Generate+an+activity+report%22;Talk+to+your+workspace.+It+listens." alt="Typing demo of VOICEOS commands" />
</a>

<br /><br />

![React](https://img.shields.io/badge/React_18-20232a?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript_Strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite_7-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind_4-0F172A?style=for-the-badge&logo=tailwindcss&logoColor=38BDF8)
![React Flow](https://img.shields.io/badge/React_Flow-FF0072?style=for-the-badge&logo=react&logoColor=white)
![Framer Motion](https://img.shields.io/badge/Framer_Motion-0055FF?style=for-the-badge&logo=framer&logoColor=white)

![No API keys](https://img.shields.io/badge/API_keys-none_needed-4fd1b5?style=flat-square)
![Privacy](https://img.shields.io/badge/data-never_leaves_your_browser-4ade80?style=flat-square)
![Tests](https://img.shields.io/badge/tests-51_passing-4ade80?style=flat-square)
![npm audit](https://img.shields.io/badge/npm_audit-0_vulnerabilities-4ade80?style=flat-square)
![Demo video](https://img.shields.io/badge/demo_video-3:00-a78bfa?style=flat-square)

**[🎬 Watch the demo](#-the-3-minute-demo) · [⚡ Quick start](#-quick-start) · [🗣️ Commands](#%EF%B8%8F-say-it-and-its-done) · [🧠 How it works](#-how-it-works) · [🏗️ Architecture](#%EF%B8%8F-architecture)**

</div>

---

## 🚀 What is VOICEOS?

**VOICEOS** is a futuristic, **voice-first AI Command Center** for the web. You speak (or type) what you want — and it *actually happens*:

> 🗣️ *“Create a workflow that validates incoming data and routes invalid records for review.”*
>
> ⚡ **7 nodes · 6 connections** appear on the canvas — trigger, validation, true/false routing, notifications, outputs — ready to edit and run.

Projects, analytics, visual workflows, CSV data analysis, risk scoring and printable reports — all behind **one command bar**. No backend. No cloud LLM. No API keys. Everything runs in your browser.

<div align="center">

<img src="docs/assets/demo.gif" alt="VOICEOS demo: voice command, how it works, workflow builder, risk analysis" width="88%" />

<sub>🔊 Want the full version with voiceover and music? See <b><a href="#-the-3-minute-demo">the 3-minute demo</a></b>.</sub>

</div>

---

## ✨ Feature tour

<table>
<tr>
<td width="50%" valign="top">

### 🎛️ Command Center
Live KPIs, a 14-day activity chart, deterministic **AI insights** and quick actions. Every number is derived from real application state — nothing hard-coded.

</td>
<td width="50%"><img src="docs/assets/dashboard.jpg" alt="Command Center dashboard" /></td>
</tr>
<tr>
<td width="50%"><img src="docs/assets/workflow_sim_done.jpg" alt="Workflow builder with simulation results" /></td>
<td width="50%" valign="top">

### 🔀 Visual Workflow Builder
Built on **React Flow**. Describe a workflow in plain English to get a real, editable node graph. Drag, connect, configure and validate it, then **run a local simulation** and watch each node light up step by step.

</td>
</tr>
<tr>
<td width="50%" valign="top">

### 🛡️ Data Explorer + Risk Analysis
Drop in a CSV. It's parsed **in your browser** with delimiter detection, type inference, quality checks and column profiles. Add a `risk_score` column and you get tiered risk analysis, histograms and flagged records.

| Tier | Rule |
|:--|:--|
| 🔴 **High** | `risk_score ≥ 0.75` |
| 🟡 **Medium** | `0.50 ≤ risk_score < 0.75` |
| 🟢 **Lower** | `risk_score < 0.50` |
| ⚪ **Invalid** | missing / non-numeric / outside 0–1 (never guessed) |

</td>
<td width="50%"><img src="docs/assets/data_risk.jpg" alt="Risk analysis view" /></td>
</tr>
<tr>
<td width="50%"><img src="docs/assets/analytics_7d.jpg" alt="Analytics with filters" /></td>
<td width="50%" valign="top">

### 📈 Analytics
Recharts dashboards for activity trends, project stats, workflow performance, command usage and risk distribution. **Date-range and category filters** really change the data, and they live in the URL so views can be shared.

</td>
</tr>
<tr>
<td width="50%" valign="top">

### 🧾 Reports → PDF
Executive, project, workflow, activity, risk and data-quality reports built from **current state**. Paper-style preview, **Print / Save as PDF** with dedicated print CSS, plus Markdown export.

</td>
<td width="50%"><img src="docs/assets/reports.jpg" alt="Reports preview" /></td>
</tr>
</table>

<details>
<summary><b>📱 Fully responsive — tap to see it on a phone</b></summary>
<br />
<div align="center">
  <img src="docs/assets/mobile_dashboard.jpg" alt="Mobile dashboard" width="260" />
  &nbsp;&nbsp;&nbsp;
  <img src="docs/assets/mobile_risk.jpg" alt="Mobile risk analysis" width="260" />
</div>
</details>

<details>
<summary><b>🗂️ More screenshots — projects & data quality</b></summary>
<br />
<img src="docs/assets/projects.jpg" alt="Projects module" />
<img src="docs/assets/data_quality.jpg" alt="Data quality profile" />
</details>

### 🧩 And everything around it

| | |
|:--|:--|
| 🎙️ **Voice** | Web Speech API with permission handling, a live transcript, listening/processing states, clear error messages and optional spoken replies |
| ⌨️ **Command bar** | Autocomplete, ↑/↓ history, suggestions, a clear button and `⌘K`, `/` and `⌘J` shortcuts |
| 🤖 **AI Core panel** | Assistant status, recent commands, insights for the current page and one-click suggested actions |
| 📁 **Projects** | Create, edit, delete with confirmation, search, filter, sort, detail pages and quick status changes |
| 🔔 **Notifications** | Toasts for every result plus an in-app notification center, and never a fake success |
| ⚙️ **Settings** | Accent colors, density, motion, high contrast, voice and command preferences, JSON backup and safe resets |
| 💾 **Persistence** | `localStorage` with per-record schema validation and automatic recovery from corrupted data |
| ♿ **Accessibility** | Keyboard navigation, ARIA roles, focus traps, reduced-motion support and a skip link |

---

## 🗣️ Say it, and it's done

<table>
<tr><th>🎯 You say…</th><th>⚡ VOICEOS does…</th></tr>
<tr><td><code>Create a project called Nexus with high priority</code></td><td>Creates it, opens it, and updates the dashboard and reports</td></tr>
<tr><td><code>Mark Nexus as completed</code></td><td>Sets the status and moves progress to 100%</td></tr>
<tr><td><code>Delete project Nexus</code></td><td>Asks for confirmation first 🛑</td></tr>
<tr><td><code>Show analytics for the last seven days</code></td><td>Opens Analytics with the 7D filter applied</td></tr>
<tr><td><code>Create a workflow that flags high risk transactions above 0.8 and alerts the risk team by email</code></td><td>Builds a risk-routing graph with a threshold of 0.8 and a simulated email alert</td></tr>
<tr><td><code>Run workflow Daily transaction validation</code></td><td>Validates the graph and starts an animated local simulation</td></tr>
<tr><td><code>Analyze the uploaded dataset</code></td><td>Profiles the data and scores risk, and tells you honestly if no file was uploaded</td></tr>
<tr><td><code>Show high-risk transactions</code></td><td>Opens Data Explorer filtered to the high tier</td></tr>
<tr><td><code>Generate an executive report for the last 90 days</code></td><td>Builds the report, ready to print as a PDF</td></tr>
<tr><td><code>Search for Nexus</code> · <code>Open settings</code> · <code>Help me</code></td><td>Exactly what you'd expect</td></tr>
<tr><td><code>Order me a pizza 🍕</code></td><td>Changes nothing and suggests real commands instead</td></tr>
</table>

> 💡 Polite phrasing works (“*please*”, “*can you*”, “*hey VOICEOS*”), and so do number words (“*last seven days*”). Unknown commands **never** pretend to succeed.

---

## 🎬 The 3-minute demo

A full product walkthrough with **motion graphics, an animated camera, callouts, captions, voiceover and an original soundtrack**, built entirely in code with [Remotion](https://www.remotion.dev/).

<div align="center">

### ▶️ [`demo-video/out/voiceos-demo.mp4`](demo-video/out/voiceos-demo.mp4)

`1920×1080` · `30 fps` · `3:00` · `H.264 + AAC`

</div>

<details>
<summary><b>🎞️ How the video was made</b></summary>

| Stage | Tool |
|:--|:--|
| Screen capture | `playwright-core` drives the real app in Chrome and captures 2× screenshots ([`capture.mjs`](demo-video/scripts/capture.mjs)) |
| Voiceover | macOS `say` text-to-speech |
| Music & sound effects | Synthesized in Python with NumPy, so they're original and royalty-free ([`make_audio.py`](demo-video/scripts/make_audio.py)) |
| Motion graphics | Remotion and React: camera keyframes, springs, tracked callouts, word-by-word captions and light-sweep transitions |
| Encoding | H.264 at CRF 18, AAC at 192 kbps |

Re-make it after changing the app or the script:

```bash
cd demo-video
npm install
npm run capture     # needs the app running at http://127.0.0.1:5173
npm run render      # → out/voiceos-demo.mp4
```

</details>

---

## ⚡ Quick start

```bash
git clone https://github.com/sagarptdr05/voiceos.git
cd voiceos
npm install
npm run dev
```

Open **http://127.0.0.1:5173** and say *“help me”*. 🎉

| Command | What it does |
|:--|:--|
| `npm run dev` | Starts the dev server with hot reload |
| `npm run build` | Type-checks and creates the production build in `dist/` |
| `npm run preview` | Serves the production build |
| `npm test` | Runs 51 unit tests with Vitest |
| `npm run typecheck` | Runs strict TypeScript checks |

> **Requires:** Node.js 20.19+ or 22.12+ and npm 10+.

---

## 🧠 How it works

```mermaid
flowchart LR
    A["🎙️ You speak<br/>or ⌨️ type"] --> B["🗣️ Web Speech API<br/>speech → text"]
    B --> C["🧠 Intent engine<br/>parseCommand()"]
    A -.typed.-> C
    C -->|"intent + entities"| D["⚡ CommandCenter<br/>execute()"]
    D --> E["💾 AppStore<br/>(localStorage)"]
    D --> F["🧭 Router<br/>navigation"]
    E --> G["📊 Every screen<br/>updates instantly"]
    D --> H["🔔 Toast + response<br/>+ history"]

    style C fill:#a78bfa22,stroke:#a78bfa
    style D fill:#f5b45422,stroke:#f5b454
    style G fill:#4ade8022,stroke:#4ade80
```

```ts
parseCommand("Create a project called Nexus with high priority")
// → { intent: "create_project", name: "Nexus", priority: "high" }
```

The interpreter is **deterministic and pure**. It normalizes phrasing, detects intents such as navigate, create, update, delete, search, analytics, workflows, risk and reports, and extracts entities like names, statuses, priorities, date ranges, risk levels and report types. It's fully unit-tested.

### 🔀 From a sentence to a workflow

```mermaid
flowchart LR
    T["⚡ Trigger<br/>incoming data"] --> I["🗄️ Data input"] --> V["🛡️ Validation"] --> C{"🔀 Is record<br/>valid?"}
    C -- true --> S["✅ Store clean<br/>records"]
    C -- false --> N["🔔 Notify<br/>reviewers"] --> R["📥 Manual<br/>review queue"]

    style C fill:#f5b45422,stroke:#f5b454
    style S fill:#4ade8022,stroke:#4ade80
    style R fill:#f8717122,stroke:#f87171
```

<sub>☝️ Generated from: <i>“Create a workflow that validates incoming data and routes invalid records for review.”</i></sub>

---

## 🏗️ Architecture

```
src/
├── 🧠 lib/
│   ├── commands.ts      → pure NL parser → typed ParsedCommand
│   ├── workflow.ts      → NL → graph generator · validator · local simulator
│   ├── csv.ts           → RFC-4180-style parser + CSV export
│   ├── dataProfile.ts   → type inference · column profiles · quality
│   ├── risk.ts          → tiering with fixed thresholds
│   ├── metrics.ts       → activity series · comparisons · workflow health
│   ├── insights.ts      → deterministic "AI" insights
│   ├── reports.ts       → report builders + Markdown export
│   └── storage.ts · schema.ts → safe localStorage + per-record validation
├── 🗃️ store/            → AppStore · CommandCenter · Router · Toasts · Confirm · UI
├── 🎙️ hooks/            → useSpeechRecognition · useMediaQuery
├── 🧩 components/       → layout (sidebar, top bar, AI Core, command bar), UI kit, charts
├── 📄 pages/            → Dashboard · Projects · Analytics · Workflows · Data · Reports · Settings · Help · Search
└── 🎲 data/demo.ts      → seeded, clearly labeled demo data
```

<details>
<summary><b>💾 Persistence & data safety</b></summary>

- Each slice of state is saved under `voiceos:v1:*` in `localStorage`.
- On load, **every record is validated individually**: invalid entries are dropped, corrupted keys fall back to defaults, and you're told exactly what was recovered.
- If `localStorage` is blocked, the app still works for the session and shows a *“Not saved”* badge.
- Uploaded datasets up to ~3.5 MB are persisted. Larger files stay in memory, and the UI says so.
- Demo records are tagged `Demo` everywhere and can be removed in one click without touching your own data.

</details>

---

## 🎙️ Voice compatibility

| Browser | Voice input |
|:--|:--:|
| Chrome / Edge (desktop & Android) | ✅ |
| Safari (macOS & iOS) | ✅ |
| Firefox | ❌ The mic shows as unavailable; typing still works |

> 🔐 In Chrome and Edge, recognition is done by the browser vendor's speech service, so it needs a network connection. **VOICEOS itself never sends your data anywhere.** Every feature can also be used by typing.

### ⌨️ Shortcuts

| Keys | Action |
|:--|:--|
| <kbd>⌘</kbd>/<kbd>Ctrl</kbd> + <kbd>K</kbd> or <kbd>/</kbd> | Focus the command bar |
| <kbd>⌘</kbd>/<kbd>Ctrl</kbd> + <kbd>J</kbd> | Start or stop voice input |
| <kbd>↑</kbd> <kbd>↓</kbd> | Browse history or suggestions |
| <kbd>⌘</kbd>/<kbd>Ctrl</kbd> + <kbd>.</kbd> | Toggle the AI Core panel |
| <kbd>⌘</kbd>/<kbd>Ctrl</kbd> + <kbd>B</kbd> | Collapse or expand the sidebar |
| <kbd>Delete</kbd> | Remove the selected workflow node or connection |

---

## 📊 Data Explorer guide

1. Open **Data Explorer** and drop a CSV, TSV or delimited `.txt` file (up to 25 MB, 100k rows and 200 columns).
2. **Table:** search, numeric-aware sorting, column picker, filters (`contains`, `=`, `>`, `<`, `empty`, `not empty`), pagination and CSV export of the filtered view.
3. **Profile & quality:** completeness, missing cells, type mismatches, duplicate rows and per-column stats.
4. **Risk analysis:** tier cards, donut chart, 0.05-wide histogram, values that over-index for high risk, average amount by tier and exportable flagged records.
5. Click **Analyze**, or just say it, to log an analysis run on the dashboard.

> ⚠️ The bundled `demo_transactions.csv (synthetic)` dataset is generated deterministically. It's labeled everywhere, and its findings are **not** real-world fraud discoveries.

---

## 🚧 Known limitations

- 🌐 No backend or accounts: data lives in one browser and doesn't sync across devices.
- 🗣️ The rules-based interpreter is **English-only** and handles many phrasings, but not arbitrary language.
- 🔌 Workflow runs are **local simulations**. There are no real schedulers, webhooks, email or Slack (those steps are clearly labeled as simulated).
- 🐘 CSV parsing runs on the main thread, so very large files may briefly pause the UI.
- 🌙 The theme is dark only (accent, density, contrast and motion are configurable).

## 🔮 Roadmap

- [ ] Optional LLM-powered intent parsing alongside the deterministic engine
- [ ] Web Worker CSV parsing and IndexedDB for big datasets
- [ ] Real integrations (webhooks, email) behind explicit configuration
- [ ] JSON backup import, multiple workspaces and a light theme
- [ ] Undo for destructive actions

---

<div align="center">

### 🎙️ Your workspace. Your voice. Your command.

**If VOICEOS impressed you, drop a ⭐ — it really helps!**

<sub>Built with ❤️ by <a href="https://github.com/sagarptdr05">@sagarptdr05</a> · React · TypeScript · Vite · Tailwind · React Flow · Recharts · Framer Motion · Remotion</sub>

</div>
