// src/lib/table-sticky.ts
//
// Shared mobile horizontal scroll helper for wide tables that pin the right
// Action column on initial load and unpin immediately as soon as the user
// begins sliding horizontally.

export function registerScrollUnpinListener(
  attrName: string,
  onScrollChange: (scrolled: boolean) => void,
): () => void {
  if (typeof document === "undefined") return () => {};

  const handleCaptureScroll = (ev: Event) => {
    const target = ev.target as HTMLElement | null;
    if (!target || target.getAttribute?.(attrName) !== "true") return;
    const scrolled = target.scrollLeft > 1;
    target.setAttribute("data-scrolled", scrolled ? "true" : "false");
    onScrollChange(scrolled);
  };

  document.addEventListener("scroll", handleCaptureScroll, { capture: true, passive: true });
  return () => {
    document.removeEventListener("scroll", handleCaptureScroll, { capture: true });
  };
}
