// src/routes/dashboard/agents/analytics/index.tsx
import { component$, useSignal, useVisibleTask$, $ } from "@builder.io/qwik";
import { type DocumentHead } from "@builder.io/qwik-city";
import { getAgentAnalytics } from "~/lib/ipc";
import type { AgentAnalytics } from "~/lib/types";
import { AgentAnalyticsView } from "~/components/AgentAnalyticsView";

export default component$(() => {
  const analyticsData = useSignal<AgentAnalytics | null>(null);
  const isLoading = useSignal(true);

  const fetchAnalytics = $(async () => {
    isLoading.value = true;
    try {
      const data = await getAgentAnalytics();
      analyticsData.value = data;
    } catch (e) {
      console.error("Failed to load agent analytics:", e);
    } finally {
      isLoading.value = false;
    }
  });

  // Automatically trigger live aggregation and 90-day pruning on page visit
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(() => {
    fetchAnalytics();
  });

  return (
    <AgentAnalyticsView
      data={analyticsData.value}
      onRefresh$={fetchAnalytics}
      isLoading={isLoading.value}
    />
  );
});

export const head: DocumentHead = {
  title: "Agent Analytics & Token Spend — BusinessKit",
  meta: [
    {
      name: "description",
      content: "Detailed insights into AI agent spend, token consumption, and staff operations.",
    },
  ],
};
