import { component$, Slot, useContextProvider, createContextId, useStore, useVisibleTask$, $, QRL } from "@builder.io/qwik";
import { getJobListingsIPC, getJobApplicationsIPC, getJobAnalyticsIPC, aggregateJobAnalyticsIPC, getCmsCategoryAnalytics } from "~/lib/ipc";
import type { JobListingRow, JobApplicationRow, JobAnalyticsRow } from "~/lib/types";
import { beginSwrSync, getSwrData, setSwrData, subscribeSwrInvalidate } from "~/lib/app-swr-cache";

export interface JobsState {
  jobs: JobListingRow[];
  applications: JobApplicationRow[];
  analyticsData: JobAnalyticsRow[];
  stats: any;
  loading: boolean;
  error: string;
  refresh: QRL<() => Promise<void>>;
}

export const JobsContext = createContextId<JobsState>("jobs_context");

const JOBS_SWR_KEY = "jobs:layout";

interface JobsSwrSnapshot {
  jobs: JobListingRow[];
  applications: JobApplicationRow[];
  analyticsData: JobAnalyticsRow[];
  stats: any;
}

export default component$(() => {
  const cached = getSwrData<JobsSwrSnapshot>(JOBS_SWR_KEY);
  const state = useStore<JobsState>({
    jobs: cached?.jobs || [],
    applications: cached?.applications || [],
    analyticsData: cached?.analyticsData || [],
    stats: cached?.stats ?? null,
    loading: !cached,
    error: "",
    refresh: $(async () => {}),
  });

  const fetchData = $(async (silent = false) => {
    const hasWarm = !state.loading || state.jobs.length > 0;
    if (!silent && !hasWarm) state.loading = true;
    const endSync = silent || hasWarm ? beginSwrSync(JOBS_SWR_KEY) : null;
    try {
      aggregateJobAnalyticsIPC(false).catch(e => console.error("Aggregation failed:", e));

      const [jobsRes, appsRes, analyticsRes, statsRes] = await Promise.all([
        getJobListingsIPC(),
        getJobApplicationsIPC().catch(() => []),
        getJobAnalyticsIPC().catch(() => []),
        getCmsCategoryAnalytics("jobs").catch(() => null),
      ]);

      state.jobs = jobsRes || [];
      state.applications = appsRes || [];
      state.analyticsData = analyticsRes || [];
      state.stats = statsRes;
      setSwrData<JobsSwrSnapshot>(JOBS_SWR_KEY, {
        jobs: state.jobs,
        applications: state.applications,
        analyticsData: state.analyticsData,
        stats: state.stats,
      });
    } catch (e: any) {
      console.error("Failed to load jobs data:", e);
      state.error = e.message || "An error occurred";
    } finally {
      state.loading = false;
      endSync?.();
    }
  });

  state.refresh = $(async () => { await fetchData(false); });

  useContextProvider(JobsContext, state);

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ cleanup }) => {
    const unsub = subscribeSwrInvalidate(["jobs"], () => {
      fetchData(true);
    });
    cleanup(unsub);
    await fetchData(Boolean(getSwrData<JobsSwrSnapshot>(JOBS_SWR_KEY)));
  });

  return (
    <>
      <Slot />
    </>
  );
});
