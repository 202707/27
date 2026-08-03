import { component$, useSignal, useVisibleTask$, Slot } from "@builder.io/qwik";

interface MobileDockProps {
  class?: string;
}

export const MobileDock = component$<MobileDockProps>((props) => {
  const isHidden = useSignal(false);
  const lastScrollY = useSignal(0);

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(() => {
    const scrollContainer = document.querySelector(".app-content");
    if (!scrollContainer) return;

    const handleScroll = () => {
      const currentScrollY = scrollContainer.scrollTop;
      if (currentScrollY > lastScrollY.value + 12 && currentScrollY > 40) {
        // Scrolling down -> hide dock like Apple iOS/macOS
        isHidden.value = true;
      } else if (currentScrollY < lastScrollY.value - 8 || currentScrollY <= 20) {
        // Scrolling up or at top -> reveal dock
        isHidden.value = false;
      }
      lastScrollY.value = currentScrollY;
    };

    scrollContainer.addEventListener("scroll", handleScroll, { passive: true });
    return () => scrollContainer.removeEventListener("scroll", handleScroll);
  });

  return (
    <div
      class={`tabs-mobile-dock ${isHidden.value ? "dock-hidden" : ""} ${props.class || ""}`}
    >
      <Slot />
    </div>
  );
});
