// src/routes/dashboard/shop/accounts/analytics/index.tsx
import { component$ } from "@builder.io/qwik";
import { AccountAnalytics } from "~/components/account/AccountAnalytics";

export default component$(() => {
  return <AccountAnalytics backUrl="/dashboard/shop/accounts/" />;
});
