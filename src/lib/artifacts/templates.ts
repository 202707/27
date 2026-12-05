// src/lib/artifacts/templates.ts
//
// Starter self-contained HTML templates conforming to HTML contracts
// for report (section-by-section), slides (1920x1080), carousel (4:5 social cards),
// and video (HyperFrames composition, CSS animations only).

import type { ArtifactType } from "~/lib/types";

export interface ArtifactTemplatePreset {
  id: string;
  type: ArtifactType;
  title: string;
  description: string;
  swatch: string;
  tag: string;
}

export const ARTIFACT_TEMPLATE_PRESETS: Record<ArtifactType, ArtifactTemplatePreset[]> = {
  report: [
    {
      id: "blank",
      type: "report",
      title: "Blank Report",
      description: "Clean full-width single section to start from scratch.",
      swatch: "linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%)",
      tag: "Blank",
    },
    {
      id: "exec-snapshot",
      type: "report",
      title: "Executive Business Snapshot",
      description: "Overview banner, 3 KPI metric cards, and summary breakdown table.",
      swatch: "linear-gradient(135deg, #6366f1 0%, #3b82f6 100%)",
      tag: "Popular",
    },
    {
      id: "dark-analytics",
      type: "report",
      title: "Dark Editorial Brief",
      description: "High-contrast slate webpage report with bold numbers and insights.",
      swatch: "linear-gradient(135deg, #09090b 0%, #1e293b 100%)",
      tag: "Minimal",
    },
  ],
  carousel: [
    {
      id: "blank",
      type: "carousel",
      title: "Blank Carousel",
      description: "Clean 4:5 portrait card deck ready for custom slides.",
      swatch: "linear-gradient(135deg, #1e293b 0%, #0f172a 100%)",
      tag: "Blank",
    },
    {
      id: "corporate-hook",
      type: "carousel",
      title: "LinkedIn Playbook (4:5)",
      description: "4-card hook, key insight, timeline milestones, and actionable CTA.",
      swatch: "linear-gradient(155deg, #0b1957 0%, #1035ac 100%)",
      tag: "Social",
    },
    {
      id: "editorial-ivory",
      type: "carousel",
      title: "Editorial Ivory Deck",
      description: "Warm light-mode minimalist cards with indigo highlights.",
      swatch: "linear-gradient(155deg, #f8f7f2 0%, #e7e5d8 100%)",
      tag: "Light",
    },
  ],
  slides: [
    {
      id: "blank",
      type: "slides",
      title: "Blank Presentation",
      description: "Single 1920×1080 dark canvas slide to build your own deck.",
      swatch: "linear-gradient(135deg, #09090b 0%, #18181b 100%)",
      tag: "Blank",
    },
    {
      id: "quarterly-review",
      type: "slides",
      title: "Quarterly Priorities Deck",
      description: "16:9 title slide + 3-pillar highlights layout with speaker notes.",
      swatch: "linear-gradient(135deg, #312e81 0%, #111827 100%)",
      tag: "Deck",
    },
    {
      id: "investor-light",
      type: "slides",
      title: "Clean Pitch Light",
      description: "Crisp white widescreen deck for stakeholder & investor reviews.",
      swatch: "linear-gradient(135deg, #ffffff 0%, #e0e7ff 100%)",
      tag: "Clean",
    },
  ],
  video: [
    {
      id: "sample-10s",
      type: "video",
      title: "10s Product Showcase",
      description: "Three-scene 1280×720 HD sample spanning 0s–10s across 4 tracks.",
      swatch: "linear-gradient(135deg, #4f46e5 0%, #0f172a 65%, #06b6d4 100%)",
      tag: "10s Sample",
    },
    {
      id: "launch-teaser",
      type: "video",
      title: "Product Launch Teaser",
      description: "5s radial indigo stage with staggered headline and subtitle motion.",
      swatch: "linear-gradient(135deg, #312e81 0%, #09090b 75%)",
      tag: "5s Motion",
    },
    {
      id: "blank",
      type: "video",
      title: "Blank Video",
      description: "Minimal 640×360 animated title composition.",
      swatch: "linear-gradient(135deg, #09090b 0%, #27272a 100%)",
      tag: "Blank",
    },
  ],
};

export function getStarterHtml(type: ArtifactType, name: string, templateId?: string): string {
  const safeName = name.trim() || "Untitled";
  const tpl = templateId || "";

  if (type === "carousel") {
    if (tpl === "blank") {
      return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${safeName}</title>
<style>
  :root {
    --slide-bg: #18181b;
    --slide-text: #fafafa;
    --slide-muted: #a1a1aa;
    --slide-accent: #6366f1;
  }
  * { box-sizing: border-box; }
  body { margin: 0; background: #0f172a; font-family: Inter, system-ui, -apple-system, sans-serif; color: var(--slide-text); }
  section.slide {
    width: 1080px; height: 1350px; padding: 88px 84px 72px;
    display: flex; flex-direction: column; justify-content: space-between;
    background: var(--slide-bg); position: relative; overflow: hidden;
  }
  h1 { font-size: 84px; line-height: 1.05; margin: 0 0 24px; font-weight: 800; }
  p { font-size: 38px; line-height: 1.4; color: var(--slide-muted); margin: 0; }
  .slide-signature { display: flex; align-items: center; gap: 18px; padding-top: 28px; border-top: 1px solid rgba(255,255,255,0.16); }
  .sig-avatar { width: 58px; height: 58px; border-radius: 50%; background: var(--slide-accent); color: #fff; font-weight: 800; font-size: 22px; display: flex; align-items: center; justify-content: center; }
  .sig-meta { display: flex; flex-direction: column; }
  .sig-name { font-size: 23px; font-weight: 700; }
  .sig-role { font-size: 19px; color: var(--slide-muted); }
</style>
</head>
<body>
  <section class="slide" data-section-title="Slide 1">
    <div><h1>${safeName}</h1><p>Double-click to start writing or ask AI to draft your carousel.</p></div>
    <footer class="slide-signature">
      <div class="sig-avatar">BK</div>
      <div class="sig-meta"><span class="sig-name">BusinessKit Studio</span><span class="sig-role">@businesskit</span></div>
    </footer>
    <aside class="notes">Cover slide notes.</aside>
  </section>
</body>
</html>`;
    }
    const isLight = tpl === "editorial-ivory";
    const bgCss = isLight
      ? "linear-gradient(155deg, #f8f7f2 0%, #edeadd 100%)"
      : "linear-gradient(155deg, #0b1957 0%, #1035ac 55%, #091d6a 100%)";
    const textCss = isLight ? "#141413" : "#f8fafc";
    const mutedCss = isLight ? "#57534e" : "rgba(226, 232, 240, 0.85)";
    const accentCss = isLight ? "#4f46e5" : "#60a5fa";
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${safeName}</title>
<style>
  :root {
    --slide-bg: ${bgCss};
    --slide-surface: rgba(255, 255, 255, 0.1);
    --slide-text: ${textCss};
    --slide-muted: ${mutedCss};
    --slide-accent: ${accentCss};
  }
  * { box-sizing: border-box; }
  body { margin: 0; background: #0f172a; font-family: Inter, system-ui, -apple-system, sans-serif; color: var(--slide-text); }
  section.slide {
    width: 1080px;
    height: 1350px;
    padding: 88px 84px 72px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    background: var(--slide-bg);
    position: relative;
    overflow: hidden;
  }
  .slide-pill {
    display: inline-block;
    align-self: flex-start;
    padding: 10px 22px;
    border-radius: 999px;
    border: 1px solid rgba(255,255,255,0.28);
    background: rgba(255,255,255,0.08);
    font-size: 20px;
    font-weight: 700;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--slide-muted);
    margin-bottom: 36px;
  }
  .slide-body {
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }
  h1 { font-size: 92px; line-height: 1.03; margin: 0 0 28px; font-weight: 800; letter-spacing: -0.03em; }
  h2 { font-size: 68px; line-height: 1.08; margin: 0 0 28px; font-weight: 800; letter-spacing: -0.025em; }
  p { font-size: 36px; line-height: 1.42; color: var(--slide-muted); margin: 0; }
  .callout {
    margin-top: 40px;
    padding: 32px 36px;
    border-left: 5px solid var(--slide-accent);
    background: var(--slide-surface);
    border-radius: 0 18px 18px 0;
    font-size: 34px;
    line-height: 1.4;
    font-style: italic;
  }
  .bars {
    display: flex;
    align-items: flex-end;
    gap: 36px;
    height: 400px;
    margin-top: 48px;
    padding: 36px 28px 0;
    border-bottom: 2px solid rgba(255,255,255,0.22);
  }
  .bar-col { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 14px; }
  .bar-val { font-size: 28px; font-weight: 700; color: #fff; }
  .bar-fill { width: 100%; border-radius: 14px 14px 0 0; background: linear-gradient(180deg, #93c5fd 0%, #3b82f6 100%); }
  .bar-lbl { font-size: 24px; color: var(--slide-muted); padding-bottom: 18px; }
  .checklist { display: flex; flex-direction: column; gap: 24px; margin-top: 28px; }
  .check-item {
    background: var(--slide-surface);
    border: 1px solid rgba(255,255,255,0.16);
    border-radius: 20px;
    padding: 28px 32px;
    font-size: 32px;
    font-weight: 600;
  }
  .slide-signature {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 14px;
    padding-top: 28px;
    border-top: 1px solid rgba(255,255,255,0.16);
    font-size: 24px;
    color: var(--slide-muted);
  }
  .sig-avatar {
    width: 44px;
    height: 44px;
    border-radius: 999px;
    background: rgba(255,255,255,0.2);
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 800;
    font-size: 20px;
    color: #fff;
  }
  .sig-meta { display: flex; flex-direction: column; text-align: left; }
  .sig-name { font-weight: 700; color: #fff; font-size: 22px; line-height: 1.2; }
  .sig-role { font-size: 18px; opacity: 0.78; }
</style>
</head>
<body>
  <section class="slide" data-section-title="Cover">
    <div class="slide-body" style="text-align:center; align-items:center;">
      <div class="slide-pill" style="align-self:center;">Playbook</div>
      <h1>${safeName}</h1>
      <p>The clearest breakdown you'll read this week.</p>
    </div>
    <footer class="slide-signature">
      <div class="sig-avatar">BK</div>
      <div class="sig-meta"><span class="sig-name">BusinessKit Studio</span><span class="sig-role">@businesskit</span></div>
    </footer>
    <aside class="notes">Slide 1 hook: short, high-contrast promise.</aside>
  </section>
  <section class="slide" data-section-title="Core insight">
    <div class="slide-body">
      <h2>The core principle</h2>
      <p>Most teams focus on surface tactics instead of repeatable systems that compound every week.</p>
      <div class="callout">"Small consistent wins outperform occasional big launches."</div>
    </div>
    <footer class="slide-signature">
      <div class="sig-avatar">BK</div>
      <div class="sig-meta"><span class="sig-name">BusinessKit Studio</span><span class="sig-role">@businesskit</span></div>
    </footer>
    <aside class="notes">Slide 2: define the core insight clearly.</aside>
  </section>
  <section class="slide" data-section-title="Growth chart">
    <div class="slide-body">
      <h2>What consistent execution looks like</h2>
      <div class="bars">
        <div class="bar-col"><span class="bar-val">1.0x</span><div class="bar-fill" style="height:95px;"></div><span class="bar-lbl">Month 1</span></div>
        <div class="bar-col"><span class="bar-val">2.4x</span><div class="bar-fill" style="height:200px;"></div><span class="bar-lbl">Month 6</span></div>
        <div class="bar-col"><span class="bar-val">4.8x</span><div class="bar-fill" style="height:330px;"></div><span class="bar-lbl">Month 12</span></div>
      </div>
    </div>
    <footer class="slide-signature">
      <div class="sig-avatar">BK</div>
      <div class="sig-meta"><span class="sig-name">BusinessKit Studio</span><span class="sig-role">@businesskit</span></div>
    </footer>
    <aside class="notes">Slide 3: visual proof point with 3 clear milestones.</aside>
  </section>
  <section class="slide" data-section-title="Takeaways">
    <div class="slide-body">
      <h2>Three steps to start</h2>
      <div class="checklist">
        <div class="check-item">1. Pick one high-leverage metric to track weekly</div>
        <div class="check-item">2. Standardize your repeatable workflow once</div>
        <div class="check-item">3. Automate follow-ups and review every Friday</div>
      </div>
    </div>
    <footer class="slide-signature">
      <div class="sig-avatar">BK</div>
      <div class="sig-meta"><span class="sig-name">BusinessKit Studio</span><span class="sig-role">@businesskit</span></div>
    </footer>
    <aside class="notes">Slide 4 CTA and actionable checklist.</aside>
  </section>
</body>
</html>`;
  }

  if (type === "slides") {
    if (tpl === "blank") {
      return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${safeName}</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; background: #09090b; color: #f8fafc; font-family: Inter, system-ui, sans-serif; }
  section.slide {
    width: 1920px; height: 1080px; padding: 96px 120px;
    display: flex; flex-direction: column; justify-content: center;
    background: #09090b; position: relative;
  }
  h1 { font-size: 92px; line-height: 1.06; margin: 0 0 24px; font-weight: 800; }
  p { font-size: 36px; line-height: 1.45; color: #a1a1aa; margin: 0; }
</style>
</head>
<body>
  <section class="slide" data-section-title="Slide 1">
    <h1>${safeName}</h1>
    <p>Double-click to edit or add more slides from the toolbar.</p>
    <aside class="notes">Slide 1 speaker notes.</aside>
  </section>
</body>
</html>`;
    }
    const isLight = tpl === "investor-light";
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${safeName}</title>
<style>
  :root {
    --slide-bg: ${isLight ? "linear-gradient(135deg, #ffffff 0%, #f1f5f9 100%)" : "linear-gradient(135deg, #09090b 0%, #111827 100%)"};
    --accent: ${isLight ? "#4f46e5" : "#818cf8"};
  }
  * { box-sizing: border-box; }
  body { margin: 0; background: ${isLight ? "#f8fafc" : "#09090b"}; color: ${isLight ? "#0f172a" : "#f8fafc"}; font-family: Inter, system-ui, sans-serif; }
  section.slide {
    width: 1920px;
    height: 1080px;
    padding: 96px 120px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    background: var(--slide-bg);
    position: relative;
  }
  .badge { font-size: 24px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--accent); font-weight: 700; margin-bottom: 24px; }
  h1 { font-size: 92px; line-height: 1.06; margin: 0 0 28px; font-weight: 800; }
  h2 { font-size: 64px; line-height: 1.12; margin: 0 0 24px; font-weight: 700; }
  p { font-size: 36px; line-height: 1.45; color: ${isLight ? "#475569" : "#cbd5e1"}; max-width: 1320px; margin: 0; }
  .cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 36px; margin-top: 48px; }
  .card { background: ${isLight ? "#ffffff" : "rgba(255,255,255,0.05)"}; border: 1px solid ${isLight ? "#e2e8f0" : "rgba(255,255,255,0.12)"}; border-radius: 24px; padding: 40px; }
  .card h3 { font-size: 32px; margin: 0 0 12px; color: ${isLight ? "#0f172a" : "#fff"}; }
  .card p { font-size: 24px; color: ${isLight ? "#64748b" : "#94a3b8"}; }
</style>
</head>
<body>
  <section class="slide" data-section-title="Title Slide">
    <div class="badge">Presentation</div>
    <h1>${safeName}</h1>
    <p>Edit this slide directly on the canvas or ask the AI agent to tailor the deck.</p>
    <aside class="notes">Welcome everyone. Introduce the core theme of ${safeName}.</aside>
  </section>
  <section class="slide" data-section-title="Key Highlights">
    <div class="badge">Key Highlights</div>
    <h2>Three Priorities This Quarter</h2>
    <div class="cards">
      <div class="card"><h3>Growth</h3><p>Expand acquisition channels and improve conversion velocity.</p></div>
      <div class="card"><h3>Retention</h3><p>Deepen customer engagement with faster onboarding.</p></div>
      <div class="card"><h3>Efficiency</h3><p>Automate repetitive workflows across teams.</p></div>
    </div>
    <aside class="notes">Walk through each pillar and highlight measurable milestones.</aside>
  </section>
</body>
</html>`;
  }

  if (type === "video") {
    if (tpl === "sample-10s") {
      return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${safeName}</title>
<style>
  :root {
    --vid-bg: #070812;
    --vid-surface: rgba(255, 255, 255, 0.06);
    --vid-text: #f8fafc;
    --vid-muted: #94a3b8;
    --vid-accent: #6366f1;
    --vid-accent-2: #06b6d4;
  }
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    width: 100%;
    height: 100%;
    background: var(--vid-bg);
    color: var(--vid-text);
    font-family: Inter, system-ui, -apple-system, sans-serif;
    overflow: hidden;
  }
  [data-composition-id] {
    position: relative;
    width: 1280px;
    height: 720px;
    background: var(--vid-bg);
    overflow: hidden;
  }
  .clip { position: absolute; }
  .scene-bg {
    inset: 0;
    width: 1280px;
    height: 720px;
  }
  .s1-bg {
    background: radial-gradient(circle at 22% 24%, rgba(99, 102, 241, 0.42) 0%, rgba(7, 8, 18, 0.96) 62%),
                linear-gradient(135deg, #090b1a 0%, #070812 100%);
  }
  .s2-bg {
    background: radial-gradient(circle at 78% 22%, rgba(6, 182, 212, 0.32) 0%, rgba(7, 8, 18, 0.96) 60%),
                linear-gradient(160deg, #0b1024 0%, #070812 100%);
  }
  .s3-bg {
    background: radial-gradient(circle at 50% 42%, rgba(99, 102, 241, 0.46) 0%, rgba(6, 182, 212, 0.16) 40%, #070812 75%);
  }
  .pill-badge {
    top: 156px;
    left: 96px;
    padding: 10px 22px;
    border-radius: 999px;
    background: rgba(99, 102, 241, 0.18);
    border: 1px solid rgba(129, 140, 248, 0.45);
    color: #c7d2fe;
    font-size: 16px;
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
  }
  .hero-title {
    top: 224px;
    left: 96px;
    right: 96px;
    font-size: 76px;
    font-weight: 800;
    line-height: 1.05;
    letter-spacing: -0.03em;
    color: var(--vid-text);
  }
  .hero-sub {
    top: 416px;
    left: 96px;
    right: 180px;
    font-size: 28px;
    line-height: 1.45;
    color: var(--vid-muted);
  }
  .s2-heading {
    top: 96px;
    left: 96px;
    right: 96px;
    font-size: 52px;
    font-weight: 800;
    letter-spacing: -0.025em;
    color: var(--vid-text);
  }
  .metrics-row {
    top: 230px;
    left: 96px;
    right: 96px;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 28px;
  }
  .metric-card {
    background: var(--vid-surface);
    border: 1px solid rgba(255, 255, 255, 0.12);
    border-radius: 24px;
    padding: 36px 32px;
  }
  .metric-val {
    font-size: 60px;
    font-weight: 800;
    color: var(--vid-accent-2);
    letter-spacing: -0.03em;
    margin-bottom: 10px;
  }
  .metric-lbl {
    font-size: 22px;
    font-weight: 600;
    color: var(--vid-text);
  }
  .metric-note {
    margin-top: 8px;
    font-size: 16px;
    color: var(--vid-muted);
  }
  .s2-footer {
    top: 560px;
    left: 96px;
    right: 96px;
    display: flex;
    align-items: center;
    gap: 16px;
    font-size: 20px;
    color: var(--vid-muted);
  }
  .accent-bar {
    width: 72px;
    height: 6px;
    border-radius: 999px;
    background: linear-gradient(90deg, var(--vid-accent), var(--vid-accent-2));
  }
  .s3-title {
    top: 204px;
    left: 120px;
    right: 120px;
    text-align: center;
    font-size: 72px;
    font-weight: 800;
    letter-spacing: -0.03em;
    color: var(--vid-text);
  }
  .s3-cta {
    top: 392px;
    left: 50%;
    transform: translateX(-50%);
    padding: 22px 46px;
    border-radius: 999px;
    background: linear-gradient(90deg, var(--vid-accent), var(--vid-accent-2));
    color: #ffffff;
    font-size: 26px;
    font-weight: 700;
    white-space: nowrap;
  }
  .s3-brand {
    top: 528px;
    left: 120px;
    right: 120px;
    text-align: center;
    font-size: 20px;
    letter-spacing: 0.04em;
    color: var(--vid-muted);
  }
</style>
</head>
<body>
  <div data-composition-id="main" data-duration="10" data-width="1280" data-height="720">
    <!-- Scene 1: Intro (0.0s - 3.5s) -->
    <div class="clip scene-bg s1-bg" data-start="0" data-duration="3.5" data-track-index="0"></div>
    <div class="clip pill-badge" data-start="0.2" data-duration="3.3" data-track-index="1">NEW RELEASE · 2026</div>
    <div class="clip hero-title" data-start="0.4" data-duration="3.1" data-track-index="2">${safeName}</div>
    <div class="clip hero-sub" data-start="0.7" data-duration="2.8" data-track-index="3">Ship faster, automate workflows, and publish across every channel.</div>

    <!-- Scene 2: Highlights (3.5s - 7.0s) -->
    <div class="clip scene-bg s2-bg" data-start="3.5" data-duration="3.5" data-track-index="0"></div>
    <div class="clip s2-heading" data-start="3.6" data-duration="3.4" data-track-index="1">Built for high-velocity teams</div>
    <div class="clip metrics-row" data-start="3.9" data-duration="3.1" data-track-index="2">
      <div class="metric-card">
        <div class="metric-val">10x</div>
        <div class="metric-lbl">Faster Launches</div>
        <div class="metric-note">From idea to shipped campaign</div>
      </div>
      <div class="metric-card">
        <div class="metric-val">99.9%</div>
        <div class="metric-lbl">Reliability</div>
        <div class="metric-note">Deterministic multi-track playback</div>
      </div>
      <div class="metric-card">
        <div class="metric-val">1-Click</div>
        <div class="metric-lbl">MP4 Export</div>
        <div class="metric-note">Ready for social and landing pages</div>
      </div>
    </div>
    <div class="clip s2-footer" data-start="4.1" data-duration="2.9" data-track-index="3">
      <span class="accent-bar"></span>
      <span>Powered by BusinessKit Artifacts Studio</span>
    </div>

    <!-- Scene 3: CTA Finale (7.0s - 10.0s) -->
    <div class="clip scene-bg s3-bg" data-start="7" data-duration="3" data-track-index="0"></div>
    <div class="clip s3-title" data-start="7.1" data-duration="2.9" data-track-index="1">Ready to launch today?</div>
    <div class="clip s3-cta" data-start="7.4" data-duration="2.6" data-track-index="2">Get Started Now -></div>
    <div class="clip s3-brand" data-start="7.6" data-duration="2.4" data-track-index="3">businesskit.ai · Artifacts Video</div>
  </div>
</body>
</html>`;
    }

    if (tpl === "launch-teaser") {
      return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${safeName}</title>
<style>
  :root {
    --vid-bg: #09090b;
    --vid-text: #ffffff;
    --vid-muted: #cbd5e1;
    --vid-accent: #6366f1;
  }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; width: 100%; height: 100%; background: var(--vid-bg); color: var(--vid-text); font-family: Inter, system-ui, sans-serif; overflow: hidden; }
  [data-composition-id] {
    position: relative;
    width: 1280px;
    height: 720px;
    background: radial-gradient(circle at 30% 25%, #312e81 0%, #09090b 75%);
    overflow: hidden;
  }
  .clip { position: absolute; left: 96px; right: 96px; }
  .title-clip { top: 210px; font-size: 72px; font-weight: 800; letter-spacing: -0.025em; }
  .subtitle-clip { top: 328px; font-size: 32px; color: var(--vid-muted); }
  .cta-clip { top: 440px; font-size: 24px; font-weight: 700; color: #a5b4fc; }
</style>
</head>
<body>
  <div data-composition-id="main" data-duration="5" data-width="1280" data-height="720">
    <div class="clip title-clip" data-start="0" data-duration="5" data-track-index="0">${safeName}</div>
    <div class="clip subtitle-clip" data-start="0.4" data-duration="4.6" data-track-index="1">Crafted with BusinessKit Artifacts</div>
    <div class="clip cta-clip" data-start="2.5" data-duration="2.5" data-track-index="2">Watch the full story -></div>
  </div>
</body>
</html>`;
    }

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${safeName}</title>
<style>
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; width: 100%; height: 100%; background: #09090b; color: #fff; font-family: Inter, system-ui, sans-serif; overflow: hidden; }
  [data-composition-id] {
    position: relative;
    width: 640px;
    height: 360px;
    background: radial-gradient(circle at 30% 25%, #312e81 0%, #09090b 75%);
    overflow: hidden;
  }
  .clip {
    position: absolute;
    left: 48px;
    right: 48px;
  }
  .title-clip {
    top: 112px;
    font-size: 40px;
    font-weight: 800;
    letter-spacing: -0.02em;
    animation: fadeSlideUp 0.8s ease-out both;
  }
  .subtitle-clip {
    top: 176px;
    font-size: 20px;
    color: #cbd5e1;
    animation: fadeSlideUp 0.9s 0.25s ease-out both;
  }
  @keyframes fadeSlideUp {
    from { opacity: 0; transform: translateY(18px); }
    to { opacity: 1; transform: translateY(0); }
  }
</style>
</head>
<body>
  <div data-composition-id="main" data-start="0" data-duration="2" data-width="640" data-height="360">
    <div class="clip title-clip" data-start="0" data-duration="2" data-track-index="0">${safeName}</div>
    <div class="clip subtitle-clip" data-start="0.3" data-duration="1.7" data-track-index="1">Crafted with BusinessKit Artifacts</div>
  </div>
</body>
</html>`;
  }

  if (tpl === "blank") {
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${safeName}</title>
<style>
  :root { --accent: #6366f1; --bg-page: #ffffff; --bg-card: #ffffff; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; width: 100%; min-height: 100%; background: var(--bg-page); color: #0f172a; font-family: Inter, system-ui, sans-serif; line-height: 1.6; }
  .report-shell { width: 100%; margin: 0; background: var(--bg-card); padding: 0; }
  .report-section { width: 100%; padding: 48px clamp(24px, 5vw, 56px); margin: 0; }
  h1 { font-size: 32px; margin: 0 0 12px; }
  p { font-size: 16px; color: #475569; margin: 0; }
</style>
</head>
<body>
  <main class="report-shell">
    <section class="report-section" data-section-title="Introduction">
      <h1>${safeName}</h1>
      <p>Start typing or ask AI to build out the sections of this report.</p>
    </section>
  </main>
</body>
</html>`;
  }

  const darkRep = tpl === "dark-analytics";
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${safeName}</title>
<style>
  :root {
    --accent: ${darkRep ? "#818cf8" : "#6366f1"};
    --bg-page: ${darkRep ? "#09090b" : "#ffffff"};
    --bg-card: ${darkRep ? "#09090b" : "#ffffff"};
  }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; width: 100%; min-height: 100%; background: var(--bg-page); color: ${darkRep ? "#f8fafc" : "#0f172a"}; font-family: Inter, system-ui, sans-serif; line-height: 1.6; }
  .report-shell { width: 100%; margin: 0; background: var(--bg-card); border: none; border-radius: 0; padding: 0; }
  .report-section { width: 100%; padding: 40px clamp(24px, 5vw, 56px); margin: 0; border-bottom: 1px solid ${darkRep ? "#27272a" : "#e2e8f0"}; border-radius: 0; }
  .report-section:last-child { border-bottom: none; }
  .eyebrow { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: var(--accent); margin-bottom: 8px; }
  h1 { font-size: 32px; margin: 0 0 12px; letter-spacing: -0.02em; }
  h2 { font-size: 20px; margin: 0 0 12px; }
  .lead { font-size: 16px; color: ${darkRep ? "#a1a1aa" : "#475569"}; margin: 0; }
  .kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 16px; }
  .kpi { border: 1px solid ${darkRep ? "#27272a" : "#e2e8f0"}; border-radius: 12px; padding: 18px; background: ${darkRep ? "#18181b" : "#f8fafc"}; }
  .kpi-label { font-size: 12px; color: ${darkRep ? "#a1a1aa" : "#64748b"}; text-transform: uppercase; letter-spacing: 0.04em; }
  .kpi-value { font-size: 26px; font-weight: 700; margin-top: 4px; color: ${darkRep ? "#fafafa" : "#0f172a"}; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 14px; }
  th, td { text-align: left; padding: 12px 10px; border-bottom: 1px solid ${darkRep ? "#27272a" : "#e2e8f0"}; }
  th { color: ${darkRep ? "#a1a1aa" : "#64748b"}; font-weight: 600; font-size: 12px; text-transform: uppercase; }
  @media print {
    body { background: #fff; padding: 0; }
    .report-shell { border: none; padding: 0; max-width: 100%; }
    .kpi, .report-section { break-inside: avoid; }
  }
</style>
</head>
<body>
  <main class="report-shell">
    <section class="report-section" data-section-title="Executive Overview">
      <div class="eyebrow">Business Report</div>
      <h1>${safeName}</h1>
      <p class="lead">Executive snapshot prepared inside BusinessKit Artifacts.</p>
    </section>
    <section class="report-section kpis" data-section-title="Key Metrics">
      <div class="kpi"><div class="kpi-label">Revenue</div><div class="kpi-value">$24,800</div></div>
      <div class="kpi"><div class="kpi-label">Orders</div><div class="kpi-value">148</div></div>
      <div class="kpi"><div class="kpi-label">Conversion</div><div class="kpi-value">4.2%</div></div>
    </section>
    <section class="report-section" data-section-title="Summary Breakdown">
      <h2>Summary Breakdown</h2>
      <table>
        <thead><tr><th>Segment</th><th>Metric</th><th>Status</th></tr></thead>
        <tbody>
          <tr><td>Direct Sales</td><td>$16,400</td><td>On Track</td></tr>
          <tr><td>Subscriptions</td><td>$8,400</td><td>Growing</td></tr>
        </tbody>
      </table>
    </section>
  </main>
</body>
</html>`;
}
