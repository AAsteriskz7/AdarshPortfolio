# Portfolio Parallax Revamp - Brainstorming & Roadmap

This document captures ideas, visual direction, feature wishlists, animations, structure, and details for the complete portfolio revamp.

---

## 💡 Core Vision & Vibe
- **Desktop/Laptop Experience:** Insane GSAP-driven parallax scrolling experience (mobile can be a simplified, clean, responsive fallback).
- **Style Dilemma (Option 1 vs Option 2 vs Dual Theme):**
  - **Option 1 (The "Insane / Sci-Fi / Cyber / High-Impact" Look):** Dark theme, heavy motion, deep depth layers, high-contrast glow/accent lines, techno/quant/system-builder vibe.
  - **Option 2 (The "Editorial / Curated Atelier" Look):** Soft pastel/cream backgrounds, elegant editorial serif typography (e.g., *Playfair*, *Fraunces*, or *Newsreader* paired with clean monospace/sans), magazine-style layouts, smooth subtle momentum scroll, high-end design agency feel.
  - **Dual Experience / Dual World Concept (Totally Different):**
    - Not just a CSS color swap — literally **two distinct portfolio universes** with completely different layouts, animations, navigation, typography, and pacing.
    - **World A — "The Atelier / Editorial":** 
      - Pastel/paper aesthetic, luxury editorial serif typography, magazine spreads, horizontal pinned gallery sliders, quiet confidence, smooth floaty parallax.
    - **World B — "The Overdrive / Cyber-Matrix / Quant Engine":**
      - High-octane dark UI, terminal widgets, HUD overlays, heavy 3D perspective zooms, glitch/grid shaders, technical deep-dives.
    - **Transition Mechanic:** A sick transition switch (e.g. dimensional rip, CRT turn-off/turn-on, elevator floor jump, or instant GSAP canvas wipe) that switches between the two completely different experiences.

- **Performance & Accessibility Architecture (Simple vs. Cinematic Mode):**
  - **Auto-Detection / Low-Power Mode ("Zen / Clean Mode"):**
    - Automatically detects weak GPUs, low-power devices, mobile phones, or user-selected `Reduced Motion` (`prefers-reduced-motion`).
    - Manual toggle in the header: e.g. `[ ⚡ Cinematic / 🍃 Minimal (Fast) ]`.
    - Fallback is NOT an ugly site: it's a blisteringly fast, hyper-clean, gorgeous minimalist editorial layout with zero GPU lag and instant load.
  - **Why keep this?** Recruiters and hiring managers reviewing on laggy corporate laptops or crowded battery-saver mode will love having a 1-click clean view that doesn't melt their fans, while design/tech heads can experience the full cinematic ride.

---

## 🎨 Visual Identity & Design System
- **Animation Engine:** GSAP (ScrollTrigger, Flip, Observer) + Lenis for ultra-smooth momentum scrolling on desktop.
- **Theme & Colors:** *TBD based on Style decision (Editorial Pastels vs Cyber/Dark vs Interactive Switcher)*
- **Typography:** Serif editorial headers paired with JetBrains Mono / clean grotesque sans if going Editorial, or crisp monospace/geometric sans.
- **Motion & Micro-interactions:** Multi-layered scroll planes, pinned scrub sequences, scale/rotate perspective transforms on desktop.

---

## 👤 Persona & Positioning (The Multi-Hyphenate Identity)
- **Target Roles & Career Pillars:**
  1. **Software Engineering (SWE):** Full-Stack, Backend, Systems, Algorithms.
  2. **Product & Business:** Product Management (PM), Product Strategy, Startup/Venture thinking.
  3. **AI Safety & Alignment Research:** Research papers, mechanistic interpretability / red-teaming / evals, technical AI safety, governance, preprint publications.
  4. **Writing & Technical Blogging:** Multi-platform writer syndicating thought pieces, technical deep-dives, and essays across Hashnode, Substack, Medium, and Dev.to.
  5. **Visual Arts & Photography:** Curated photography portfolio showcasing visual taste, lighting, composition, and aesthetic eye.

- **✍️ Writing & Publications Hub (`/writing` or `/blog`):**
  - **Multi-Platform Syndication Hub:**
    - Clean landing page that aggregates all your writings with direct badges/redirects to the target platforms:
      - 🟠 **Substack** (Thought leadership, AI safety essays, business/product musings)
      - 🔷 **Hashnode** (Engineering deep-dives, architecture, developer tutorials)
      - ⚫ **Medium** (General tech, career perspectives, industry commentary)
      - 🟣 **Dev.to** (Quick coding tips, snippets, open-source hacks)
  - **Card Features:**
    - Displays article title, short teaser, reading time, publication date, and platform badge with an external arrow icon.
    - In-page filter by platform (`[ All ] [ Substack ] [ Hashnode ] [ Medium ] [ Dev.to ]`) or topic (`[ AI Safety ] [ SWE / Systems ] [ Product ]`).
    - Option to fetch recent posts via RSS feeds or keep as a clean curated master list in `master-profile.json`.

- **📷 Curated Photography Gallery / Section:**
  - **Why it matters:** Proves high aesthetic sensibility and attention to detail (which directly backs up design taste and UI polish).
  - **Visual Treatment:**
    - *In Editorial Mode:* Looks like a luxury gallery exhibition / editorial magazine lookbook. Subtle hover zoom, EXIF data overlay (ISO, shutter, aperture, camera model, location tag), masonry or horizontal filmstrip scroll.
    - *In Cyber Mode:* Night vision / sensor readout aesthetic, GPS coordinates, thermal/negative hover glitch, digital viewfinder HUD overlay.
    - Full-screen high-res lightbox view with smooth zoom and keyboard navigation.
- **Narrative Framing ("The Triad: Engineer × Product Strategist × AI Safety Researcher"):**
  - **The Angle:** A rare hybrid profile: capable of building complex production systems, identifying market/product leverage, and doing foundational work in technical AI safety & research.
  - **Dedicated Research / AI Safety Section:**
    - Papers, drafts, preprints, or technical write-ups (with PDF reader / interactive abstract modals, citations, arXiv/OpenReview style badges).
    - AI Safety thesis / areas of exploration (e.g. Model Evals, Jailbreak Robustness, Interpretability, Alignment, Agent Guardrails).
    - Interactive research demos or interactive paper figures.
- **Project Filter / View Selector:**
  - Let visitors toggle between or filter work by: `[ All ] [ 💻 SWE / Systems ] [ 🛡️ AI Safety & Research ] [ 📈 Product & Ventures ]`.

## 🎯 Content Tailoring & Resume Architecture (The Master Data Engine)

- **The Problem:** You have diverse strengths (SWE, AI Safety, Product/Business, Photography) and different audiences (e.g. Google SWE recruiter vs. Anthropic AI Safety fellow vs. Early-stage Startup Founder vs. Design/Product Director).
- **Core Architecture: Single Master Data File + Dynamic Filtering:**
  - Keep a single `master-profile.json` (or typescript file) with ALL experiences, projects, papers, and bullet points tagged with relevant categories (e.g. `tags: ["swe", "systems", "ai-safety", "product"]`).

- **3 Strategic Options for Delivering Tailored Content:**
  1. **Option A: Clean In-Page Lens Filter ("The Interactive Explorer")**
     - A sticky filter bar across the site: `[ 🌐 All ] [ 💻 SWE / Systems ] [ 🛡️ AI Safety & Alignment ] [ 📈 Product & Strategy ] [ 📷 Visual Arts ]`.
     - When clicked, GSAP animates the cards—reordering, filtering, and swapping relevant project bullet points seamlessly without a page reload.
  2. **Option B: Dedicated Deep Routes / Sub-Pages (`/swe`, `/safety`, `/product`)**
     - Separate clean URLs: `yourportfolio.com/swe`, `yourportfolio.com/safety`, `yourportfolio.com/product`.
     - Each route has a custom tailored hero title, custom bio, and pre-filtered list of relevant experiences/papers.
     - Perfect for dropping directly onto specific job applications / LinkedIn resumes.
  3. **Option C (Recommended - The Hybrid Power Move): Both (Routes + Live Filter + Custom Share Links)**
     - The homepage has the live **interactive filter tabs** so anyone browsing can switch lenses effortlessly.
     - But you ALSO have **direct slug URLs or query params** (e.g. `/swe` or `/?lens=safety`) that load the site with that specific persona pre-selected, custom tailored headline, and relevant resume download button!
     - *Bonus "Resume Generator / Tailored PDF Exporter":* A button that says *"Download Tailored CV for [SWE / AI Safety / Product]"* generated dynamically from the master data.

---

## 🧲 High-Utility Micro-Tools & Organic Traffic Magnets ("The RogerHub Strategy")
- **The Philosophy:** Build high-utility, standalone web tools hosted on the portfolio domain that rank on Google/SEO and get daily organic traffic. Subtle branding leads users back to the portfolio: *"Crafted by Adarsh • [View Portfolio & Work →]"*.
- **Architecture & Concept:**
  - Dedicated **`/lab`** or **`/tools`** playground section.
  - Tools will be modular and mapped to each of your focus pillars (SWE, AI Safety, Product/Business, Student/Productivity).
  - Can launch with 1–2 killer tools first and continuously drop new micro-tools into the lab over time!
- **Idea Pool (Pick & build as we go):**
  - **AI Safety / Research Pillar:** Token & API pricing calculator, prompt guardrail/jailbreak sandbox, interactive alignment paper roadmap.
  - **SWE / CS Pillar:** Interactive system latency scale, algorithmic visualizers, developer quick-converters.
  - **Product & Business Pillar:** SaaS runway/unit-economics calculator, startup equity vs RSU compensation evaluator.
  - **Student / General Pillar:** Fast, ad-free modern grade/final exam calculator (the college traffic magnet).

---

## 🚀 Key Features & Components
- **Interactive Initializer / Preloader Screen ("Choose Your Experience"):**
  - **The Intro Experience:**
    - First visit opens with a sleek setup screen / experience selector before the main canvas unlocks.
    - User selects their configuration:
      - **Aesthetic:** `[ 🏛️ Editorial / Atelier ]` vs `[ ⚡ Overdrive / Cyber ]`
      - **Performance / Motion:** `[ 🎬 Cinematic (GSAP Parallax) ]` vs `[ 🍃 Minimal (Fast & Light) ]`
    - "Quick Enter / Default" button for visitors who just want to jump straight in without clicking configs.
  - **Dynamic 0 → 100 Counter & Loader:**
    - The percentage counter (0 to 100%) and loading animation adapt directly to the chosen aesthetic:
      - *Editorial Mode:* Minimal, elegant serif numerals, fine hairline progress rule, gentle quote/manifesto snippet fading in.
      - *Cyber/Overdrive Mode:* High-speed telemetry, system diagnostic readout, glitching monospace counter, audio boot blips / terminal handshake.
      - *Minimal Mode:* Instant snappy transition, zero artificial waiting.
  - **Config Persistence & Floating Switcher:**
    - **No forced lock-in:** Either don't lock `localStorage` (so a hard refresh can let you pick again) OR keep an always-accessible, slick floating **"Omni-Switcher / Control Pill"** (docked in header or bottom corner) that lets them switch theme or performance mode at any second with a smooth live transition.
    - URL query params support (e.g. `?mode=editorial&motion=cinematic` or `?mode=cyber&motion=minimal`) so you can send custom portfolio links directly to specific recruiters!

  - **Locked In: 3 Core Config Items for Preloader Gate:**
    1. **Aesthetic / Theme:** `[ 🏛️ Editorial / Atelier ]` vs `[ ⚡ Overdrive / Cyber ]`
    2. **Performance / Motion:** `[ 🎬 Cinematic (GSAP Parallax) ]` vs `[ 🍃 Minimal (Fast & Light) ]`
    3. **Interactive Audio & Ambient SFX:** `[ 🔊 Immersive Audio (Reactive SFX + Ambient) ]` vs `[ 🔇 Muted (Default) ]`
    *(Kept simple, clear, and non-overwhelming. Persona presets and extra dials shelved for later review).*

  - **🎵 Interactive Audio System (Web Audio API / Howler / Tone.js):**
    - **Ambient generative background track:** Subtle, low-hum atmospheric soundscape that shifts frequency based on scroll depth.
    - **Reactive Click & Hover SFX:**
      - Soft acoustic wooden/paper clicks & harp notes in *Editorial Mode*.
      - High-tech synthetic UI clicks, low sub-bass sweeps, and synth blips in *Cyber Mode*.
    - **Global floating mute pill:** Users can silence or unmute instantly at any second.

---

## 📁 Project Showcase Architecture (Handling 50+ / Tons of Projects)
- **The Challenge:** You have tons of projects across SWE, AI Safety, Product, and Hacks. Dumping 30+ cards on a homepage overwhelms visitors; hiding them all behind a tiny page link makes them invisible.
- **The 3-Tier "Curated Spotlight + Deep Archive" Solution:**
  1. **Tier 1: Pinned Flagship Spotlights (Top 4–6 Mega Projects on Homepage)**
     - Full-bleed cinematic case study cards with interactive previews, architecture diagrams, live demo badges, impact metrics, and video/canvas loops.
     - Parallax scrub transitions when scrolling past each flagship.
  2. **Tier 2: Interactive Filterable Project Matrix (Quick Grid on Homepage)**
     - Shows the next 8–12 notable projects with fast category tabs: `[ All ] [ AI Safety ] [ SWE / Systems ] [ Product / Startups ] [ Open Source ]`.
     - Instant in-page search bar (instant fuzzy filter by tech stack or keyword e.g. "PyTorch", "Rust", "Next.js", "Quant").
  3. **Tier 3: The Complete Deep Archive (`/archive` or `/projects` Table View)**
     - A Notion / GitHub repo-style searchable, sortable database of *every single project* you've ever built.
     - Columns: `Year` | `Project Name` | `Domain` | `Built For` | `Tech Stack` | `Links (Repo / Demo)`.
     - Lets technical leads geek out on your entire coding history.

---

## 💼 Experience & Work History (Dynamic 3-Tier Storytelling)
- **The Challenge:** You worked a lot of diverse jobs in college (TA, campus tech roles, internships, freelance, startup ventures), but not all are relevant to every application (e.g. an AI Safety lab doesn't need to see your campus dining shift, but a startup founder loves seeing hustle/grit).
- **The 3-Tier Experience Architecture (Parallel to Projects):**
  1. **Tier 1: Core Industry / Flagship Roles (The Main Scroll - Top 3–5 Roles)**
     - Full-featured cards with company badge, role, timeline, and the **[ 💻 Engineering Impact ] vs [ 📈 Product/Business Impact ]** bullet switcher.
     - Expandable deep-dive drawer for architecture, problem owned, and quantified results.
  2. **Tier 2: Relevant Secondary & Campus Roles (Filterable Grid / Accordion)**
     - Research assistantships, Teaching Assistant (TA) gigs, engineering team leads, technical club roles.
     - Categorized with pills: `[ SWE Internships ] [ AI Research / Academic ] [ Leadership & Product ] [ Campus & Freelance ]`.
  3. **Tier 3: The Complete Career Log / Full Work History (`/experience` or Archive Tab)**
     - A clean chronological ledger of *every job, hustle, and role* held across college.
     - Highlights grit, relentless work ethic, and rapid trajectory from early college jobs to high-impact technical work.
  - **What about High School Experience & Internships? (The "Never Delete" Strategy):**
    - **On a 1-page PDF Resume:** High school stuff is usually cut by college junior/senior year to preserve precious 1-page vertical real estate.
    - **On YOUR Digital Portfolio / Archive:** **NEVER delete it!** 
      - Having tech internships in *high school* is a massive flex—it proves you didn't just pick CS in college for the money; you've had deep curiosity, self-taught initiative, and builder DNA since day one.
      - **How to place it:** Don't put it in Tier 1 (Flagship), but place it in the **Tier 3 Archive / "Origin Story" / Early Days timeline**. Recruiters who drill down love seeing early prodigy/builder arcs.
      - **"The Living Archive / Personal Museum":** Treat the portfolio as your personal digital museum and timeline. Casual visitors get the high-impact summary; deep explorers get the entire rich history from Day 1.

## 📬 Contact & Connect Section (Privacy-First)
- **Email Protection & Privacy (Zero Raw Email Exposure):**
  - **The Problem:** Absolutely no revealing of your real/primary email address to prevent scraping, spam, or random people spamming your personal inbox.
  - **In-Page Contact Form (How it works behind the scenes):**
    - The user sees a slick form right in the portfolio: `Name`, `Email`, `Message` (plus an optional reason: `[ Job Opportunity / Coffee Chat / Project Collaboration ]`).
    - When they click "Send", a Next.js server action / API route forwards the message directly to your private email using a service like **Resend** or **Formspree** via an API key.
    - The visitor *never* sees your email address—only your server knows where to forward it. You can reply directly to their email if you choose to respond!
  - **Scheduling Link (Cal.com / Calendly):**
    - Can be gated or linked to a dedicated forwarding/alias calendar, or opened in a modal.
  - **Floating / Sticky Social Dock:**
    - Clean floating pill dock with icon tooltips: GitHub, LinkedIn, X/Twitter, Substack, Hashnode, Dev.to, Medium.
  - **Terminal Contact (Cyber Mode):**
    - Type `contact` or `message` in terminal to trigger the contact form.

---

## 🛠️ Skills & Tech Stack Architecture (The Hybrid Lens Approach)
- **Decision:** Leaning towards **Option C (Global Lens Integration) mixed with Curated Grouping (Option A/B)**.
- **The Concept:**
  - Avoid listing 500 buzzwords—curate the top 15–25 high-signal technologies.
  - When the user selects a Lens (`SWE`, `AI Safety`, `Product`), the relevant stack highlights, expands, or filters dynamically to show exactly what matters for that discipline without cluttering the screen.
  - Responsive visual styling to be decided during design iteration to see what looks cleanest.

---

## 🧠 About Me, Philosophy & Reading Shelf
- **Personal Motto & Engineering Principles:**
  - Core Pillars: **Automation**, **Efficiency**, + *3rd pillar (to be added)*.
  - "Built to run unattended" / leverage through software systems and automated workflows.
  - Pragmatic engineering & AI safety grounded in empirical data.
- **📚 The Reading Shelf & Books:**
  - A clean, visual mini-shelf (covers or stylized spine cards) embedded in the About section (or an expandable tab).
  - Shows books you've read with:
    - Cover art / title & author.
    - Personal star rating (e.g. ⭐⭐⭐⭐⭐) or tier.
    - Short 1-line verdict / key lesson.
    - Category tag (`AI`, `Systems`, `Business/Startups`, `Philosophy`).

## 🧠 The Obsidian "Second Brain" & Knowledge Graph Integration
*(Derived from personal Obsidian Vault architecture)*

- **The Goldmine Discovery:** The user's Obsidian vault structure reveals a deeply systematic, intellectual engine:
  - `10 - Research & Reads`
  - `20 - Books`
  - `30 - Concepts & Frameworks`
  - `40 - Learning & Certs`
  - `50 - Publications & Writing`
  - `60 - Interview Prep`
  - `70 - Content & Media` (`Creative AI Lab`, `Student & Study OS`, `The Control Node`, `Media Engine Dashboard`)

- **High-Impact Features to Extract & Feature on the Portfolio:**
  1. **Obsidian Graph View — The Reality Check (Automate or Keep Minimal):**
     - *Valid Concern:* Manually updating graph nodes would take forever and become annoying maintenance baggage.
     - *Decision:* If we include a graph view, it must be **100% automated** (computed automatically from existing tags/projects at build time so you never touch it manually), or simply kept on the backburner. No manual graph maintenance!
  2. **Public "Concepts & Frameworks" Library (`30`):**
     - A clean, searchable repository of mental models, CS concepts, AI safety intuitions, and product frameworks that you've learned and synthesized.
     - Serves as an open-source learning resource for others while proving your mastery and ability to teach complex ideas simply.
  3. **The 3 Signature Initiatives (`70 - Content & Media`):**
     - **Creative AI Lab:** Generative AI experiments, agent workflows, prompt evals, interactive prototypes.
     - **Student & Study OS:** The student productivity umbrella (grade calculators, study frameworks, learning roadmaps).
     - **The Control Node:** Systems engineering, developer tools, automation scripts, and unattended background systems.
  4. **Social & Content Channels:**
     - Sleek links/cards to YouTube, TikTok, Instagram, Twitter/X, Substack, LinkedIn where you publish and share knowledge.

---

## 📱 Apps, Products & Chrome Extensions Showcase ("The Product Suite")
- **The Angle:** Highlighting shipped, live, consumer/developer products with real users (Chrome Web Store extensions, web apps, micro-SaaS, productivity utilities).
- **Why this stands out:** Shipped products with active users, store ratings, and installs show end-to-end execution—from ideation to UI/UX, packaging, publishing, store compliance, and maintenance.
- **Product Card Layout & Features:**
  - **Live Badges:** Chrome Web Store badge (`★ 5.0 Rating`, `X+ Users`), "Live App" status indicator.
  - **Direct Store / Install Links:** 1-click install button (`Add to Chrome ↗`, `Launch App ↗`).
  - **Visual Presentation:** Clean mockup frames (browser extension popup view / desktop app window preview).
  - **"Expanding Suite / Pipeline":** A dedicated "In the Pipeline / Beta" preview showing new apps currently in development, inviting visitors to test or give feedback.

---

## 💻 Interactive Terminal Bar / Command Palette ("Omni-Terminal")
- **The Concept:**
  - An interactive, keyboard-driven floating terminal / command bar (`Ctrl+K` or `Cmd+K`, or clickable terminal pill).
  - Bridges the gap between aesthetic design and hardcore developer utility.
  - Especially prominent in **Cyber / Overdrive Mode**, but can also serve as a sleek spotlight / command bar in **Editorial Mode**.
- **Supported Commands & Features:**
  - `help` / `?`: Lists all available commands with descriptions.
  - `theme [editorial | cyber]`: Instant live hot-swap of the universe.
  - `lens [swe | safety | product | all]`: Instantly shifts the portfolio perspective.
  - `skills`: Prints categorized tech stack with ascii badges.
  - `projects`: Lists flagship projects with direct open shortcuts.
  - `contact`: Opens the in-page secure message drawer.
  - `game`: Launches the retro arcade mini-game modal!
  - `sudo hire-adarsh`: Secret celebratory output with resume download link and confetti/glitch effect.
  - `clear`: Clears terminal history.
- **Tab Autocompletion & History:**
  - Up/Down arrow navigation through command history.
  - `Tab` key autocomplete for commands.

- **The "Now / Status / Current Radar" Widget (Low-Maintenance Evolution of `/now`):**
  - **The Reality:** A full `/now` page rots quickly because updating a portfolio every 30 days is unrealistic when busy with classes, jobs, and projects.
  - **The Low-Maintenance Solution:**
    - Instead of a standalone page with dates that get stale, make it a **sleek, compact "Live Status / Radar" ticker or badge** in the hero or footer:
      - 🟢 **Status Pill:** e.g. `Available for SWE & AI Safety Roles (Fall 2026)` / `Building in the Lab`.
      - **Focus Radar (3 Quick Lines):**
        - *Building:* Shipped extensions & agentic safety tools.
        - *Exploring:* Mechanistic interpretability & transformer activations.
        - *Reading:* [Current book/paper title].
    - **Why this works:** It takes 10 seconds to update in `master-profile.json` once every 6 months without looking like an abandoned blog post, or it can even be toggled on/off effortlessly!

---

## 🕹️ Easter Eggs & The Retro Mini-Game ("The Arcade Vault")
- **The Mini-Game Concept:**
  - An interactive, nostalgic retro mini-game tucked into the portfolio for visitors to stumble upon or unlock.
  - **Game Genre Candidates:**
    1. **"Alignment / Prompt Dodge" (Space Invaders / Asteroids / Flappy style):** You pilot an agent evading rogue tokens, hallucinations, and malicious prompt injections. High scores recorded locally!
    2. **"Cyber Snake / Context Window Snake":** Minimalist canvas snake where eating "clean data tokens" expands your context window without context overflow!
    3. **"Dino Runner / Server Outage Sprint":** Jump over bugs and broken builds with retro 8-bit jump sound effects.
- **How Visitors Discover / Unlock It:**
  - **The Classic Konami Code:** Typing `↑ ↑ ↓ ↓ ← → ← → B A` on the keyboard anywhere on the site triggers an arcade screen overlay with CRT scanlines!
  - **Hidden Arcade Coin:** Clicking a subtle retro coin or arcade cabinet icon in the footer/nav, or typing `game` in the Cyber mode terminal.
  - **Retro Aesthetics:** Pixelated typography, CRT phosphor glow shader, 8-bit sound effects (reacts to audio toggle).

## 💡 "Did We Forget Anything?" Checklist & High-Signal Inspiration
*(Review and cherry-pick what resonates)*

1. **Hackathons & Competitions (Early Years / Rapid Prototyping):**
   - *Status:* Include in archive / early-career sprint showcase!
   - *Why:* Even if you stopped after 2nd year, showing early hackathon wins/sprints demonstrates high shipping velocity, scrappy weekend building, and rapid prototyping chops.
2. **Interactive Resume Experience (`/resume`):**
   - **Interactive Document Viewer:** Visitors can view the resume directly in-browser with interactive hover states—hovering over a bullet point or project zooms in or expands a card showing tech details, architecture, or github links!
   - **Tailored PDF Exporter:** 1-click download matching the active lens (`SWE`, `AI Safety`, `Product`).
3. **Playful 404 Error Page:**
   - Fun lost-in-space/dimension de-sync screen with direct portal buttons to jump right into the retro arcade mini-games or return home!
4. **Power-User Keyboard Shortcuts:**
   - `Cmd / Ctrl + K`: Omni-Terminal / Command Palette
   - `M`: Quick Audio Mute / Unmute toggle
   - `T`: Quick Theme Hot-Swap (Editorial ↔ Cyber)
   - `Esc`: Close any active modal / drawer / game
5. **SEO, Meta Tags & Open Graph Previews (Crucial for Sharing):**
   - Custom social share cards (Twitter/LinkedIn OG images) for both Editorial & Cyber themes so when you drop your link in messages or LinkedIn posts, it shows a stunning rich preview.
6. **Print-Friendly Styles (`@media print`):**
   - If a recruiter hits `Ctrl + P` on `/resume`, it prints a flawless, clean, black-and-white 1-page paper resume with no web UI clutter.

---

## 📝 Raw Dump / Unsorted Ideas
*(Fire away anything you have in mind here!)*

---

---

## 🏛️ Direction v2 — Adarsh's decisions (Nov 2026)
*These override the "Direction v2: Studio & Rooms" decision doc further down where they differ.*
- **Setup screen stays, with two choices only:** **Simple → Monograph** (no sound) and **Advanced → Overdrive** (ambient music on by default). Links with `?mode=simple|advanced` skip it; other rooms never show it.
- Rooms: `/work/[slug]` Blueprint · `/writing` Press · `/photography` Darkroom · arcade as a Retro CRT modal · `/archive` + `/resume` with plain home styling.
- Shared room dock in every room (rooms + Simple/Advanced + music). `/lab` is parked (see Revisit later).

---

## ✅ Action Items & Execution Plan
*(To be broken down once ideas are set)*

### Done
- **Content data model (Nov 2026)** — `data/profile.ts` + `data/types.ts`, built from the master resume + Obsidian vault. Lens-tagged bullets, tiers 1–3. Updated by asking an agent to re-read the resume/vault (no sync script).
- **Setup gate + loader (v0, Nov 2026)** — `components/experience/`. Three settings (Aesthetic / Motion / Sound), per-world loaders, `?mode=&motion=&sound=` links, site hidden until the gate exits.

### Revisit later
- [ ] **`/lab` micro-tools (parked, don't forget).** SEO traffic magnets from the RogerHub section (grade calculator first). Field Notes theme. Pick up after the portfolio is done.
- [ ] **Fill content TODOs in `data/profile.ts`** (search `TODO`): per-lens headlines, status pill, third pillar, current reading/exploring, `public/resume.pdf`, store links for OpenGuesser + GiftSpark app, dates/stacks for Project Cassandra + SwiftSearch. Also fix "Anonymized" → "Analyzed" in the LaTeX resume's Policy Analysis bullet.
- [ ] **Redesign the setup gate + loader once the real Atelier & Overdrive designs exist.** The current look (paper/iris/moss for Atelier, black/acid-green/blue for Overdrive, Instrument Serif + Geist) is a placeholder chosen before the portfolio itself was designed. Its type, colours, motion and copy should be re-derived from the final world designs so the gate reads as the front door of *that* site.

---

## Direction v2: Studio & Rooms (Decision Document)

*Status: Proposed & Ready for Adarsh's Approval*  
*Architecture: "One Studio, Many Rooms"*  
*Context: Next.js 16 (App Router), React 19, TypeScript, Tailwind 4, GSAP 3.15 + Lenis, Three.js, Vercel.*

---

### 1. Final Room Map, URLs & Themes

Instead of disjointed disconnected pages or jarring theme clashes, the entire portfolio acts as **one cohesive architectural studio** with specialized, purposeful "rooms". Each room serves a distinct medium and purpose while sharing the same persistent global shell and underlying master profile data.

| Room Name | Route / URL | Core Theme & Aesthetic | Primary Purpose |
| :--- | :--- | :--- | :--- |
| **The Lobby / Atrium** | `/` (and `/?lens=...`) | **Overdrive** (Dark Kinetic, cyber glass, 3D chrome sculpture) with **Monograph** toggle as the light/zen editorial mode | The front door: high-impact intro, live status, flagship work corridor, lens filter, and role spotlights. |
| **The Blueprint Room** | `/work/[slug]` *(e.g. `/work/autotrade-v4`)* | **Blueprint** (Technical CAD cyan/blue, dark navy grid `#0a0e17`, live SVG architectural traces, metric callouts) | Deep-dive case studies for flagship engineering and AI safety systems. |
| **The Press / Reading Room** | `/writing` & `/concepts` | **Press** (Sage-tinted paper `#f2f4ef`, Fraunces serif editorial, ink borders, multi-platform badges) | Thought leadership, syndicated blog links (Substack, Hashnode, Medium, Dev.to), and Obsidian mental models/frameworks. |
| **The Darkroom** | `/photography` | **Darkroom** (Amber/safelight red `#120607`, film contact sheets, hanging drying lines, EXIF readout metadata) | Curated visual arts showcase. Restrained thumbnail contact sheets (no overwhelming full-bleed imagery) with high-res lightbox on click. |
| **The Archive & Ledger** | `/archive` & `/resume` | **Studio Ledger** (High-density, searchable table with Monograph/Overdrive styling + `@media print` 1-page paper styling) | Complete searchable repository of all 13 roles, 36 projects, awards, and certs. Interactive resume viewer with 1-click tailored PDF download. |
| **The Lab / Field Notes** *(Phase 6)* | `/lab` | **Experimental Workbench** (Clean developer utility UI) | Standalone high-utility micro-tools (RogerHub-style traffic magnets: token cost calculator, college grade calculator, prompt playground). |

---

### 2. The Persistent Shell & Shared Design Tokens

The shell remains active across all rooms, anchoring the experience so navigation feels continuous and grounded.

#### A. Shell Components
1. **Top Header / App Bar (Floating Island):**
   - **Identity:** Wordmark `ADARSH SETTY` + small mono glyph `AS·07`.
   - **Current Location Breadcrumb:** e.g., `Studio / Lobby`, `Studio / Blueprint / autotrade-v4`, `Studio / Press`.
   - **Live Status Pill:** `● Open to Internships (Summer/Fall 2026)` (compact, auto-synced from `profile.ts`).
   - **Controls Pill:**
     - Theme Toggle: `Overdrive (Dark)` ↔ `Monograph (Light)`.
     - Motion Toggle: `Cinematic (GSAP Parallax)` ↔ `Minimal (Fast)`.
     - Audio: `Mute / Sound On`.
   - **Command Palette Trigger:** `⌘K` pill (opens Omni-Terminal).
2. **Bottom Floating Dock / Footer:**
   - **Quick Room Links:** `Work`, `Writing`, `Photos`, `Archive`, `Resume`.
   - **Privacy-First Contact Action:** `[ Get in Touch ]` (opens the in-page dispatch modal).
   - **System Telemetry:** Local time in Atlanta (`EST`), current commit/build hash.
   - **Secret Coin / Konami Cue:** `[ 🪙 ]` micro-button for the retro arcade easter egg.

#### B. Shared Design Tokens
- **The Continuous Colour Thread — *Iris Violet* (`#7c66dc` / `#6366f1`):**
  - Runs through every room to ensure visual cohesion:
    - In **Overdrive:** Lights up interactive borders, active tabs, and laser scans.
    - In **Monograph:** Accents subtle paper rules and selection states.
    - In **Blueprint:** Serves as the active circuit accent against cyan CAD lines.
    - In **Press:** Colors high-signal pull-quotes and platform badges.
    - In **Darkroom:** Provides the subtle focus ring against dark red safelight backgrounds.
- **Typography Scale & Roles:**
  - *Editorial & Literary Display:* `Instrument Serif` (Monograph) & `Fraunces` (Press).
  - *Kinetic Headers & System Titles:* `Geist Sans` / `Space Grotesk` (Overdrive & Blueprint).
  - *Telemetry, Metadata, Code & EXIF:* `Geist Mono` / `JetBrains Mono` across **all** rooms.
  - *Body Copy:* High-legibility grotesque / system sans.
- **Spacing & Restraint Principles:**
  - 4px/8px baseline grid with standard container constraints (`max-w-6xl` desktop).
  - **Image Restraint Rule:** Visuals and screenshots are strictly framed within compact aspect ratio cards (16:10 or 4:3) with subtle matte borders. No giant jarring full-screen images that crowd out technical copy.

---

### 3. The Setup Gate: Simplify & Redefine

#### A. Why the Current Full-Screen Gate Needs Evolution
- **The Problem:** The current gate (`components/experience/Gate.tsx`) is a blocking modal overlay with a 0–100 progress counter. For a recruiter scanning 20 candidates an hour, a mandatory 3-second modal gate creates friction and risks immediate bounces.
- **The Decision:** **Evolve the gate from a blocking modal into a streamlined "Ambient Header Pill + Instant Smart Defaults"**.

#### B. How Defaults & Modes Map Cleanly
- **Default Load:** The site loads **instantly** into **Overdrive (Cinematic)** on desktop without holding the user hostage in a dialog.
- **Auto-Detection (Zero Friction):**
  - If the browser reports `prefers-reduced-motion` OR a low-power / mobile CPU is detected, it automatically boots into **Minimal Motion** and offers **Monograph (Light/Editorial)**.
- **Mapping Matrix:**
  - `Dark` + `Cinematic` → **Overdrive** (full kinetic parallax, 3D sculpture, deep depth).
  - `Light` + `Cinematic` → **Monograph** (warm paper `#f7f4ed`, floating layered editorial parallax).
  - `Minimal Motion` (either theme) → Strips heavy canvas loops, disables three.js animations, unlocks native momentum scrolling, and shows instant clean layouts.
- **Direct Query Parameter Access:** Recruiters and visitors can still be sent directly via links (e.g. `/?theme=monograph&motion=minimal&lens=swe`) bypassing all intro transitions.

---

### 4. Lobby Content & Section Architecture (The Front Door)

The Lobby (`/`) is trimmed to be punchy, fast, and recruiter-friendly. It cuts out fluff and places high-signal work within 1 scroll.

#### Section Sequence
1. **Hero Stage (Compact & Kinetic):**
   - Wordmark + Location (`Atlanta, GA / Georgia Tech`).
   - Punchline: Multi-hyphenate positioning — *Software Engineer × AI Safety Researcher × Product Builder*.
   - Three.js Chrome Sculpture (contained in a disciplined hero frame, not dominating the entire screen).
   - Live Status Badge + Primary CTAs: `[ Explore Flagships ↓ ]` and `[ Download CV ]`.
2. **The Sticky Persona Lens Bar:**
   - Tabs: `[ All ]` `[ 💻 Software Engineering ]` `[ 🛡️ AI Safety & Alignment ]` `[ 📈 Product & Systems ]`.
   - Activating a lens smoothly highlights relevant project bullets, re-sorts featured work, and updates the resume download link dynamically.
3. **The Work Corridor (Tier 1 Flagship Case Studies):**
   - 3–4 high-impact showcase cards (AutoTrade V4, SlatePath.ai, GiftSpark, World Cup Forecaster).
   - Compact technical anatomy: Architecture highlights, verified metrics, tech stack tags, and `[ View Blueprint → ]` links.
4. **The Experience Corridor (Tier 1 Roles):**
   - Curated flagship roles from `data/profile.ts` with the **[ 💻 Engineering Impact ] vs [ 📈 Product Impact ]** bullet toggle.
   - *Constraint Check:* Adarsh's submitted CoT/ICML workshop paper is **never featured here**; it remains low-key in the secondary profile data.
5. **The Shipped Products & Extensions Suite:**
   - Shipped Chrome Extensions and mobile apps with live metrics (e.g. Manifest V3 cart automation, Flutter Gemini app).
6. **The System Matrix & Archive Link (Tier 2 Projects):**
   - Dense, filterable 2-column grid of notable projects with live GitHub/demo links.
   - Prominent link to `/archive` for the full 36+ project catalog.
7. **The Studio Room Portals (Visual Wayfinding):**
   - Three elegant portal cards leading to:
     - 📰 **The Press:** Recent writing & Obsidian mental models.
     - 🎞️ **The Darkroom:** Curated 35mm / digital photography.
     - 📄 **The Ledger:** Full interactive resume & career archive.
8. **Contact & Dispatch (Server-Side Form):**
   - In-page message dispatch (powered by Next.js server actions / Resend). **Zero raw email exposure.**
   - 15-min coffee chat scheduling trigger + Social dock (GitHub, LinkedIn, X, Substack).

---

### 5. First Flagships for the Blueprint Room

The **Blueprint** room requires projects with genuine architectural depth, hardware/system integration, or mathematical rigor. Based on `data/profile.ts`, the initial rollout will be:

1. **AutoTrade V4 (First Priority — Already Drafted):**
   - *Why:* Pure autonomous systems engineering: sub-50ms execution latency, SQLite Write-Ahead Logging (WAL), live WebSocket data streaming, risk safety circuit-breakers.
   - *Blueprint Visuals:* Interactive animated SVG dataflow diagram showing price ingestion → strategy evaluator → risk engine → execution broker.
2. **SlatePath.ai (AI Systems & Team Leadership):**
   - *Why:* Led 7 engineers in a 30-person org; dual-flow RAG pipeline with Supabase (pgvector) and Gemini embeddings; FastAPI microservices with MediaPipe & Deepgram.
   - *Blueprint Visuals:* Architectural sequence diagram showing multimodal video/audio interview stream → transcription/landmark extraction → vector similarity matching.
3. **GiftSpark Automation & Mobile Suite:**
   - *Why:* Real B2B enterprise scale (~$10K initial revenue, 8 accounts); Chrome Extension Manifest V3 cart automation (90% time reduction); Flutter mobile launch with Gemini 2.5 Flash Live API.
   - *Blueprint Visuals:* Extension automation flow state machine and mobile voice-to-voice streaming pipeline.
4. **AI Alignment & Adversarial Red-Teaming Benchmark:**
   - *Why:* Positions Adarsh squarely in technical AI safety. Adversarial red-teaming of Qwen 2.5 1.5B, 15-case benchmark across GCG attacks bypassing RLHF safety constraints.
   - *Blueprint Visuals:* Attack vector taxonomy diagram and safety boundary evaluation curves.

---

### 6. Room-to-Room Transition Behaviour

Navigating between radically different aesthetic themes requires seamless transitions so the site feels deliberate rather than disjointed:

1. **The Shared Shell Stays Anchored:**
   - The header, wordmark, breadcrumbs, and floating pill do **not** unmount or flash. Only their text colors and background blurs cross-fade.
2. **The Iris Violet Accent Wipe / Cross-Fade:**
   - When moving between themes (e.g. Lobby Overdrive `#0c0c10` → Press Sage `#f2f4ef`):
     - A quick 250ms background color interpolation bridges the jump, anchored by the shared **Iris Violet** accent.
     - Page content utilizes Next.js App Router transitions with smooth GSAP opacity/translateY fade-in.
3. **Scroll & Physics Reset:**
   - Lenis smooth scroll position cleanly resets to top (`immediate: true`) without jarring momentum artifacts.
4. **Ambient Audio Cue (If Unmuted):**
   - Moving into *Press* triggers a soft paper-turn click.
   - Moving into *Darkroom* triggers a subtle camera shutter tick.
   - Moving into *Blueprint* triggers a high-frequency drafting pen tap.

---

### 7. Phased Build Order & Definitions of Done (DoD)

```mermaid
flowchart TD
    P1["Phase 1: Shell & Tokens"] --> P2["Phase 2: Refined Lobby & Dual Engine"]
    P2 --> P3["Phase 3: Blueprint Case Studies"]
    P3 --> P4["Phase 4: Press & Darkroom Rooms"]
    P4 --> P5["Phase 5: Archive & Interactive Resume"]
    P5 --> P6["Phase 6: Lab & Easter Eggs"]
```

#### Phase 1: Shared Studio Shell & Token Unification
- **Scope:** Build the unified shell layout (`components/studio/Shell.tsx`), floating island header, controls pill (theme/motion/sound), and breadcrumb routing.
- **Definition of Done (DoD):**
  - Shell renders persistently across `/`, `/directions/*`, `/work/*`, `/writing`, `/photography`.
  - Iris Violet token correctly declared and applied across CSS modules.
  - Controls pill successfully toggles `data-world` and `data-motion` on `document.documentElement` without hydration mismatch.

#### Phase 2: Refined Lobby & Dual Modes (Overdrive ↔ Monograph)
- **Scope:** Clean up `components/directions/Overdrive.tsx` into the primary `/` Lobby and wire `Monograph.tsx` as the 1-click light/editorial toggle. Integrate the sticky Lens Bar (`swe`, `safety`, `product`). Build the server-side contact form action.
- **Definition of Done (DoD):**
  - Homepage renders Overdrive with trimmed, fast section sequence.
  - Toggling light mode smoothly swaps to Monograph layout without reload.
  - Lens filter tabs instantly highlight relevant project bullets and re-rank work.
  - In-page contact form dispatches test message via server action with zero client-side email exposure.

#### Phase 3: Flagship Blueprint Case Studies (`/work/[slug]`)
- **Scope:** Turn `components/directions/Blueprint.tsx` into a dynamic template for `/work/[slug]`. Complete case studies for AutoTrade V4, SlatePath.ai, and GiftSpark.
- **Definition of Done (DoD):**
  - Dynamic routing works for `/work/autotrade-v4`, `/work/slatepath`, `/work/giftspark`.
  - SVG architectural diagrams draw smoothly on scroll via GSAP DrawSVG / ScrollTrigger.
  - Metrics and technical challenge callouts verified against `data/profile.ts` with zero invented stats.

#### Phase 4: The Press (Writing & Concepts) & The Darkroom (Photography)
- **Scope:** Productionize `Press.tsx` at `/writing` (syndication links + Obsidian mental models) and `Darkroom.tsx` at `/photography`.
- **Definition of Done (DoD):**
  - `/writing` lists multi-platform cards (Substack, Hashnode, Medium, Dev.to) + curated Obsidian concepts with topic filtering.
  - `/photography` renders restrained thumbnail contact sheets with EXIF overlays and an accessible full-screen image lightbox.

#### Phase 5: The Career Archive & Interactive Resume (`/archive`, `/resume`)
- **Scope:** Build the complete searchable/sortable database table of all 13 roles and 36 projects. Build `/resume` with interactive hover inspections and `@media print` 1-page paper styling.
- **Definition of Done (DoD):**
  - Search bar on `/archive` provides instant sub-10ms fuzzy filtering across all items and tags.
  - `/resume` displays interactive bullets with 1-click tailored PDF download matching active lens.
  - Browser print preview (`Ctrl+P`) renders a pixel-perfect, clean 1-page resume without website headers/footers.

#### Phase 6: The Lab & Easter Eggs (`/lab`, Mini-Games, 404)
- **Scope:** Implement the custom 404 page with arcade portals, Konami code listener, and the first RogerHub micro-tool in `/lab`.
- **Definition of Done (DoD):**
  - Typing `↑ ↑ ↓ ↓ ← → ← → B A` opens the retro CRT arcade modal.
  - Custom 404 page routes lost visitors back to the lobby or the arcade.
  - First micro-tool (Token Cost Calculator or Grade Calculator) live and interactive.

---

### 8. Open Questions for Adarsh

1. **Gate Evolution:** Do you approve evolving the blocking setup gate into an ambient, floating header pill with smart auto-detection, ensuring recruiters get an instant, zero-friction view of your work?
2. **First 3 Blueprint Flagships:** Does the trio of **AutoTrade V4**, **SlatePath.ai**, and **GiftSpark** feel like the strongest technical lineup to launch first in the Blueprint room?
3. **Live Status Pill Copy:** What exact text would you like on your status badge right now? (e.g. `"● Open to Summer/Fall 2026 SWE & AI Safety Roles"` vs `"● Building in the Lab"`).
4. **Photography Curation:** For the Darkroom, how many photos do you want to feature initially? (Recommendation: 12–16 high-impact shots arranged in clean 35mm contact strips).
5. **Obsidian Concepts Selection:** From your `30 - Concepts & Frameworks` vault, what are 2 or 3 specific mental models or concept notes you'd love to publish first in the Press room?

