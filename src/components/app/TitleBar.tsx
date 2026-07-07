import { component$ } from "@builder.io/qwik";

export default component$(() => {
  return (
    <div
      data-tauri-drag-region
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        height: "2rem",
        zIndex: 9999,
        background: "transparent",
      }}
    />
  );
});
