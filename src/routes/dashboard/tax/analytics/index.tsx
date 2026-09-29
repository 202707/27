// src/routes/dashboard/tax/analytics/index.tsx
import { component$ } from "@builder.io/qwik";
import { TaxAnalytics } from "~/components/account/TaxAnalytics";

export default component$(() => {
  return <TaxAnalytics backUrl="/dashboard/tax/" />;
});
