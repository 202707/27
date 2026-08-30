import { component$, useSignal, useVisibleTask$, useTask$, $, useOnDocument, type Signal, type QRL } from "@builder.io/qwik";
import { 
  LuBold, LuItalic, LuUnderline, LuStrikethrough, 
  LuList, LuListOrdered, LuCheckSquare, 
  LuQuote, LuCode, LuLink, LuImage, LuVideo, 
  LuUndo, LuRedo, LuChevronDown, LuMaximize
} from "@qwikest/icons/lucide";
import { designSystem } from "~/lib/design-system";

const { spacing, typography, borderRadius } = designSystem;

interface TipTapEditorProps {
  value: Signal<string> | string;
  placeholder?: string;
  onChange$?: QRL<(html: string) => void>;
}

export const TipTapEditor = component$<TipTapEditorProps>(({ value, placeholder = "Start typing...", onChange$ }) => {
  const editorRef = useSignal<HTMLDivElement>();
  const editorInstance = useSignal<any>();
  const showHeadingDropdown = useSignal<boolean>(false);
  const dropdownButtonRef = useSignal<HTMLButtonElement>();
  const canUndo = useSignal(false);
  const canRedo = useSignal(false);
  const currentHeading = useSignal<string>('Normal');
  const editorHeight = useSignal<number>(240);
  const isResizing = useSignal<boolean>(false);
  const isEnlarged = useSignal<boolean>(false);

  const handleResizePointerDown$ = $((e: PointerEvent) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.stopPropagation();

    const startY = e.clientY;
    const startH = editorHeight.value;
    isResizing.value = true;

    const onPointerMove = (moveEvent: PointerEvent) => {
      if (moveEvent.buttons === 0 && moveEvent.pointerType === "mouse") {
        onPointerUp();
        return;
      }
      const delta = moveEvent.clientY - startY;
      const newHeight = Math.max(160, Math.min(1000, Math.round(startH + delta)));
      editorHeight.value = newHeight;
    };

    const onPointerUp = () => {
      isResizing.value = false;
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
  });

  const toggleEnlarge$ = $(() => {
    if (isEnlarged.value) {
      editorHeight.value = 240;
      isEnlarged.value = false;
    } else {
      editorHeight.value = 520;
      isEnlarged.value = true;
    }
  });

  useOnDocument(
    'click',
    $((event) => {
      // Only process if dropdown is open
      if (!showHeadingDropdown.value) return;
      
      const target = event.target as HTMLElement;
      if (dropdownButtonRef.value && !dropdownButtonRef.value.contains(target)) {
        showHeadingDropdown.value = false;
      }
    })
  );

  useTask$(({ track }) => {
    const val = track(() => (typeof value === "string" ? value : value.value));
    if (editorInstance.value && !editorInstance.value.isFocused) {
      if (editorInstance.value.getHTML() !== val) {
        editorInstance.value.commands.setContent(val || "", false);
      }
    }
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track, cleanup }) => {
    track(() => editorRef.value);

    if (!editorRef.value) return;

    const initialContent = typeof value === "string" ? value : value.value;

    const { Editor } = await import("@tiptap/core");
    const StarterKit = (await import("@tiptap/starter-kit")).default;
    const Image = (await import("@tiptap/extension-image")).default;
    const Link = (await import("@tiptap/extension-link")).default;
    const Underline = (await import("@tiptap/extension-underline")).default;
    const Youtube = (await import("@tiptap/extension-youtube")).default;
    const TaskList = (await import("@tiptap/extension-task-list")).default;
    const TaskItem = (await import("@tiptap/extension-task-item")).default;

    const editor = new Editor({
      element: editorRef.value,
      extensions: [
        StarterKit.configure({
          heading: {
            levels: [1, 2, 3],
          },
        }),
        Image,
        Link.configure({
          openOnClick: false,
          HTMLAttributes: {
            class: 'tiptap-link',
          },
        }),
        Underline,
        Youtube.configure({
          height: 480,
          controls: false,
          modestBranding: true,
        }),
        TaskList,
        TaskItem.configure({
          nested: true,
          HTMLAttributes: {
            class: 'tiptap-task-item',
          },
        }),
      ],
      content: initialContent || "",
      editorProps: {
        attributes: {
          class: 'tiptap-editor-content',
        },
      },
      onUpdate: ({ editor }) => {
        const html = editor.getHTML();

        if (typeof value !== 'string') {
          value.value = html;
        }

        if (onChange$) {
          onChange$(html);
        }

        // Only update if values actually changed
        const newCanUndo = editor.can().undo();
        const newCanRedo = editor.can().redo();

        if (canUndo.value !== newCanUndo) canUndo.value = newCanUndo;
        if (canRedo.value !== newCanRedo) canRedo.value = newCanRedo;
      },
      onSelectionUpdate: ({ editor }) => {
        // Only update heading label when it changes
        let newHeading = 'Normal';
        if (editor.isActive('heading', { level: 1 })) newHeading = 'Heading 1';
        else if (editor.isActive('heading', { level: 2 })) newHeading = 'Heading 2';
        else if (editor.isActive('heading', { level: 3 })) newHeading = 'Heading 3';

        if (currentHeading.value !== newHeading) currentHeading.value = newHeading;
      },
    });

    (editorRef.value as any).__tiptap__ = editor;
    editorInstance.value = editor;

    cleanup(() => {
      if (editorRef.value) {
        delete (editorRef.value as any).__tiptap__;
      }
      editor.destroy();
      editorInstance.value = null;
    });
  });

  const setHeading = $((level: 1 | 2 | 3) => {
    const editor = (editorRef.value as any)?.__tiptap__ || editorInstance.value;
    if (!editor) return;
    editor.chain().focus().toggleHeading({ level }).run();
    showHeadingDropdown.value = false;
  });

  const setParagraph = $(() => {
    const editor = (editorRef.value as any)?.__tiptap__ || editorInstance.value;
    if (!editor) return;
    editor.chain().focus().setParagraph().run();
    showHeadingDropdown.value = false;
  });

  const toggleFormat = $((format: string) => {
    const editor = editorInstance.value;
    if (!editor) return;

    switch (format) {
      case 'bold': editor.chain().focus().toggleBold().run(); break;
      case 'italic': editor.chain().focus().toggleItalic().run(); break;
      case 'strike': editor.chain().focus().toggleStrike().run(); break;
      case 'code': editor.chain().focus().toggleCode().run(); break;
      case 'underline': editor.chain().focus().toggleUnderline().run(); break;
      case 'bulletList': editor.chain().focus().toggleBulletList().run(); break;
      case 'orderedList': editor.chain().focus().toggleOrderedList().run(); break;
      case 'taskList': editor.chain().focus().toggleTaskList().run(); break;
      case 'blockquote': editor.chain().focus().toggleBlockquote().run(); break;
      case 'codeBlock': editor.chain().focus().toggleCodeBlock().run(); break;
      case 'undo': editor.chain().focus().undo().run(); break;
      case 'redo': editor.chain().focus().redo().run(); break;
    }
  });

  const addLink = $(() => {
    const url = prompt('Enter URL:');
    if (url) {
      editorInstance.value?.chain().focus().setLink({ href: url }).run();
    }
  });

  const addImage = $(() => {
    const url = prompt('Enter image URL:');
    if (url) {
      editorInstance.value?.chain().focus().setImage({ src: url }).run();
    }
  });

  const addVideo = $(() => {
    const url = prompt('Enter video URL (YouTube, Vimeo, or direct):');
    if (!url) return;

    if (url.includes('youtube.com') || url.includes('youtu.be')) {
      // Use TipTap's YouTube extension for proper embed rendering
      editorInstance.value?.chain().focus().setYoutubeVideo({ src: url }).run();
    } else if (url.includes('vimeo.com')) {
      const id = url.match(/vimeo\.com\/(\d+)/)?.[1];
      if (id) {
        const html = `<div style="position: relative; padding-bottom: 56.25%; height: 0; overflow: hidden;"><iframe src="https://player.vimeo.com/video/${id}" style="position: absolute; top: 0; left: 0; width: 100%; height: 100%;" frameborder="0" allowfullscreen></iframe></div>`;
        editorInstance.value?.chain().focus().insertContent(html).run();
      }
    } else {
      const html = `<video src="${url}" controls style="width: 100%; height: auto;"></video>`;
      editorInstance.value?.chain().focus().insertContent(html).run();
    }
  });



  return (
    <div style="position: relative;">
      <style>{`
        /* Toolbar - copying QuillJS style */
        .tiptap-toolbar {
          border: 1px solid var(--border);
          border-radius: ${borderRadius.md} ${borderRadius.md} 0 0;
          background: var(--surface-2);
          padding: ${spacing.sm};
          display: flex;
          flex-wrap: wrap;
          gap: 0.25rem;
          max-width: 100%;
          position: relative;
          z-index: 2;
        }
        
        .tiptap-toolbar-group {
          margin-right: 0 !important;
          display: inline-flex;
          flex-wrap: wrap;
          gap: 0.25rem;
          position: relative;
        }
        
        .tiptap-toolbar button,
        .tiptap-toolbar .tiptap-picker {
          flex-shrink: 0;
        }
        
        @media (max-width: 768px) {
          .tiptap-toolbar {
            gap: 0.5rem;
            padding: 0.5rem;
          }
          
          .tiptap-toolbar-group {
            gap: 0.25rem;
          }
        }

        /* Toolbar buttons */
        .tiptap-btn {
          width: 28px;
          height: 24px;
          background: transparent;
          border: none;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          color: var(--text-primary);
          padding: 0;
          position: relative;
        }

        .tiptap-btn:hover {
          color: var(--accent);
        }

        .tiptap-btn:disabled {
          opacity: 0.4;
          cursor: not-allowed;
        }

        .tiptap-btn.is-active {
          color: var(--accent);
        }

        .tiptap-btn svg {
          width: 18px;
          height: 18px;
        }

        /* Heading dropdown - QuillJS style */
        .tiptap-picker {
          position: relative;
        }

        .tiptap-picker-label {
          min-width: 100px;
          height: 24px;
          padding: 0 8px;
          background: var(--surface-2);
          border: none;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          color: var(--text-primary);
          font-size: ${typography.sizes.sm};
          position: relative;
        }

        .tiptap-picker-label:hover {
          color: var(--accent);
        }

        .tiptap-picker-options {
          position: absolute;
          top: 100%;
          left: 0;
          margin-top: 2px;
          background: var(--surface-2);
          border: 1px solid var(--border);
          border-radius: ${borderRadius.md};
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
          min-width: 120px;
          z-index: 50;
          padding: 4px 0;
        }

        .tiptap-picker-item {
          width: 100%;
          padding: 8px 12px;
          background: transparent;
          border: none;
          cursor: pointer;
          text-align: left;
          color: var(--text-primary);
          font-size: ${typography.sizes.sm};
          display: block;
        }

        .tiptap-picker-item:hover {
          background: var(--accent-soft);
          color: var(--accent);
        }

        /* Editor container */
        .tiptap-editor-container {
          border: 1px solid var(--border);
          border-top: none;
          border-radius: 0 0 ${borderRadius.md} ${borderRadius.md};
          background: var(--surface-1);
          font-family: inherit;
          font-size: ${typography.sizes.sm};
          position: relative;
          z-index: 1;
        }
        
        .tiptap-editor-content {
          min-height: 140px;
          height: 100%;
          color: var(--text-primary);
          padding: ${spacing.md};
          outline: none;
          overflow-y: auto;
          box-sizing: border-box;
        }

        /* Placeholder */
        .tiptap-editor-content p.is-editor-empty:first-child::before {
          content: "${placeholder}";
          color: var(--text-secondary);
          float: left;
          height: 0;
          pointer-events: none;
          font-style: normal;
        }

        /* Editor content styles */
        .tiptap-editor-content h1 { 
          font-size: 2em; 
          font-weight: 700; 
          margin: 1rem 0; 
          line-height: 1.2; 
        }
        
        .tiptap-editor-content h2 { 
          font-size: 1.5em; 
          font-weight: 600; 
          margin: 0.83rem 0; 
          line-height: 1.3; 
        }
        
        .tiptap-editor-content h3 { 
          font-size: 1.17em; 
          font-weight: 600; 
          margin: 0.67rem 0; 
          line-height: 1.4; 
        }
        
        .tiptap-editor-content p { 
          margin: 0.5rem 0; 
        }
        
        .tiptap-editor-content ul,
        .tiptap-editor-content ol { 
          padding-left: 2rem; 
          margin: 0.75rem 0; 
        }
        
        .tiptap-editor-content ul { 
          list-style-type: disc; 
        }
        
        .tiptap-editor-content ol { 
          list-style-type: decimal; 
        }
        
        .tiptap-editor-content li { 
          margin: 0.25rem 0;
          padding-left: 1.5em;
        }

        .tiptap-editor-content ul li::marker,
        .tiptap-editor-content ol li::marker {
          color: var(--text-primary);
        }
        
        .tiptap-editor-content code { 
          background: var(--field-fill); 
          padding: 0.2em 0.4em; 
          border-radius: 0.25rem; 
          font-size: 0.875em;
          font-family: 'Monaco', 'Courier New', monospace;
        }
        
        .tiptap-editor-content pre { 
          background: var(--surface-3); 
          color: var(--text-primary); 
          padding: 1rem; 
          border-radius: 0.5rem; 
          margin: 1rem 0; 
          overflow-x: auto;
          max-width: 100%;
          word-wrap: break-word;
          white-space: pre-wrap;
        }
        
        .tiptap-editor-content pre code { 
          background: none; 
          padding: 0; 
          color: inherit; 
        }
        
        .tiptap-editor-content blockquote { 
          border-left: 3px solid var(--border); 
          padding-left: 1rem; 
          margin: 1rem 0; 
          color: var(--text-secondary); 
        }
        
        .tiptap-editor-content strong { 
          font-weight: 700; 
        }
        
        .tiptap-editor-content em { 
          font-style: italic; 
        }
        
        .tiptap-editor-content s { 
          text-decoration: line-through; 
        }
        
        .tiptap-editor-content u { 
          text-decoration: underline; 
        }
        
        .tiptap-editor-content a { 
          color: var(--accent); 
          text-decoration: underline; 
        }
        
        .tiptap-editor-content img { 
          max-width: 100%; 
          height: auto; 
          border-radius: 0.5rem; 
          margin: 1rem 0;
          display: block;
        }
        
        .tiptap-editor-content video,
        .tiptap-editor-content iframe { 
          max-width: 100%;
          width: 100%; 
          height: auto;
          min-height: 400px;
          border-radius: 0.5rem; 
          margin: 1rem 0; 
          aspect-ratio: 16/9;
          display: block;
        }

        /* YouTube embed from TipTap extension */
        .tiptap-editor-content div[data-youtube-video] {
          margin: 1rem 0;
          max-width: 100%;
          overflow: hidden;
        }

        .tiptap-editor-content div[data-youtube-video] iframe {
          max-width: 100%;
          width: 100%;
          height: 480px;
          border-radius: 0.5rem;
          display: block;
        }

        /* Task List styles */
        .tiptap-editor-content ul[data-type="taskList"] {
          list-style-type: none;
          list-style: none;
          padding-left: 0;
          margin-left: 0;
        }

        .tiptap-editor-content ul[data-type="taskList"] li {
          display: flex;
          align-items: flex-start;
          gap: 0.75rem;
          list-style-type: none;
          list-style: none;
          padding-left: 0;
        }

        .tiptap-editor-content ul[data-type="taskList"] li::before,
        .tiptap-editor-content ul[data-type="taskList"] li::marker {
          display: none;
          content: '';
        }

        .tiptap-editor-content ul[data-type="taskList"] li > label {
          flex: 0 0 auto;
          margin: 0;
          padding: 0;
          user-select: none;
          display: flex;
          align-items: flex-start;
          line-height: 1;
          padding-top: 0.125rem;
        }

        .tiptap-editor-content ul[data-type="taskList"] li > div {
          flex: 1 1 auto;
          min-width: 0;
        }

        .tiptap-editor-content ul[data-type="taskList"] li > div > p {
          margin: 0;
        }

        .tiptap-editor-content ul[data-type="taskList"] input[type="checkbox"] {
          cursor: pointer;
          width: 1.25rem;
          height: 1.25rem;
          min-width: 1.25rem;
          min-height: 1.25rem;
          margin: 0;
          padding: 0;
          flex-shrink: 0;
        }
      `}</style>

      <div class="tiptap-toolbar">
        <div class="tiptap-toolbar-group">
          <div class="tiptap-picker">
            <button
              ref={dropdownButtonRef}
              type="button"
              class="tiptap-picker-label"
              onClick$={() => {
                showHeadingDropdown.value = !showHeadingDropdown.value;
              }}
            >
              {currentHeading.value}
              <LuChevronDown style="width:14px;height:14px;margin-left:4px;" />
            </button>
            {showHeadingDropdown.value && (
              <div class="tiptap-picker-options">
                <button type="button" class="tiptap-picker-item" onMouseDown$={(e) => e.preventDefault()} onClick$={() => setParagraph()}>Normal</button>
                <button type="button" class="tiptap-picker-item" onMouseDown$={(e) => e.preventDefault()} onClick$={() => setHeading(1)}>Heading 1</button>
                <button type="button" class="tiptap-picker-item" onMouseDown$={(e) => e.preventDefault()} onClick$={() => setHeading(2)}>Heading 2</button>
                <button type="button" class="tiptap-picker-item" onMouseDown$={(e) => e.preventDefault()} onClick$={() => setHeading(3)}>Heading 3</button>
              </div>
            )}
          </div>
        </div>

        <div class="tiptap-toolbar-group">
          <button class="tiptap-btn" onClick$={() => toggleFormat('bold')} title="Bold">
            <LuBold style="width:16px;height:16px;" />
          </button>
          <button class="tiptap-btn" onClick$={() => toggleFormat('italic')} title="Italic">
            <LuItalic style="width:16px;height:16px;" />
          </button>
          <button class="tiptap-btn" onClick$={() => toggleFormat('underline')} title="Underline">
            <LuUnderline style="width:16px;height:16px;" />
          </button>
          <button class="tiptap-btn" onClick$={() => toggleFormat('strike')} title="Strikethrough">
            <LuStrikethrough style="width:16px;height:16px;" />
          </button>
        </div>

        <div class="tiptap-toolbar-group">
          <button class="tiptap-btn" onClick$={() => toggleFormat('bulletList')} title="Bullet List">
            <LuList style="width:16px;height:16px;" />
          </button>
          <button class="tiptap-btn" onClick$={() => toggleFormat('orderedList')} title="Numbered List">
            <LuListOrdered style="width:16px;height:16px;" />
          </button>
          <button class="tiptap-btn" onClick$={() => toggleFormat('taskList')} title="Task List">
            <LuCheckSquare style="width:16px;height:16px;" />
          </button>
        </div>

        <div class="tiptap-toolbar-group">
          <button class="tiptap-btn" onClick$={() => toggleFormat('blockquote')} title="Blockquote">
            <LuQuote style="width:16px;height:16px;" />
          </button>
          <button class="tiptap-btn" onClick$={() => toggleFormat('codeBlock')} title="Code Block">
            <LuCode style="width:16px;height:16px;" />
          </button>
        </div>

        <div class="tiptap-toolbar-group">
          <button class="tiptap-btn" onClick$={addLink} title="Link">
            <LuLink style="width:16px;height:16px;" />
          </button>
          <button class="tiptap-btn" onClick$={addImage} title="Image">
            <LuImage style="width:16px;height:16px;" />
          </button>
          <button class="tiptap-btn" onClick$={addVideo} title="Video">
            <LuVideo style="width:16px;height:16px;" />
          </button>
        </div>

        <div class="tiptap-toolbar-group">
          <button class="tiptap-btn" onClick$={() => toggleFormat('undo')} disabled={!canUndo.value} title="Undo">
            <LuUndo style="width:16px;height:16px;" />
          </button>
          <button class="tiptap-btn" onClick$={() => toggleFormat('redo')} disabled={!canRedo.value} title="Redo">
            <LuRedo style="width:16px;height:16px;" />
          </button>
        </div>

        <div class="tiptap-toolbar-group" style={{ marginLeft: "auto" }}>
          <button
            type="button"
            class={`tiptap-btn ${isEnlarged.value ? "is-active" : ""}`}
            onClick$={toggleEnlarge$}
            title={isEnlarged.value ? "Collapse editor" : "Enlarge editor"}
          >
            <LuMaximize style="width:15px;height:15px;" />
          </button>
        </div>
      </div>

      <div
        class="tiptap-editor-container"
        style={{
          height: `${editorHeight.value}px`,
          minHeight: "160px",
          position: "relative",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div
          ref={editorRef}
          style={{
            flex: "1 1 auto",
            height: "100%",
            overflowY: "auto",
          }}
        />

        {/* Bottom Right Corner Resize Handle */}
        <div
          title="Drag to resize / Double-click to toggle enlarge"
          preventdefault:pointerdown
          onPointerDown$={handleResizePointerDown$}
          onDblClick$={toggleEnlarge$}
          style={{
            position: "absolute",
            right: "3px",
            bottom: "3px",
            width: "16px",
            height: "16px",
            cursor: "se-resize",
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "flex-end",
            color: isResizing.value ? "var(--accent)" : "var(--text-secondary)",
            opacity: isResizing.value ? 1 : 0.5,
            zIndex: 10,
            touchAction: "none",
            userSelect: "none",
          }}
        >
          <svg width="11" height="11" viewBox="0 0 11 11" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M10 2L2 10M10 6L6 10M10 10L10 10" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" />
          </svg>
        </div>
      </div>
    </div>
  );
});
