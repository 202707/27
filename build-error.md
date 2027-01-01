Last login: Fri Jan  1 13:13:07 on ttys000
2.o@2Os-MacBook-Air-2 ~ % turso db create po-verify-clone --from-db libsql://alexharmozi-greyscover.aws-us-east-1.turso.io
export TURSO_TEST_URL="$(turso db show po-verify-clone --url)"
export TURSO_TEST_TOKEN="**************"
cd src-tauri && cargo test --test po_desk_turso -- --ignored --nocapture
You are not logged in, please login with turso auth login before running other commands.
cd: no such file or directory: src-tauri
2.o@2Os-MacBook-Air-2 ~ % turso auth login
turso db create po-verify-clone --from-db libsql://alexharmozi-greyscover.aws-us-east-1.turso.io
export TURSO_TEST_URL="$(turso db show po-verify-clone --url)"
export TURSO_TEST_TOKEN="eyJhbGciOiJFZERTQSIsInR5cCI6IkpXVCJ9.eyJpYXQiOjE3NTk1MTg1OTksImlkIjoiZWY3M2ViZmUtYTM0NS00NDhjLWE0YzItMzZmMWJmYTAzYzgxIiwicmlkIjoiOTRiZjE1OWEtNDVlZi00Y2RjLTk0Y2EtODFmNjk5NTk1YmU1In0.Ahq7nnpGSdqj6fXCmUXSK3dd5fSdZlZ3vVomzwdfN62jlQKE5zKwft9VtYpgXEpS8RaKpM5Rug6ADs8dQzJEBw
"
cd src-tauri && cargo test --test po_desk_turso -- --ignored --nocapture
Opening your browser at:
<https://api.turso.tech?port=56595&redirect=true&state=QxvfKDCbaMWF96HCuVtfwErZKsnePHZJ&type=cli>
Waiting for authentication...
✔  Success! Logged in as greyscover
Updating to the latest version
==> Updating Homebrew...
Updated 2 taps (homebrew/core and homebrew/cask).
==> New Formulae
acryl: Build agentic apps from plugins: ACRYL Control Center and its launcher
ada: Headless agent for terminals, editors and CI
agrum: C++ Library for Probabilistic Graphical Models
alloydb-auth-proxy: Utility for connecting securely to your AlloyDB instances
anicraft-cli: Headless AniCraft CLI and MCP server to inspect, render and export animations
arti: Implementation of Tor in Rust
ast-bro: Fast AST-based code navigation, search, rewrite, and log squeezing
cadcraft-cli: Headless CADCraft CLI and MCP server to inspect, convert and script drawings
cgreen: Modern, readable & portable unit testing & mocking for C and C++
claude-carbon: Estimate the carbon footprint of Claude Code sessions
cli-printing-press: Generate Go CLIs and MCP servers from OpenAPI specs and API docs
cloudflare-cli: Official CLI for the Cloudflare API and developer platform
craft-anything-cli: Headless Craft Anything CLI and MCP server for reverse engineering apps
cve-lite-cli: Vulnerability scanner for JavaScript and TypeScript dependencies
darkline-cli: Command-line tools for PDFs
darnit: MCP server and CLI for declarative compliance auditing of software projects
deckcraft-cli: Headless DeckCraft CLI and MCP server to convert and script presentations
dnsweaver: Automatic DNS records for containers, VMs and clusters
dogwood: Check, format, and replay Dogwood policies
effectcraft-cli: Headless EffectCraft motion graphics renderer and scripting tool, with MCP
ejson: Small library to manage encrypted secrets using asymmetric encryption
f5c: Methylation calling and event alignment for nanopore sequencing data
figcraft-cli: Headless FigCraft design tool to inspect, export and script files, with MCP
fud-ai: Calorie tracker for your browser and terminal, with your own AI
glab-tui: Terminal user interface for GitLab and GitHub
google-colab-cli: Command-line interface for Google Colab
hisat2: Graph-based alignment to a population of genomes
ikea-availability-checker: Check availability of IKEA products in stores and countries
kafkactl-gcp-plugin: GCP Plugin for kafkactl
kanzo: Self-hosted kanban board and MCP server for coding agents
ku: Keyboard-driven Kubernetes terminal interface
kuna: Agent-first decompiler for analyzing native binaries
leaker: Passive leak enumeration tool
levelrail: Command-line client for the Levelrail self-hosted deployment platform
libblkid: Block device identification library
libcangjie: Library implementing the Cangjie input method
libgit2@1.9: C library of Git core methods that is re-entrant and linkable
libglvnd: GL Vendor-Neutral Dispatch library
libkrun@1: Dynamic library providing KVM-based process isolation capabilities
libkrunfw@5: Dynamic library bundling the guest payload consumed by libkrun
libuuid: Universally unique id library
lux-cli: Luxurious package manager for Lua and Luau
maas-client: Command-line client for Canonical MAAS
macpow: Real-time power consumption monitor for Apple Silicon Macs
materialcraft-cli: Headless MaterialCraft CLI and MCP server to cook, export and render materials
mddog: GitHub-style terminal Markdown viewer with big headings, diagrams, and math
mitos: Fast and minimal text editor
multiqc: Aggregate bioinformatics analysis results across many samples into one report
nless: TUI pager for exploring and analyzing tabular data
plumesign: Code signing and Mach-O inspection tool for iOS apps
purple: Terminal SSH manager and SSH config editor
pydantic-ai-pax: Capability-aware terminal client for Pydantic AI agents
pynitrokey: Python client for Nitrokey devices
pyperf: Toolkit to run Python benchmarks
python-sbom: SBOMs for Python distributions: write PEP 770 CycloneDX SBOMs into wheels
rclip: Local, offline image search for the terminal
revdiff: TUI for reviewing diffs, files, and documents with inline annotations
ruby@4.0: Powerful, clean, object-oriented scripting language
rungvx: Run unmodified Linux containers and ELF64 binaries in an unprivileged process
runyte: Terminal workspace built around a modal text editor
rustfs-cli: S3-compatible command-line client written in Rust
sculta: Headless 3D modelling engine and MCP server for AI agents
serde-generate: Tool to generate (de)serialization code in multiple languages
seven-kingdoms-ambition: Real-time strategy game, based on 7K:AA by Trevor Chan of Enlight Software
sleepytoken: Schedule overnight tasks for AI coding agents
songrec: Open-source, cross-platform Shazam client with a GUI
soundcraft-cli: Headless SoundCraft CLI and MCP server to edit, convert and bounce audio
stronghold: Securely configure your Mac from the terminal
svt-av2: AV2 encoder
taxonkit: NCBI taxonomy toolkit
terrahour: World clock for the terminal with a day and night map and a 24-hour timeline
textql: Execute SQL against structured text like CSV or TSV
texturecraft-cli: Headless TextureCraft CLI and MCP server to build, bake and export textures
tgv: Terminal genome browser with vim-like motions
tokedex: Administrative CLI for self-hosted Tokedex LLM gateways
trimmomatic: Flexible read trimming tool for Illumina NGS data
trinity: RNA-Seq de novo transcriptome assembler
verdict: Compute quality functions of 2 and 3-dimensional regions
vtracer-cli: Convert raster images to vector graphics
workerd: JavaScript and WebAssembly runtime for Cloudflare Workers
xnec2c: Multi-threaded EM tool based on NEC2 to model antenna radiation patterns
zensical: Modern static site generator by the Material for MkDocs team
==> New Casks
anicraft: 2D animation editor
asyar: Extensible launcher and productivity toolbox
atomic-chat: Chat client and local inference server for large language models
auracle-x: Control iConnectivity Audio Devices
autoclip: Create video highlights and compilations with AI
avec: Email client for Gmail
backglow: Menu bar app to control the glowing logo on the MacBook Pro
bambusuite: Software for laser cutting, blade cutting and pen drawing
betterwispr: Voice dictation and meeting notes
bibigpt: AI video and audio summariser
bloopemail: Email client
capy: Desktop app for coding agents
capybar: Menu bar manager
casement-home: Remote desktop server for Casement clients
chatcut: Video editor controlled through chat
chatterfly: AI voice input assistant
claude-duet: Anthropic's AI agent desktop app
cloudroom: Cloud sandboxes for coding agents
cmdr: Two-pane file manager
cra: Chromium-based web browser
craft-anything: Reverse-engineering and app rebuilding tool
crossdesk: Remote desktop software
crypt: Email client
cycliqplus: Manage and export footage from Cycliq bike cameras
dante-virtual-soundcard: Software audio interface for Dante audio networks
darkline: PDF reader and editor
dawn: Minecraft launcher and client
dbcode: Database client for SQL and NoSQL databases
decimator-ucp: Utility to control and update Decimator Converters
dictator: Telegram AI agent and dictation tool
diffcode: Git diff viewer and commit tool
doubao-cli: Command-line interface for Doubao AI
drivecraft: Sync client for OneDrive, Dropbox, Box and other cloud storage services
druva-insync: Endpoint backup client
easyeda-pro: PCB and schematic design tool
editroom: Video editor
ego-lite: Browser for AI agents to run web automation
egron: Firewall and network monitor
elevenai: Meeting transcription and dictation tool
ellipsus: Collaborative writing tool
elyx: Design tool for user interfaces
empryo: AI coding agent
enttec-emu: Set up and manage ENTTEC DMX devices
enviouswispr: On-device voice dictation and meeting notes
fanbar: Menu bar temperature monitor and fan controller
fenn: File manager
flectar-mail: Email client
floe: Application launcher and command palette
floodtide: Find and install updates for installed applications
fluxdown: Multi-protocol download manager
font-cal-sans-text-ui: Sans serif variant of Cal Sans for interface text
font-google-sans-gurage: Sans serif typeface for Ethiopic and Latin
font-google-sans-khmer-loopless: Sans serif typeface for Khmer and Latin
font-google-sans-lao-loopless: Sans serif typeface for Lao and Latin
font-google-sans-thai-loopless: Sans serif typeface for Thai and Latin
font-metropolitan-line: Sans serif typeface
font-nerdwand-mono: Nordwand Mono patched with Nerd Fonts developer icons
font-sistype: Sans serif typeface by Florencia Sisti
foqos: Website blocker synced with the Foqos iPhone app
freebuff: AI coding assistant
fritax-2025: Tax declaration for the canton of Fribourg for the fiscal year 2025
geospoof-gps: Menu bar app that sets the GPS location of a connected iPhone
gigperformer: Audio plugin host for live performance
githalo: Git client for multi-repository projects
gp-connect: Unofficial GlobalProtect VPN client
greycard: Raw photo editor
gwscli: Command-line interface for Google Workspace
hark: AI assistant
hermes-conduit: Desktop client for Hermes Agent
holeberry: Menu bar app to monitor and control Pi-hole instances
inputconfig: Input mapper for game controllers, keyboards, mice and MIDI devices
interviewman: AI interview assistant
jayjay: Native GUI for Jujutsu version control
kettu: Workspace for running multiple coding agents side by side
khua: Video player
kiri: Container runtime that runs Docker images in a Linux VM
kubetail-app: AI-first monitoring and troubleshooting app for Kubernetes
kurlo: API client
little-snitch@6: Host-based application firewall
localsr: Offline image and video upscaler
loomfy: On-device meeting transcription and AI summaries
loopcraft: Music production studio and beat maker
lutris: Video game manager and launcher
magic-switch: Switch Bluetooth keyboards, mice and trackpads between computers
magnitude: AI inference engine
mailx: Email client
materialcraft: Node-based procedural material designer
mcpsafari: MCP server for Safari browser automation
motty: SSH and SFTP client
mrbizarro-phosphene: AI video, image, speech and music generator
msty-handy: Collection of offline utilities
myagents: AI assistant and task automation workbench
myxterm: Terminal and remote desktop client
netbird-app: Client for WireGuard-based overlay networks
network-share-mounter: Automatically mounts SMB, AFP, and WebDAV network shares
nextcloud-office: Desktop editors for documents, spreadsheets and presentations
numara: Notepad calculator
ohmyshot: Screen capture and recording tool
omlx: LLM inference server for Apple silicon
omni: Semantic file search
omnigent: Run and orchestrate AI coding agents
op-studio: Vector design, prototyping and 3D modelling tool
openbot: Desktop workspace for persistent AI agents
openworker: AI assistant for research, writing and code review
osmates: Virtual machine manager that AI agents can control
oxideterm: SSH client and terminal emulator
paperback: Accessible ebook and document reader
paperweight: Inbox scanner for finding personal data held by companies
parallel-code: Workspace for running coding agents in parallel git worktrees
patchy: Layered image editor
pi-roam: Shared workspace for AI agents
pickle-app: Personal AI agent
pixivbiu-app: Pixiv artwork browser and downloader
protonplus: Compatibility tool manager for Linux gaming
pruneo: Disk cleaner that quarantines files before deleting them
punkto: Menu bar item hider
qoder-cn: Agentic coding platform (China edition)
quiet-md: Markdown editor
quiver: Launcher for PC game ports and recompilations
raycast-agents: Client for AI coding agents
recognizeme: Unlock your computer with face recognition
removemacai: Turns off Apple Intelligence and removes its models
rex-app: Terminal multiplexer with persistent sessions
rex-app@snapshot: Terminal multiplexer with persistent sessions
rooftop: Voice chat and screen sharing
rscode: Code editor
runcat-neo: Menu bar system monitor using a running cat animation
scape: Email client with an AI assistant
shiyin: Meeting recorder and transcription tool
skyfall: Computer-use agent that runs on local models
snowflake-odbc: ODBC driver for connecting to Snowflake
snowhush: Animated weather effects on the desktop
snug: Virtual display manager for remote desktop from phones and tablets
spaceeye: Live satellite imagery of Earth as desktop wallpaper
stablebar: Configurable menu bar
stencil-tern: Terminal emulator
strata-files: Dual-pane file manager
stremio-native: Media centre
suzuri: Writing environment built on Zed
t3-code-cli: Server and command-line interface for T3 Code
tabletist: Database client for PostgreSQL, MySQL, SQLite, BigQuery and data files
tally-arbiter: Camera tally light system
tart: Run and manage Linux and macOS virtual machines
tauon: Music player
tavotto: Scientific figure editor
texturecraft: 3D texture painting tool
tinyhand: Hand on a stick for pointing at things on the screen
vmpal: Virtual machine manager
webspace: Site-specific browser for web apps
winc: Code editor
yab: Web browser with built-in AI agents
yogurt: Meeting recorder, transcriber and note taker
yosei: Remote desktop server
yuzeguitarist-deck: Clipboard manager
==> Outdated Formulae
ca-certificates            libimobiledevice-glue      openssl@3
cairo                      libplist                   pcre2
cargo-deny                 libpng                     readline
cocoapods                  libtatsu                   ruby
dav1d                      libunistring               sdl2-compat
ffmpeg                     libusbmuxd                 sdl3
fontconfig                 libvmaf                    sqlite
freetype                   libvpx                     svt-av1
gh                         libx11                     x265
glib                       libxrender                 xcodegen
harfbuzz                   libyaml                    xorgproto
icu4c@78                   little-cms2                xz
jpeg-turbo                 lz4                        zstd
lame                       mpg123
libimobiledevice           openjdk@17

You have 43 outdated formulae installed.
You can upgrade them with brew upgrade
or list them with brew outdated.
Error: Refusing to load formula tursodatabase/tap/turso from untrusted tap tursodatabase/tap.
Run `brew trust --formula tursodatabase/tap/turso` or `brew trust tursodatabase/tap` to trust it.
Error updating: failed to execute update command: exit status 1

You can disable automatic updates with turso config set autoupdate off
Error: you have more than one database group. Please specify one with --group
Error: database po-verify-clone not found. List known databases using turso db list
cd: no such file or directory: src-tauri
2.o@2Os-MacBook-Air-2 ~ %
