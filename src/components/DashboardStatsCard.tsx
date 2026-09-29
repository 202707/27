// src/components/DashboardStatsCard.tsx
//
// WHAT:  Legacy entrypoint for Dashboard Stats & Telemetry Cards.
// HOW:   Re-exports from modular ~/components/insights architecture where each
//        card is cleanly decoupled and maps 1:1 with its app from /apps.

export * from "./insights";
export { DashboardStatsCard as default } from "./insights";
