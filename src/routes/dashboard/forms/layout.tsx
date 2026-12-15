// src/routes/dashboard/forms/layout.tsx
//
// WHAT:  Context provider for all /dashboard/forms/* routes.
//        Loads all forms once, exposes via FormsContext.
//
// HOW:   useVisibleTask$ fetches listFormsIPC().
//        Child routes (index, [id]/edit, [id]/submissions) consume FormsContext.
//        refresh() re-fetches — called after create/delete/toggle.
//
// NOTE:  FormsBuilderCtx is provided at the ROOT layout (routes/layout.tsx)
//        so AppTopbar (also in the root layout) can read it. The [id]/edit page
//        syncs its local signals into that root context via useVisibleTask$.

import {
  component$, Slot, useContextProvider, createContextId,
  useStore, useVisibleTask$, $, type QRL,
} from "@builder.io/qwik";
import {
  listFormsIPC,
} from "~/lib/ipc";
import type { FormRow } from "~/lib/types";
import { beginSwrSync, getSwrData, setSwrData, subscribeSwrInvalidate } from "~/lib/app-swr-cache";

export interface FormsState {
  forms: FormRow[];
  loading: boolean;
  error: string;
  refresh: QRL<() => Promise<void>>;
}

export const FormsContext = createContextId<FormsState>("forms_context");

const FORMS_SWR_KEY = "forms:layout";

export default component$(() => {
  const cached = getSwrData<FormRow[]>(FORMS_SWR_KEY);
  const state = useStore<FormsState>({
    forms: cached || [],
    loading: !cached,
    error: "",
    refresh: $(async () => {}),
  });

  const fetchData = $(async (silent = false) => {
    const hasWarm = state.forms.length > 0 || Boolean(getSwrData<FormRow[]>(FORMS_SWR_KEY));
    if (!silent && !hasWarm) state.loading = true;
    state.error = "";
    const endSync = silent || hasWarm ? beginSwrSync(FORMS_SWR_KEY) : null;
    try {
      const formsRes = await listFormsIPC();
      state.forms = formsRes || [];
      setSwrData<FormRow[]>(FORMS_SWR_KEY, state.forms);
    } catch (e: any) {
      console.error("Failed to load forms data:", e);
      state.error = e.message || "An error occurred";
    } finally {
      state.loading = false;
      endSync?.();
    }
  });

  state.refresh = $(async () => { await fetchData(false); });

  useContextProvider(FormsContext, state);

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ cleanup }) => {
    const unsub = subscribeSwrInvalidate(["forms"], () => {
      fetchData(true);
    });
    cleanup(unsub);
    await fetchData(Boolean(getSwrData<FormRow[]>(FORMS_SWR_KEY)));
  });

  return (
    <>
      <Slot />
    </>
  );
});
