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

## ✅ Action Items & Execution Plan
*(To be broken down once ideas are set)*

### Done
- **Content data model (Nov 2026)** — `data/profile.ts` + `data/types.ts`, built from the master resume + Obsidian vault. Lens-tagged bullets, tiers 1–3. Updated by asking an agent to re-read the resume/vault (no sync script).
- **Setup gate + loader (v0, Nov 2026)** — `components/experience/`. Three settings (Aesthetic / Motion / Sound), per-world loaders, `?mode=&motion=&sound=` links, site hidden until the gate exits.

### Revisit later
- [ ] **Fill content TODOs in `data/profile.ts`** (search `TODO`): per-lens headlines, status pill, third pillar, current reading/exploring, `public/resume.pdf`, store links for OpenGuesser + GiftSpark app, dates/stacks for Project Cassandra + SwiftSearch. Also fix "Anonymized" → "Analyzed" in the LaTeX resume's Policy Analysis bullet.
- [ ] **Redesign the setup gate + loader once the real Atelier & Overdrive designs exist.** The current look (paper/iris/moss for Atelier, black/acid-green/blue for Overdrive, Instrument Serif + Geist) is a placeholder chosen before the portfolio itself was designed. Its type, colours, motion and copy should be re-derived from the final world designs so the gate reads as the front door of *that* site.
