import { component$ } from "@builder.io/qwik";
import type { DocumentHead } from "@builder.io/qwik-city";
import InsightsComponent from "../insights/index";

export default component$(() => {
  return <InsightsComponent />;
});

export const head: DocumentHead = { title: "Analytics & Insights — BusinessKit" };

