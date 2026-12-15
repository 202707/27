export interface SkillDropFollowAction {
  platform: string;
  title: string;
  subtitle: string;
  url: string;
  actionLabel?: string;
}

export interface SkillDropDownloadItem {
  title: string;
  subtitle: string;
  url: string;
  variant?: "primary" | "secondary";
}

export interface SkillDropFileItem {
  name: string;
  description: string;
  url: string;
}

export interface SkillDropStepItem {
  text: string;
}

export interface SkillDropOptionalPackItem {
  title: string;
  subtitle: string;
  url: string;
}

export interface SkillDropItem {
  title: string;
  pinned?: "yes" | "no";
  badgeText: string;
  keywords: string;
  postUrl: string;
  previewEyebrow: string;
  previewImageUrl: string;
  thumbnailUrl?: string;
  previewCaption: string;
  description: string;
  downloads: SkillDropDownloadItem[];
  primaryDownloadTitle?: string;
  primaryDownloadSubtitle?: string;
  primaryDownloadUrl?: string;
  secondaryDownloadTitle?: string;
  secondaryDownloadSubtitle?: string;
  secondaryDownloadUrl?: string;
  insideHeading: string;
  files: SkillDropFileItem[];
  filesText?: string;
  howToHeading: string;
  howToSteps: SkillDropStepItem[];
  howToStepsText?: string;
  promptFilename: string;
  copyPromptButtonText: string;
  installPrompt: string;
  optionalPacksHeading?: string;
  optionalPacks?: SkillDropOptionalPackItem[];
}

export const SkillDropDefaultFollowActions: SkillDropFollowAction[] = [
  {
    platform: "x",
    title: "Follow @creator on X",
    subtitle: "So you catch the next drop",
    url: "https://x.com",
    actionLabel: "OPEN ↗",
  },
  {
    platform: "telegram",
    title: "Join the Telegram",
    subtitle: "Updates, fixes and new files land here first",
    url: "https://t.me",
    actionLabel: "OPEN ↗",
  },
];

export const SkillDropDefaultDrops: SkillDropItem[] = [
  {
    title: "The map explainer kit",
    pinned: "yes",
    badgeText: "FREE KIT",
    keywords: "map, explainer, map-explainer, canal, shortcut",
    postUrl: "",
    previewEyebrow: "WHAT IT MAKES",
    previewImageUrl: "",
    thumbnailUrl: "",
    previewCaption: "The world's shortcut",
    description:
      "Those viral map videos, made by Claude. A satellite map fills the screen, the camera whips between places, and glowing zones, routes, countries, emoji, big numbers and captions land on the words. Every frame is drawn by code: no video model, no editor, no stock footage, zero credits.",
    downloads: [
      {
        title: "Download map-explainer.zip",
        subtitle: "The skill + map engine + example film",
        url: "#download-kit",
        variant: "primary",
      },
    ],
    insideHeading: "WHAT'S INSIDE",
    files: [
      {
        name: "SKILL.md",
        description:
          "The workflow: research with sources, script, shot list, build, check its own frames, render. Plus every layer and camera setting",
        url: "#skill-md",
      },
      {
        name: "film.js",
        description:
          "The example film, \"This canal runs on rain\": 32 s, every layer type in use. The only file Claude writes for a new video",
        url: "#film-js",
      },
      {
        name: "engine.js",
        description:
          "Draws any frame from time alone: satellite map, crisp close-ups, glows, routes, flows, counters, captions",
        url: "#engine-js",
      },
      {
        name: "render.cjs",
        description:
          "Contact sheets for checking, single stills, and the final 1080×1920 MP4 (with voiceover if you add one)",
        url: "#render-cjs",
      },
    ],
    howToHeading: "HOW TO USE IT",
    howToSteps: [
      { text: "Download the zip" },
      { text: "Paste the install prompt into Claude Code" },
      { text: "Ask for a map explainer about any topic" },
    ],
    promptFilename: "install-prompt.txt",
    copyPromptButtonText: "Copy install prompt",
    installPrompt: `Set up the map-explainer skill from the zip I just downloaded (map-explainer.zip in my Downloads folder).

1. Unzip it and put the map-explainer folder in ~/.claude/skills/ (make that folder if it isn't there).
2. Check that ~/.claude/skills/map-explainer/SKILL.md exists.
3. Check for Node 18+, ffmpeg and Playwright with Chromium. List anything missing and ask me before installing it.
4. Render the example as a test: in assets/template run node render.cjs --stills 3,10,20,30 and show me the contact sheet.`,
    optionalPacksHeading: "Optional packs",
    optionalPacks: [
      {
        title: "Extra terrain & city pack",
        subtitle: "Optional, 123 MB",
        url: "#optional-terrain-pack",
      },
      {
        title: "Lite skill without engine",
        subtitle: "0.4 MB",
        url: "#lite-skill",
      },
      {
        title: "Engine only",
        subtitle: "For the lite skill, 98 MB",
        url: "#engine-only",
      },
    ],
  },
  {
    title: "The cinematic AI film skill",
    pinned: "no",
    badgeText: "FREE KIT",
    keywords: "film, cinema, cinematic, story, movie",
    postUrl: "",
    previewEyebrow: "WHAT IT MAKES",
    previewImageUrl: "",
    thumbnailUrl: "",
    previewCaption: "Photoreal short film",
    description:
      "Photoreal AI short films with a twist ending. Writes the micro story, shot list, cast sheet, and renders frames.",
    downloads: [
      {
        title: "Download cinematic-film.zip",
        subtitle: "Skill + shot prompts + audio guide",
        url: "#download-film",
        variant: "primary",
      },
    ],
    insideHeading: "WHAT'S INSIDE",
    files: [
      {
        name: "SKILL.md",
        description: "Story structure, camera framing, and consistent character sheets",
        url: "",
      },
      {
        name: "prompts/film-looks.txt",
        description: "35mm grading and lighting reference tokens",
        url: "",
      },
    ],
    howToHeading: "HOW TO USE IT",
    howToSteps: [
      { text: "Download the zip" },
      { text: "Run the install prompt in Claude Code" },
    ],
    promptFilename: "install-prompt.txt",
    copyPromptButtonText: "Copy install prompt",
    installPrompt: "Unzip cinematic-film.zip into ~/.claude/skills/cinematic-film and inspect SKILL.md.",
    optionalPacksHeading: "Optional packs",
    optionalPacks: [],
  },
];

export const SkillDropSectionSchema = [
  // Tab 1: Hero & Theme
  { name: "creatorName", label: "Name", type: "text", tab: "1. Hero & Theme", group: "Creator" },
  { name: "creatorHandle", label: "Handle", type: "text", tab: "1. Hero & Theme", group: "Creator" },
  { name: "creatorAvatarUrl", label: "Avatar", type: "image", tab: "1. Hero & Theme", group: "Creator" },
  { name: "topBadgeText", label: "Top Badge", type: "text", tab: "1. Hero & Theme", group: "Hero Copy" },
  { name: "title", label: "Headline", type: "text", tab: "1. Hero & Theme", group: "Hero Copy" },
  { name: "subtitle", label: "Subtitle", type: "textarea", tab: "1. Hero & Theme", group: "Hero Copy" },
  { name: "step1HelperText", label: "Helper Text", type: "textarea", tab: "1. Hero & Theme", group: "Hero Copy" },
  { name: "browseLabel", label: "Browse Divider", type: "text", tab: "1. Hero & Theme", group: "Hero Copy" },
  { name: "pinnedCtaLabel", label: "Pinned CTA", type: "text", tab: "1. Hero & Theme", group: "Hero Copy" },
  { name: "inputPlaceholder", label: "Placeholder", type: "text", tab: "1. Hero & Theme", group: "Controls & Tabs" },
  { name: "pasteButtonText", label: "Paste CTA", type: "text", tab: "1. Hero & Theme", group: "Controls & Tabs" },
  { name: "continueButtonText", label: "Continue CTA", type: "text", tab: "1. Hero & Theme", group: "Controls & Tabs" },
  { name: "step1TabLabel", label: "Step 1 Tab", type: "text", tab: "1. Hero & Theme", group: "Controls & Tabs" },
  { name: "step2TabLabel", label: "Step 2 Tab", type: "text", tab: "1. Hero & Theme", group: "Controls & Tabs" },
  { name: "footerNote", label: "Footer Note", type: "text", tab: "1. Hero & Theme", group: "Controls & Tabs" },
  {
    name: "showBuiltInBadge",
    label: "Built-in Badge",
    type: "select",
    tab: "1. Hero & Theme",
    group: "Controls & Tabs",
    options: ["yes", "no"],
  },
  { name: "bgColor", label: "Background", type: "color", tab: "1. Hero & Theme", group: "Appearance" },
  { name: "bgImageUrl", label: "Bg Image", type: "image", tab: "1. Hero & Theme", group: "Appearance" },
  { name: "bgOverlayColor", label: "Bg Overlay", type: "color", tab: "1. Hero & Theme", group: "Appearance" },
  { name: "cardBgColor", label: "Card Surface", type: "color", tab: "1. Hero & Theme", group: "Appearance" },
  { name: "titleColor", label: "Title Color", type: "color", tab: "1. Hero & Theme", group: "Appearance" },
  { name: "subtitleColor", label: "Muted Color", type: "color", tab: "1. Hero & Theme", group: "Appearance" },
  { name: "accentColor", label: "Accent", type: "color", tab: "1. Hero & Theme", group: "Appearance" },
  { name: "buttonBgColor", label: "Button Fill", type: "color", tab: "1. Hero & Theme", group: "Appearance" },
  { name: "buttonTextColor", label: "Button Text", type: "color", tab: "1. Hero & Theme", group: "Appearance" },

  // Tab 2: Follow Gate
  { name: "step2PromptPrefix", label: "Prefix", type: "text", tab: "2. Follow Gate", group: "Gate Prompt" },
  { name: "step2PromptSuffix", label: "Suffix", type: "text", tab: "2. Follow Gate", group: "Gate Prompt" },
  { name: "unlockButtonText", label: "Unlock CTA", type: "text", tab: "2. Follow Gate", group: "Gate Prompt" },
  {
    name: "collectEmail",
    label: "Email Gate",
    type: "select",
    tab: "2. Follow Gate",
    group: "Email Capture",
    options: ["required", "optional", "off"],
  },
  { name: "emailLabel", label: "Email Label", type: "text", tab: "2. Follow Gate", group: "Email Capture" },
  { name: "emailPlaceholder", label: "Placeholder", type: "text", tab: "2. Follow Gate", group: "Email Capture" },
  {
    name: "followActions",
    label: "Follow Actions",
    type: "array",
    addLabel: "+ Add Action",
    tab: "2. Follow Gate",
    group: "Actions",
    fields: [
      {
        name: "platform",
        label: "Platform",
        type: "select",
        options: [
          "x",
          "linkedin",
          "telegram",
          "youtube",
          "github",
          "discord",
          "instagram",
          "newsletter",
          "link",
        ],
      },
      { name: "title", label: "Title", type: "text" },
      { name: "subtitle", label: "Subtitle", type: "text" },
      { name: "url", label: "URL", type: "text" },
      { name: "actionLabel", label: "Right Label", type: "text" },
    ],
  },

  // Tab 3: Drops & Files
  {
    name: "drops",
    label: "Drops & Files",
    type: "array",
    addLabel: "+ Add Drop",
    tab: "3. Drops & Files",
    fields: [
      // Drop Sub-tab 1: Overview
      { name: "title", label: "Title", type: "text", tab: "Overview" },
      { name: "pinned", label: "Pinned", type: "select", options: ["no", "yes"], tab: "Overview" },
      { name: "badgeText", label: "Top Badge", type: "text", tab: "Overview" },
      { name: "keywords", label: "Keywords", type: "text", tab: "Overview" },
      { name: "postUrl", label: "Post URL", type: "text", placeholder: "Post URL to match (X, LinkedIn, Instagram)", tab: "Overview" },
      { name: "previewEyebrow", label: "Eyebrow", type: "text", tab: "Overview" },
      { name: "previewImageUrl", label: "Preview (Image / Video / YT)", type: "image", tab: "Overview" },
      { name: "thumbnailUrl", label: "Thumbnail / Ft Image", type: "image", tab: "Overview" },
      { name: "previewCaption", label: "Caption", type: "text", tab: "Overview" },
      { name: "description", label: "Description", type: "textarea", tab: "Overview" },

      // Drop Sub-tab 2: Downloads
      {
        name: "downloads",
        label: "Downloads",
        type: "array",
        addLabel: "+ Add Download",
        tab: "Downloads",
        group: "Download Buttons",
        fields: [
          { name: "title", label: "Title", type: "text" },
          { name: "subtitle", label: "Subtitle", type: "text" },
          { name: "url", label: "URL", type: "text" },
          {
            name: "variant",
            label: "Style",
            type: "select",
            options: ["primary", "secondary"],
          },
        ],
      },
      { name: "optionalPacksHeading", label: "Packs Title", type: "text", tab: "Downloads", group: "Optional Packs" },
      {
        name: "optionalPacks",
        label: "Optional Packs",
        type: "array",
        addLabel: "+ Add Pack",
        tab: "Downloads",
        group: "Optional Packs",
        fields: [
          { name: "title", label: "Title", type: "text" },
          { name: "subtitle", label: "Size / Sub", type: "text" },
          { name: "url", label: "URL", type: "text" },
        ],
      },

      // Drop Sub-tab 3: Files & Setup
      { name: "insideHeading", label: "Files Heading", type: "text", tab: "Files & Setup", group: "What's Inside" },
      {
        name: "files",
        label: "Included Files",
        type: "array",
        addLabel: "+ Add File",
        tab: "Files & Setup",
        group: "What's Inside",
        fields: [
          { name: "name", label: "Filename", type: "text" },
          { name: "description", label: "Description", type: "textarea" },
          { name: "url", label: "URL", type: "text" },
        ],
      },
      { name: "howToHeading", label: "Steps Heading", type: "text", tab: "Files & Setup", group: "How To Use" },
      {
        name: "howToSteps",
        label: "Steps",
        type: "array",
        addLabel: "+ Add Step",
        tab: "Files & Setup",
        group: "How To Use",
        fields: [
          { name: "text", label: "Step", type: "text" },
        ],
      },
      { name: "promptFilename", label: "Filename", type: "text", tab: "Files & Setup", group: "Install Prompt" },
      { name: "copyPromptButtonText", label: "Copy CTA", type: "text", tab: "Files & Setup", group: "Install Prompt" },
      { name: "installPrompt", label: "Prompt Text", type: "textarea", tab: "Files & Setup", group: "Install Prompt" },
    ],
  },
];

export const SkillDropSectionDefaultData = {
  creatorName: "creator",
  creatorHandle: "@creator",
  creatorAvatarUrl: "",
  topBadgeText: "FREE DROPS",
  title: "Which skill do you want?",
  titleColor: "var(--text-primary)",
  subtitle:
    "Paste the link to my X post, or type the keyword from it, to unlock its exact skill file, prompts, and setup.",
  subtitleColor: "var(--text-secondary)",
  step1TabLabel: "1. Link or keyword",
  step2TabLabel: "2. Follow",
  step1HelperText:
    "On my X, LinkedIn, or Instagram post, copy the post link and paste it here, or just type the keyword from the post.",
  browseLabel: "Or browse all free drops",
  pinnedCtaLabel: "Open drop →",
  inputPlaceholder: "Post URL to match or keyword (e.g. map)",
  pasteButtonText: "Paste",
  continueButtonText: "Continue →",
  step2PromptPrefix: "Found it:",
  step2PromptSuffix: "One last thing, then the files are yours:",
  unlockButtonText: "Unlock →",
  collectEmail: "required",
  emailLabel: "Your email",
  emailPlaceholder: "you@example.com",
  showBuiltInBadge: "yes",
  footerNote: "Works for any @creator post or keyword drop.",
  bgColor: "var(--surface-1)",
  bgImageUrl: "",
  bgOverlayColor: "rgba(0, 0, 0, 0.35)",
  cardBgColor: "var(--surface-2)",
  accentColor: "var(--button-primary-bg)",
  buttonBgColor: "var(--button-primary-bg)",
  buttonTextColor: "var(--button-primary-text)",
  followActions: SkillDropDefaultFollowActions,
  drops: SkillDropDefaultDrops,
};

export const normalizeHandle = (raw?: string): string => {
  const cleaned = (raw || "creator").trim().replace(/^@+/, "");
  return cleaned || "creator";
};

export const normalizePostUrl = (raw?: string): string => {
  if (!raw || typeof raw !== "string") return "";
  return raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .split("#")[0]
    .split("?")[0]
    .replace(/\/+$/, "");
};

export const extractXPostInfo = (
  input: string
): { isXUrl: boolean; isSocialUrl: boolean; author?: string; statusId?: string } => {
  const trimmed = input.trim();
  const xMatch = trimmed.match(
    /(?:https?:\/\/)?(?:www\.)?(?:x\.com|twitter\.com)\/([A-Za-z0-9_]{1,30})(?:\/status\/(\d+))?/i
  );
  if (xMatch) {
    return {
      isXUrl: true,
      isSocialUrl: true,
      author: xMatch[1],
      statusId: xMatch[2],
    };
  }
  const otherSocialMatch =
    /(?:https?:\/\/)?(?:www\.)?(?:linkedin\.com|lnkd\.in|instagram\.com|instagr\.am|threads\.net|bsky\.app|youtube\.com|youtu\.be)\//i.test(
      trimmed
    ) || /^https?:\/\//i.test(trimmed);
  return { isXUrl: false, isSocialUrl: otherSocialMatch };
};

export const getYouTubeEmbedId = (raw?: string): string | null => {
  if (!raw || typeof raw !== "string") return null;
  const s = raw.trim();
  const m = s.match(
    /(?:youtube\.com\/(?:watch\?(?:[^#&\s]*&)*v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i
  );
  return m ? m[1] : null;
};

export const isDirectVideoUrl = (raw?: string): boolean => {
  if (!raw || typeof raw !== "string") return false;
  const s = raw.trim();
  if (/^data:video\//i.test(s)) return true;
  const clean = s.split("#")[0].split("?")[0].toLowerCase();
  return /\.(mp4|webm|mov|m4v|ogv|ogg)$/.test(clean);
};

export const parseDownloadsList = (drop: any): SkillDropDownloadItem[] => {
  if (Array.isArray(drop?.downloads)) {
    return drop.downloads
      .filter((dl: any) => dl && (String(dl.title || "").trim() || String(dl.url || "").trim()))
      .map((dl: any, idx: number) => ({
        title: dl?.title || `Download ${idx + 1}`,
        subtitle: dl?.subtitle || "",
        url: dl?.url || "#",
        variant:
          dl?.variant === "secondary" || (dl?.variant !== "primary" && idx > 0)
            ? "secondary"
            : "primary",
      }));
  }
  const legacy: SkillDropDownloadItem[] = [];
  if (drop?.primaryDownloadTitle) {
    legacy.push({
      title: drop.primaryDownloadTitle,
      subtitle: drop.primaryDownloadSubtitle || "",
      url: drop.primaryDownloadUrl || "#",
      variant: "primary",
    });
  }
  if (drop?.secondaryDownloadTitle) {
    legacy.push({
      title: drop.secondaryDownloadTitle,
      subtitle: drop.secondaryDownloadSubtitle || "",
      url: drop.secondaryDownloadUrl || "#",
      variant: "secondary",
    });
  }
  return legacy;
};

export const parseFilesList = (drop: any): SkillDropFileItem[] => {
  if (Array.isArray(drop?.files)) {
    return drop.files.map((f: any) => ({
      name: f?.name || "",
      description: f?.description || "",
      url: typeof f?.url === "string" ? f.url.trim() : "",
    }));
  }
  if (typeof drop?.filesText === "string" && drop.filesText.trim()) {
    return drop.filesText
      .split(/\r?\n/)
      .map((line: string) => line.trim())
      .filter(Boolean)
      .map((line: string) => {
        const parts = line.split("|").map((p) => p.trim());
        return {
          name: parts[0] || "file",
          description: parts[1] || "",
          url: parts[2] || "",
        };
      });
  }
  return [];
};

export const parseHowToSteps = (drop: any): string[] => {
  if (Array.isArray(drop?.howToSteps)) {
    return drop.howToSteps
      .map((s: any) => (typeof s === "string" ? s : String(s?.text || "")).trim())
      .filter(Boolean);
  }
  if (typeof drop?.howToStepsText === "string" && drop.howToStepsText.trim()) {
    return drop.howToStepsText
      .split(/\r?\n/)
      .map((line: string) => line.replace(/^\d+[.)]\s*/, "").trim())
      .filter(Boolean);
  }
  return [];
};

export const matchDrop = (
  rawInput: string,
  drops: SkillDropItem[],
  creatorHandle: string
): { matchedIndex: number; error: string } => {
  const query = rawInput.trim();
  const cleanHandle = normalizeHandle(creatorHandle);

  if (!query) {
    return {
      matchedIndex: -1,
      error: `Paste the post URL to match, or type a keyword from it.`,
    };
  }

  if (!drops.length) {
    return { matchedIndex: -1, error: "No drops configured yet." };
  }

  const normQuery = normalizePostUrl(query);
  if (normQuery) {
    const directUrlIdx = drops.findIndex((d) => {
      const normDropUrl = normalizePostUrl(d.postUrl);
      return (
        normDropUrl.length > 0 &&
        (normQuery === normDropUrl ||
          normQuery.includes(normDropUrl) ||
          normDropUrl.includes(normQuery))
      );
    });
    if (directUrlIdx !== -1) return { matchedIndex: directUrlIdx, error: "" };
  }

  const xInfo = extractXPostInfo(query);
  if (xInfo.isXUrl && xInfo.author) {
    if (xInfo.author.toLowerCase() !== cleanHandle.toLowerCase()) {
      return {
        matchedIndex: -1,
        error: `That post is from @${xInfo.author}. Paste the link to my @${cleanHandle} post.`,
      };
    }

    if (xInfo.statusId) {
      const exactIdx = drops.findIndex(
        (d) =>
          (d.postUrl && d.postUrl.includes(xInfo.statusId!)) ||
          (d.postUrl && d.postUrl.toLowerCase() === query.toLowerCase())
      );
      if (exactIdx !== -1) return { matchedIndex: exactIdx, error: "" };
    }

    const lowerQuery = query.toLowerCase();
    const kwUrlIdx = drops.findIndex((d) =>
      (d.keywords || "")
        .split(",")
        .map((k) => k.trim().toLowerCase())
        .filter(Boolean)
        .some((k) => lowerQuery.includes(k))
    );
    if (kwUrlIdx !== -1) return { matchedIndex: kwUrlIdx, error: "" };

    return { matchedIndex: 0, error: "" };
  }

  if (xInfo.isSocialUrl) {
    const lowerQuery = query.toLowerCase();
    const kwUrlIdx = drops.findIndex((d) =>
      (d.keywords || "")
        .split(",")
        .map((k) => k.trim().toLowerCase())
        .filter(Boolean)
        .some((k) => lowerQuery.includes(k))
    );
    if (kwUrlIdx !== -1) return { matchedIndex: kwUrlIdx, error: "" };

    if (drops.length === 1 && !normalizePostUrl(drops[0]?.postUrl)) {
      return { matchedIndex: 0, error: "" };
    }

    const hintKw2 =
      (drops[0]?.keywords || "")
        .split(",")
        .map((k) => k.trim())
        .find(Boolean) || "map";
    return {
      matchedIndex: -1,
      error: `That post URL didn't match a configured drop. Check the post link or try keyword "${hintKw2}".`,
    };
  }

  const lower = query.toLowerCase();
  const keywordIdx = drops.findIndex((d) => {
    const kws = (d.keywords || "")
      .split(",")
      .map((k) => k.trim().toLowerCase())
      .filter(Boolean);
    const titleLower = (d.title || "").toLowerCase();
    return (
      kws.some((k) => lower === k || lower.includes(k) || k.includes(lower)) ||
      (titleLower && titleLower.includes(lower))
    );
  });

  if (keywordIdx !== -1) {
    return { matchedIndex: keywordIdx, error: "" };
  }

  const hintKw =
    (drops[0]?.keywords || "")
      .split(",")
      .map((k) => k.trim())
      .find(Boolean) || "map";

  return {
    matchedIndex: -1,
    error: `No drop matched "${query}". Paste my @${cleanHandle} post link or try "${hintKw}".`,
  };
};

export const getFollowButtonLabel = (platform?: string): string => {
  const key = (platform || "x").toLowerCase();
  switch (key) {
    case "x":
    case "twitter":
      return "Follow on";
    case "linkedin":
      return "Follow on LinkedIn";
    case "telegram":
      return "Join Telegram";
    case "youtube":
      return "Subscribe on YouTube";
    case "github":
      return "Follow on GitHub";
    case "discord":
      return "Join Discord";
    case "instagram":
      return "Follow on Instagram";
    case "newsletter":
      return "Subscribe";
    default:
      return "Follow";
  }
};
