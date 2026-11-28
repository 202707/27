import { Node, Mark, mergeAttributes } from "@tiptap/core";
import CodeBlock from "@tiptap/extension-code-block";
import { TextSelection } from "@tiptap/pm/state";

/**
 * Keyboard Key (<kbd>) Inline Mark
 * Renders semantic <kbd class="tech-kbd">...</kbd> for keyboard shortcuts like ⌘ + N
 */
export const KbdMark = Mark.create({
  name: "kbd",
  inclusive: false,
  excludes: "code",

  parseHTML() {
    return [{ tag: "kbd" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["kbd", mergeAttributes(HTMLAttributes, { class: "tech-kbd" }), 0];
  },
});

/**
 * Extended CodeBlock with optional filename header (<pre data-filename="..."><code>...</code></pre>)
 * Renders plain compact code block when filename === null,
 * and shows editable filename header bar inside the editor when filename !== null.
 */
export const HeaderCodeBlock = CodeBlock.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      filename: {
        default: null as string | null,
        parseHTML: (element: HTMLElement) => {
          const val = element.getAttribute("data-filename");
          return val !== null ? val : null;
        },
        renderHTML: (attributes: Record<string, any>) => {
          if (typeof attributes.filename === "string" && attributes.filename.trim().length > 0) {
            return { "data-filename": attributes.filename };
          }
          if (attributes.filename === "") {
            return { "data-filename": "" };
          }
          return {};
        },
      },
    };
  },

  addNodeView() {
    const langClassPrefix = this.options.languageClassPrefix || "language-";
    return ({ node, editor, getPos }) => {
      let currentNode = node;

      const dom = document.createElement("div");
      dom.className = "tech-code-node";

      const headerEl = document.createElement("div");
      headerEl.className = "tech-code-node__header";
      headerEl.contentEditable = "false";

      const fileWrap = document.createElement("div");
      fileWrap.className = "tech-code-node__file";

      const fileIcon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      fileIcon.setAttribute("width", "14");
      fileIcon.setAttribute("height", "14");
      fileIcon.setAttribute("viewBox", "0 0 24 24");
      fileIcon.setAttribute("fill", "none");
      fileIcon.setAttribute("stroke", "currentColor");
      fileIcon.setAttribute("stroke-width", "1.75");
      fileIcon.setAttribute("stroke-linecap", "round");
      fileIcon.setAttribute("stroke-linejoin", "round");
      fileIcon.setAttribute("aria-hidden", "true");
      fileIcon.innerHTML =
        '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"></path><path d="M14 2v4a2 2 0 0 0 2 2h4"></path>';

      const filenameInput = document.createElement("input");
      filenameInput.type = "text";
      filenameInput.className = "tech-code-node__filename";
      filenameInput.placeholder = "filename (e.g. .worktreeinclude)";
      filenameInput.value = typeof currentNode.attrs.filename === "string" ? currentNode.attrs.filename : "";

      const removeHeaderBtn = document.createElement("button");
      removeHeaderBtn.type = "button";
      removeHeaderBtn.className = "tech-code-node__remove";
      removeHeaderBtn.title = "Remove header";
      removeHeaderBtn.setAttribute("aria-label", "Remove file header");
      removeHeaderBtn.textContent = "×";

      fileWrap.appendChild(fileIcon);
      fileWrap.appendChild(filenameInput);
      headerEl.appendChild(fileWrap);
      headerEl.appendChild(removeHeaderBtn);

      const pre = document.createElement("pre");
      const code = document.createElement("code");
      if (currentNode.attrs.language) {
        code.className = `${langClassPrefix}${currentNode.attrs.language}`;
      }
      pre.appendChild(code);

      const syncHeaderVisibility = (attrs: Record<string, any>) => {
        const hasHeader = attrs.filename !== null && attrs.filename !== undefined;
        dom.classList.toggle("has-header", hasHeader);
        headerEl.style.display = hasHeader ? "flex" : "none";
        if (hasHeader && document.activeElement !== filenameInput) {
          const val = typeof attrs.filename === "string" ? attrs.filename : "";
          if (filenameInput.value !== val) {
            filenameInput.value = val;
          }
        }
      };

      syncHeaderVisibility(currentNode.attrs);

      filenameInput.addEventListener("input", () => {
        const pos = typeof getPos === "function" ? getPos() : undefined;
        if (typeof pos !== "number") return;
        const tr = editor.state.tr.setNodeMarkup(pos, undefined, {
          ...currentNode.attrs,
          filename: filenameInput.value,
        });
        editor.view.dispatch(tr);
      });

      filenameInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === "ArrowDown") {
          e.preventDefault();
          const pos = typeof getPos === "function" ? getPos() : undefined;
          if (typeof pos === "number") {
            const targetPos = Math.min(pos + 1, editor.state.doc.content.size);
            editor.chain().focus().setTextSelection(targetPos).run();
          } else {
            editor.commands.focus();
          }
        } else if (e.key === "Escape") {
          e.preventDefault();
          editor.commands.focus();
        }
      });

      removeHeaderBtn.addEventListener("click", (e) => {
        e.preventDefault();
        const pos = typeof getPos === "function" ? getPos() : undefined;
        if (typeof pos !== "number") return;
        const tr = editor.state.tr.setNodeMarkup(pos, undefined, {
          ...currentNode.attrs,
          filename: null,
        });
        editor.view.dispatch(tr);
        editor.commands.focus();
      });

      dom.appendChild(headerEl);
      dom.appendChild(pre);

      return {
        dom,
        contentDOM: code,
        update(updatedNode) {
          if (updatedNode.type !== currentNode.type) return false;
          currentNode = updatedNode;
          syncHeaderVisibility(updatedNode.attrs);
          if (updatedNode.attrs.language) {
            code.className = `${langClassPrefix}${updatedNode.attrs.language}`;
          } else {
            code.removeAttribute("class");
          }
          return true;
        },
        stopEvent(event) {
          const target = event.target as globalThis.Node | null;
          return Boolean(target && (target === headerEl || headerEl.contains(target)));
        },
        ignoreMutation(mutation) {
          const target = mutation.target as globalThis.Node | null;
          if (!target) return false;
          if (target === headerEl || headerEl.contains(target)) return true;
          if (target === dom && mutation.type === "attributes") return true;
          return false;
        },
      };
    };
  },
});

/**
 * Info / Callout Card Node
 * HTML: <div data-type="info-card" class="tech-callout tech-callout--info" role="note"><div class="tech-callout__content">...</div></div>
 */
export const InfoCardNode = Node.create({
  name: "infoCard",
  group: "block",
  content: "block+",
  defining: true,

  parseHTML() {
    return [
      {
        tag: 'div[data-type="info-card"]',
        contentElement: (el) => ((el as HTMLElement).querySelector(".tech-callout__content") as HTMLElement) || el,
      },
      {
        tag: "div.tech-callout",
        contentElement: (el) => ((el as HTMLElement).querySelector(".tech-callout__content") as HTMLElement) || el,
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-type": "info-card",
        class: "tech-callout tech-callout--info",
        role: "note",
      }),
      ["div", { class: "tech-callout__content" }, 0],
    ];
  },

  addKeyboardShortcuts() {
    return {
      "Mod-Enter": () => {
        const { $from } = this.editor.state.selection;
        for (let d = $from.depth; d > 0; d--) {
          if ($from.node(d).type.name === "infoCard") {
            const afterPos = $from.after(d);
            return this.editor.chain().insertContentAt(afterPos, { type: "paragraph" }).setTextSelection(afterPos + 1).run();
          }
        }
        return false;
      },
    };
  },

  addNodeView() {
    return () => {
      const dom = document.createElement("div");
      dom.className = "tech-callout tech-callout--info";
      dom.setAttribute("data-type", "info-card");
      dom.setAttribute("role", "note");

      const iconEl = document.createElement("span");
      iconEl.className = "tech-callout__icon";
      iconEl.contentEditable = "false";
      iconEl.setAttribute("aria-hidden", "true");
      iconEl.innerHTML =
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg>';

      const contentDOM = document.createElement("div");
      contentDOM.className = "tech-callout__content";

      dom.appendChild(iconEl);
      dom.appendChild(contentDOM);

      return {
        dom,
        contentDOM,
        ignoreMutation(mutation) {
          const target = mutation.target as globalThis.Node | null;
          return Boolean(target && (target === iconEl || iconEl.contains(target)));
        },
      };
    };
  },
});

/**
 * Accordion Title Node (editable inline text inside AccordionItem)
 */
export const AccordionTitleNode = Node.create({
  name: "accordionTitle",
  content: "inline*",
  defining: true,
  selectable: false,

  parseHTML() {
    return [
      { tag: 'div[data-type="accordion-title"]' },
      { tag: "div.tech-accordion__summary" },
      { tag: "summary" },
      {
        tag: "button.tech-accordion__trigger",
        contentElement: (el) => ((el as HTMLElement).querySelector(".tech-accordion__title") as HTMLElement) || el,
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-type": "accordion-title",
        class: "tech-accordion__summary",
      }),
      0,
    ];
  },

  addKeyboardShortcuts() {
    return {
      Enter: () => {
        const { $from } = this.editor.state.selection;
        if ($from.parent.type.name !== "accordionTitle") return false;
        const afterTitlePos = $from.after($from.depth);
        const itemDepth = $from.depth - 1;
        const tr = this.editor.state.tr;
        if (itemDepth >= 0 && $from.node(itemDepth).type.name === "accordionItem" && !$from.node(itemDepth).attrs.open) {
          const itemPos = $from.before(itemDepth);
          tr.setNodeMarkup(itemPos, undefined, { ...$from.node(itemDepth).attrs, open: true });
        }
        const targetPos = Math.min(afterTitlePos + 2, tr.doc.content.size);
        tr.setSelection(TextSelection.near(tr.doc.resolve(targetPos)));
        this.editor.view.dispatch(tr);
        return true;
      },
      Backspace: () => {
        const { $from, empty } = this.editor.state.selection;
        if (empty && $from.parent.type.name === "accordionTitle" && $from.parentOffset === 0) {
          return true;
        }
        return false;
      },
    };
  },
});

/**
 * Accordion Content Node (any block content: paragraphs, code blocks, lists, inline code, kbd, etc.)
 */
export const AccordionContentNode = Node.create({
  name: "accordionContent",
  content: "block+",
  defining: true,

  parseHTML() {
    return [
      { tag: 'div[data-type="accordion-content"]' },
      { tag: "div.tech-accordion__content" },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-type": "accordion-content",
        class: "tech-accordion__content",
      }),
      0,
    ];
  },

  addKeyboardShortcuts() {
    return {
      Backspace: () => {
        const { $from, empty } = this.editor.state.selection;
        if (!empty) return false;
        for (let d = $from.depth; d > 0; d--) {
          if ($from.node(d).type.name === "accordionContent") {
            const atStartOfContent = $from.pos === $from.start(d) + 1;
            if (atStartOfContent && $from.parent.textContent.length === 0 && $from.node(d).childCount === 1) {
              return true;
            }
            if (atStartOfContent) {
              return true;
            }
            break;
          }
        }
        return false;
      },
      "Mod-Enter": () => {
        const { $from } = this.editor.state.selection;
        for (let d = $from.depth; d > 0; d--) {
          if ($from.node(d).type.name === "accordionGroup") {
            const afterGroupPos = $from.after(d);
            return this.editor
              .chain()
              .insertContentAt(afterGroupPos, { type: "paragraph" })
              .setTextSelection(afterGroupPos + 1)
              .run();
          }
        }
        return false;
      },
    };
  },
});

/**
 * Accordion Item Node (collapsible row inside AccordionGroup)
 */
export const AccordionItemNode = Node.create({
  name: "accordionItem",
  content: "accordionTitle accordionContent",
  defining: true,

  addAttributes() {
    return {
      open: {
        default: true,
        parseHTML: (el: HTMLElement) => {
          const dataOpen = el.getAttribute("data-open");
          if (dataOpen !== null) return dataOpen === "true";
          if (el.hasAttribute("open") || el.classList.contains("is-open")) return true;
          return false;
        },
        renderHTML: (attrs: Record<string, any>) => ({
          "data-open": attrs.open ? "true" : "false",
        }),
      },
    };
  },

  parseHTML() {
    return [
      { tag: 'div[data-type="accordion-item"]' },
      { tag: "div.tech-accordion__item" },
      { tag: "details" },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-type": "accordion-item",
        class: "tech-accordion__item",
      }),
      0,
    ];
  },

  addNodeView() {
    return ({ node, editor, getPos }) => {
      let currentNode = node;

      const dom = document.createElement("div");
      dom.className = `tech-accordion__item ${currentNode.attrs.open ? "is-open" : ""}`;
      dom.setAttribute("data-type", "accordion-item");
      dom.setAttribute("data-open", currentNode.attrs.open ? "true" : "false");

      const editorBar = document.createElement("div");
      editorBar.className = "tech-accordion__editor-bar";
      editorBar.contentEditable = "false";

      const chevronBtn = document.createElement("button");
      chevronBtn.type = "button";
      chevronBtn.className = "tech-accordion__editor-chevron";
      chevronBtn.title = "Toggle expanded/collapsed default state";
      chevronBtn.setAttribute("aria-label", "Toggle accordion item");
      chevronBtn.innerHTML =
        '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>';

      const actionsEl = document.createElement("div");
      actionsEl.className = "tech-accordion__editor-actions";

      const addItemBtn = document.createElement("button");
      addItemBtn.type = "button";
      addItemBtn.className = "tech-accordion__editor-btn";
      addItemBtn.title = "Add accordion item below";
      addItemBtn.textContent = "+ Item";

      const removeItemBtn = document.createElement("button");
      removeItemBtn.type = "button";
      removeItemBtn.className = "tech-accordion__editor-btn tech-accordion__editor-btn--danger";
      removeItemBtn.title = "Delete accordion item";
      removeItemBtn.textContent = "×";

      actionsEl.appendChild(addItemBtn);
      actionsEl.appendChild(removeItemBtn);
      editorBar.appendChild(chevronBtn);
      editorBar.appendChild(actionsEl);

      const contentDOM = document.createElement("div");
      contentDOM.className = "tech-accordion__item-inner";

      chevronBtn.addEventListener("click", (e) => {
        e.preventDefault();
        const pos = typeof getPos === "function" ? getPos() : undefined;
        if (typeof pos !== "number") return;
        const nextOpen = !currentNode.attrs.open;
        editor.view.dispatch(
          editor.state.tr.setNodeMarkup(pos, undefined, {
            ...currentNode.attrs,
            open: nextOpen,
          })
        );
      });

      addItemBtn.addEventListener("click", (e) => {
        e.preventDefault();
        const pos = typeof getPos === "function" ? getPos() : undefined;
        if (typeof pos !== "number") return;
        const afterPos = pos + currentNode.nodeSize;
        editor
          .chain()
          .focus()
          .insertContentAt(afterPos, {
            type: "accordionItem",
            attrs: { open: true },
            content: [
              { type: "accordionTitle", content: [{ type: "text", text: "Accordion title" }] },
              { type: "accordionContent", content: [{ type: "paragraph" }] },
            ],
          })
          .setTextSelection(afterPos + 2)
          .run();
      });

      removeItemBtn.addEventListener("click", (e) => {
        e.preventDefault();
        const pos = typeof getPos === "function" ? getPos() : undefined;
        if (typeof pos !== "number") return;
        const $pos = editor.state.doc.resolve(pos + 1);
        const parentGroup = $pos.parent;
        if (parentGroup.type.name === "accordionGroup" && parentGroup.childCount <= 1) {
          const groupPos = $pos.before($pos.depth);
          editor.chain().focus().deleteRange({ from: groupPos, to: groupPos + parentGroup.nodeSize }).run();
        } else {
          editor.chain().focus().deleteRange({ from: pos, to: pos + currentNode.nodeSize }).run();
        }
      });

      dom.appendChild(editorBar);
      dom.appendChild(contentDOM);

      return {
        dom,
        contentDOM,
        update(updatedNode) {
          if (updatedNode.type !== currentNode.type) return false;
          currentNode = updatedNode;
          const isOpen = Boolean(updatedNode.attrs.open);
          dom.classList.toggle("is-open", isOpen);
          dom.setAttribute("data-open", isOpen ? "true" : "false");
          return true;
        },
        stopEvent(event) {
          const target = event.target as globalThis.Node | null;
          return Boolean(target && (target === editorBar || editorBar.contains(target)));
        },
        ignoreMutation(mutation) {
          const target = mutation.target as globalThis.Node | null;
          if (!target) return false;
          if (target === editorBar || editorBar.contains(target)) return true;
          if (target === dom && mutation.type === "attributes") return true;
          return false;
        },
      };
    };
  },
});

/**
 * Accordion Group Container (<div data-type="accordion-group" class="tech-accordion">...</div>)
 */
export const AccordionGroupNode = Node.create({
  name: "accordionGroup",
  group: "block",
  content: "accordionItem+",
  defining: true,
  isolating: true,

  parseHTML() {
    return [
      { tag: 'div[data-type="accordion-group"]' },
      { tag: "div.tech-accordion" },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-type": "accordion-group",
        class: "tech-accordion",
      }),
      0,
    ];
  },
});

/**
 * Direct Video Node (<video src="..." controls>) so .mp4 / .webm / .mov videos survive TipTap parsing
 */
export const VideoNode = Node.create({
  name: "video",
  group: "block",
  atom: true,
  selectable: true,
  draggable: true,

  addAttributes() {
    return {
      src: {
        default: null as string | null,
      },
      controls: {
        default: true,
        parseHTML: (el: HTMLElement) =>
          el.hasAttribute("controls") || el.getAttribute("controls") !== "false",
        renderHTML: (attrs: Record<string, any>) =>
          attrs.controls === false ? {} : { controls: "" },
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: "video",
        getAttrs: (el: HTMLElement | string) => {
          if (typeof el === "string") return false;
          const src =
            el.getAttribute("src") ||
            el.querySelector("source")?.getAttribute("src");
          return src ? { src, controls: true } : false;
        },
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "video",
      mergeAttributes(HTMLAttributes, {
        controls: "",
        playsinline: "",
        preload: "metadata",
        style: "width: 100%; height: auto;",
      }),
    ];
  },
});

/**
 * Embed Frame Node (for Vimeo / external responsive video iframes other than YouTube)
 */
export const EmbedFrameNode = Node.create({
  name: "embedFrame",
  group: "block",
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      src: {
        default: null as string | null,
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: "div.video-wrapper",
        getAttrs: (el: HTMLElement | string) => {
          if (typeof el === "string") return false;
          const iframe = el.querySelector("iframe");
          const src = iframe?.getAttribute("src") || "";
          if (!src || /youtube\.com|youtube-nocookie\.com/i.test(src)) return false;
          return { src };
        },
      },
      {
        tag: "iframe",
        getAttrs: (el: HTMLElement | string) => {
          if (typeof el === "string") return false;
          const src = el.getAttribute("src") || "";
          if (!src || /youtube\.com|youtube-nocookie\.com/i.test(src)) return false;
          return { src };
        },
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    const src = HTMLAttributes.src || "";
    return [
      "div",
      {
        class: "video-wrapper",
        "data-video-embed": "true",
      },
      [
        "iframe",
        {
          src,
          frameborder: "0",
          allowfullscreen: "true",
          allow: "autoplay; fullscreen; picture-in-picture",
        },
      ],
    ];
  },
});

/**
 * Step Title Node (always-visible step heading aligned with numbered circle badge)
 */
export const StepTitleNode = Node.create({
  name: "stepTitle",
  content: "inline*",
  defining: true,
  selectable: false,

  parseHTML() {
    return [
      { tag: 'div[data-type="step-title"]' },
      { tag: "div.tech-step__title" },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-type": "step-title",
        class: "tech-step__title",
      }),
      0,
    ];
  },

  addKeyboardShortcuts() {
    return {
      Enter: () => {
        const { $from } = this.editor.state.selection;
        if ($from.parent.type.name !== "stepTitle") return false;
        const afterTitlePos = $from.after($from.depth);
        const tr = this.editor.state.tr;
        const targetPos = Math.min(afterTitlePos + 2, tr.doc.content.size);
        tr.setSelection(TextSelection.near(tr.doc.resolve(targetPos)));
        this.editor.view.dispatch(tr);
        return true;
      },
      Backspace: () => {
        const { $from, empty } = this.editor.state.selection;
        if (empty && $from.parent.type.name === "stepTitle" && $from.parentOffset === 0) {
          return true;
        }
        return false;
      },
    };
  },
});

/**
 * Step Content Node (always-open body accepting all block elements: paragraphs, code blocks, lists, info cards, tables, media, etc.)
 */
export const StepContentNode = Node.create({
  name: "stepContent",
  content: "block+",
  defining: true,

  parseHTML() {
    return [
      { tag: 'div[data-type="step-content"]' },
      { tag: "div.tech-step__content" },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-type": "step-content",
        class: "tech-step__content",
      }),
      0,
    ];
  },

  addKeyboardShortcuts() {
    return {
      Backspace: () => {
        const { $from, empty } = this.editor.state.selection;
        if (!empty) return false;
        for (let d = $from.depth; d > 0; d--) {
          if ($from.node(d).type.name === "stepContent") {
            const atStartOfContent = $from.pos === $from.start(d) + 1;
            if (atStartOfContent) {
              return true;
            }
            break;
          }
        }
        return false;
      },
      "Mod-Enter": () => {
        const { $from } = this.editor.state.selection;
        for (let d = $from.depth; d > 0; d--) {
          if ($from.node(d).type.name === "stepsGroup") {
            const afterGroupPos = $from.after(d);
            return this.editor
              .chain()
              .insertContentAt(afterGroupPos, { type: "paragraph" })
              .setTextSelection(afterGroupPos + 1)
              .run();
          }
        }
        return false;
      },
    };
  },
});

/**
 * Step Item Node (1, 2, 3 circle + vertical connecting hairline + editable title & content)
 */
export const StepItemNode = Node.create({
  name: "stepItem",
  content: "stepTitle stepContent",
  defining: true,

  parseHTML() {
    return [
      { tag: 'div[data-type="step-item"]' },
      { tag: "div.tech-step" },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-type": "step-item",
        class: "tech-step",
      }),
      0,
    ];
  },

  addNodeView() {
    return ({ node, editor, getPos }) => {
      let currentNode = node;

      const dom = document.createElement("div");
      dom.className = "tech-step";
      dom.setAttribute("data-type", "step-item");

      const actionsEl = document.createElement("div");
      actionsEl.className = "tech-step__editor-actions";
      actionsEl.contentEditable = "false";

      const addStepBtn = document.createElement("button");
      addStepBtn.type = "button";
      addStepBtn.className = "tech-step__editor-btn";
      addStepBtn.title = "Add step below";
      addStepBtn.textContent = "+ Step";

      const removeStepBtn = document.createElement("button");
      removeStepBtn.type = "button";
      removeStepBtn.className = "tech-step__editor-btn tech-step__editor-btn--danger";
      removeStepBtn.title = "Delete step";
      removeStepBtn.textContent = "×";

      actionsEl.appendChild(addStepBtn);
      actionsEl.appendChild(removeStepBtn);

      const contentDOM = document.createElement("div");
      contentDOM.className = "tech-step__inner";

      addStepBtn.addEventListener("click", (e) => {
        e.preventDefault();
        const pos = typeof getPos === "function" ? getPos() : undefined;
        if (typeof pos !== "number") return;
        const afterPos = pos + currentNode.nodeSize;
        editor
          .chain()
          .focus()
          .insertContentAt(afterPos, {
            type: "stepItem",
            content: [
              { type: "stepTitle", content: [{ type: "text", text: "Next step" }] },
              { type: "stepContent", content: [{ type: "paragraph" }] },
            ],
          })
          .setTextSelection(afterPos + 2)
          .run();
      });

      removeStepBtn.addEventListener("click", (e) => {
        e.preventDefault();
        const pos = typeof getPos === "function" ? getPos() : undefined;
        if (typeof pos !== "number") return;
        const $pos = editor.state.doc.resolve(pos + 1);
        const parentGroup = $pos.parent;
        if (parentGroup.type.name === "stepsGroup" && parentGroup.childCount <= 1) {
          const groupPos = $pos.before($pos.depth);
          editor.chain().focus().deleteRange({ from: groupPos, to: groupPos + parentGroup.nodeSize }).run();
        } else {
          editor.chain().focus().deleteRange({ from: pos, to: pos + currentNode.nodeSize }).run();
        }
      });

      dom.appendChild(actionsEl);
      dom.appendChild(contentDOM);

      return {
        dom,
        contentDOM,
        update(updatedNode) {
          if (updatedNode.type !== currentNode.type) return false;
          currentNode = updatedNode;
          return true;
        },
        stopEvent(event) {
          const target = event.target as globalThis.Node | null;
          return Boolean(target && (target === actionsEl || actionsEl.contains(target)));
        },
        ignoreMutation(mutation) {
          const target = mutation.target as globalThis.Node | null;
          if (!target) return false;
          if (target === actionsEl || actionsEl.contains(target)) return true;
          if (target === dom && mutation.type === "attributes") return true;
          return false;
        },
      };
    };
  },
});

/**
 * Steps Group Container (<div data-type="steps" class="tech-steps">...</div>)
 */
export const StepsGroupNode = Node.create({
  name: "stepsGroup",
  group: "block",
  content: "stepItem+",
  defining: true,
  isolating: true,

  parseHTML() {
    return [
      { tag: 'div[data-type="steps"]' },
      { tag: "div.tech-steps" },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-type": "steps",
        class: "tech-steps",
      }),
      0,
    ];
  },
});

/**
 * Shared helpers so both TipTapEditor toolbar and ArticleModal header toolbar execute identical commands
 */
export function runInsertHeaderCodeBlock(editor: any) {
  if (!editor) return;
  if (editor.isActive("codeBlock")) {
    const currentFilename = editor.getAttributes("codeBlock")?.filename;
    if (currentFilename === null || currentFilename === undefined) {
      editor.chain().focus().updateAttributes("codeBlock", { filename: "" }).run();
    }
  } else {
    editor
      .chain()
      .focus()
      .insertContent({
        type: "codeBlock",
        attrs: { filename: "" },
      })
      .run();
  }

  // Focus the filename input of the newly created/updated block
  window.setTimeout(() => {
    try {
      const { view, state } = editor;
      const domAtPos = view.domAtPos(state.selection.from);
      const el: HTMLElement | null =
        domAtPos.node instanceof HTMLElement ? domAtPos.node : domAtPos.node.parentElement;
      const codeNodeEl = el?.closest?.(".tech-code-node");
      const input = codeNodeEl?.querySelector?.(".tech-code-node__filename") as HTMLInputElement | null;
      if (input) {
        input.focus();
        input.select();
      }
    } catch {
      // Ignore DOM focus timing failure
    }
  }, 10);
}

export function runToggleInfoCard(editor: any) {
  if (!editor) return;
  if (editor.isActive("infoCard")) {
    editor.chain().focus().lift("infoCard").run();
    return;
  }
  const { $from } = editor.state.selection;
  const currentText = $from.parent.textContent.trim();
  if ($from.parent.type.name === "paragraph" && currentText.length === 0) {
    editor
      .chain()
      .focus()
      .insertContent({
        type: "infoCard",
        content: [{ type: "paragraph" }],
      })
      .run();
  } else {
    editor.chain().focus().wrapIn("infoCard").run();
  }
}

export function runInsertAccordion(editor: any) {
  if (!editor) return;
  if (editor.isActive("accordionGroup")) {
    // Append a new item into the active accordionGroup after the current accordionItem
    const { $from } = editor.state.selection;
    for (let d = $from.depth; d > 0; d--) {
      if ($from.node(d).type.name === "accordionItem") {
        const afterItemPos = $from.after(d);
        editor
          .chain()
          .focus()
          .insertContentAt(afterItemPos, {
            type: "accordionItem",
            attrs: { open: true },
            content: [
              { type: "accordionTitle", content: [{ type: "text", text: "Accordion title" }] },
              { type: "accordionContent", content: [{ type: "paragraph" }] },
            ],
          })
          .setTextSelection(afterItemPos + 2)
          .run();
        return;
      }
    }
  }

  editor
    .chain()
    .focus()
    .insertContent({
      type: "accordionGroup",
      content: [
        {
          type: "accordionItem",
          attrs: { open: true },
          content: [
            { type: "accordionTitle", content: [{ type: "text", text: "Accordion title" }] },
            { type: "accordionContent", content: [{ type: "paragraph" }] },
          ],
        },
      ],
    })
    .run();
}

export function runInsertKbd(editor: any, keyText?: string) {
  if (!editor) return;
  if (keyText && keyText.trim()) {
    const cleanKey = keyText.trim();
    editor
      .chain()
      .focus()
      .insertContent([
        { type: "text", text: cleanKey, marks: [{ type: "kbd" }] },
        { type: "text", text: " " },
      ])
      .run();
    return;
  }

  // Toggle mark on selection or exit mark if cursor is inside <kbd>
  editor.chain().focus().toggleMark("kbd").run();
}

export function runInsertSteps(editor: any) {
  if (!editor) return;
  if (editor.isActive("stepsGroup")) {
    const { $from } = editor.state.selection;
    for (let d = $from.depth; d > 0; d--) {
      if ($from.node(d).type.name === "stepItem") {
        const afterItemPos = $from.after(d);
        editor
          .chain()
          .focus()
          .insertContentAt(afterItemPos, {
            type: "stepItem",
            content: [
              { type: "stepTitle", content: [{ type: "text", text: "Next step" }] },
              { type: "stepContent", content: [{ type: "paragraph" }] },
            ],
          })
          .setTextSelection(afterItemPos + 2)
          .run();
        return;
      }
    }
  }

  editor
    .chain()
    .focus()
    .insertContent({
      type: "stepsGroup",
      content: [
        {
          type: "stepItem",
          content: [
            { type: "stepTitle", content: [{ type: "text", text: "Step one" }] },
            { type: "stepContent", content: [{ type: "paragraph" }] },
          ],
        },
        {
          type: "stepItem",
          content: [
            { type: "stepTitle", content: [{ type: "text", text: "Step two" }] },
            { type: "stepContent", content: [{ type: "paragraph" }] },
          ],
        },
      ],
    })
    .run();

  const { $from } = editor.state.selection;
  for (let d = $from.depth; d > 0; d--) {
    const grp = $from.node(d);
    if (grp.type.name === "stepsGroup") {
      const firstTitlePos = $from.start(d) + 2;
      const firstTitleLen = grp.firstChild?.firstChild?.content?.size ?? 0;
      const docSize = editor.state.doc.content.size;
      editor
        .chain()
        .setTextSelection({
          from: Math.min(firstTitlePos, docSize),
          to: Math.min(firstTitlePos + firstTitleLen, docSize),
        })
        .run();
      break;
    }
  }
}

export function normalizeMediaUrl(rawUrl: string): string {
  const trimmed = (rawUrl || "").trim();
  if (!trimmed) return "";
  if (
    /^(?:https?:\/\/|mailto:|tel:|data:|blob:|\/|#)/i.test(trimmed)
  ) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

export function applyEditorLink(
  editor: any,
  rawUrl: string,
  linkText?: string,
  range?: { from: number; to: number } | null
) {
  if (!editor) return;
  const cleanUrl = normalizeMediaUrl(rawUrl);
  const docSize = editor.state.doc.content.size;
  const safeRange = range
    ? {
        from: Math.max(0, Math.min(range.from, docSize)),
        to: Math.max(0, Math.min(range.to, docSize)),
      }
    : null;

  if (!cleanUrl) {
    const chain = editor.chain().focus();
    if (safeRange) chain.setTextSelection(safeRange);
    chain.extendMarkRange("link").unsetLink().run();
    return;
  }

  const hasRangeSelection = Boolean(safeRange && safeRange.to > safeRange.from);
  if (hasRangeSelection && safeRange) {
    editor
      .chain()
      .focus()
      .setTextSelection(safeRange)
      .setLink({ href: cleanUrl })
      .run();
    return;
  }

  if (safeRange) {
    editor.chain().focus().setTextSelection(safeRange).run();
  }

  if (editor.isActive("link")) {
    editor
      .chain()
      .focus()
      .extendMarkRange("link")
      .setLink({ href: cleanUrl })
      .run();
    return;
  }

  const label = (linkText || "").trim() || rawUrl.trim();
  editor
    .chain()
    .focus()
    .insertContent([
      {
        type: "text",
        text: label,
        marks: [{ type: "link", attrs: { href: cleanUrl } }],
      },
      { type: "text", text: " " },
    ])
    .run();
}

export function insertMediaImage(
  editor: any,
  rawUrl: string,
  alt?: string,
  range?: { from: number; to: number } | null
) {
  if (!editor) return;
  const cleanUrl = normalizeMediaUrl(rawUrl);
  if (!cleanUrl) return;
  const chain = editor.chain().focus();
  if (range) {
    const pos = Math.max(0, Math.min(range.to, editor.state.doc.content.size));
    chain.setTextSelection(pos);
  }
  chain.setImage({ src: cleanUrl, alt: (alt || "").trim() }).run();
}

export function insertMediaVideo(
  editor: any,
  rawUrl: string,
  range?: { from: number; to: number } | null
): { ok: boolean; error?: string } {
  if (!editor) return { ok: false, error: "Editor not ready" };
  const cleanUrl = normalizeMediaUrl(rawUrl);
  if (!cleanUrl) {
    return { ok: false, error: "Please enter a video URL." };
  }

  const chain = editor.chain().focus();
  if (range) {
    const pos = Math.max(0, Math.min(range.to, editor.state.doc.content.size));
    chain.setTextSelection(pos);
  }

  if (/youtu\.?be/i.test(cleanUrl)) {
    let ytUrl = cleanUrl;
    const shortOrLiveMatch = cleanUrl.match(/youtube\.com\/(?:shorts|live)\/([\w-]+)/i);
    if (shortOrLiveMatch?.[1]) {
      ytUrl = `https://www.youtube.com/watch?v=${shortOrLiveMatch[1]}`;
    }
    const ok = chain.setYoutubeVideo({ src: ytUrl }).run();
    if (!ok) {
      return { ok: false, error: "Could not recognize this YouTube URL." };
    }
    return { ok: true };
  }

  if (/vimeo\.com/i.test(cleanUrl)) {
    const match = cleanUrl.match(/vimeo\.com\/(?:video\/|channels\/[^/]+\/|groups\/[^/]+\/videos\/)?(\d+)/i);
    if (!match?.[1]) {
      return { ok: false, error: "Could not find a Vimeo video ID in that URL." };
    }
    chain
      .insertContent({
        type: "embedFrame",
        attrs: { src: `https://player.vimeo.com/video/${match[1]}` },
      })
      .run();
    return { ok: true };
  }

  chain
    .insertContent({
      type: "video",
      attrs: { src: cleanUrl, controls: true },
    })
    .run();
  return { ok: true };
}
