# Build & Lint Status: Resolved

All 6 ESLint errors reported during build/lint have been resolved.

### Resolved Issues
1. **[`src/components/insights/AccountsCard.tsx`](file:///Users/2.o/businesskit/src/components/insights/AccountsCard.tsx)**:
   - Removed unused `expSeries` calculation.
2. **[`src/components/insights/CommunityCard.tsx`](file:///Users/2.o/businesskit/src/components/insights/CommunityCard.tsx)**:
   - Removed unused `timeRange` from component parameters while retaining `{ state?: RealAnalyticsState; timeRange?: AnalyticsTimeRange }` in the props contract.
3. **[`src/components/insights/ContentCard.tsx`](file:///Users/2.o/businesskit/src/components/insights/ContentCard.tsx)**:
   - Removed unused `timeRange` from component parameters while retaining `{ state?: RealAnalyticsState; timeRange?: AnalyticsTimeRange }` in the props contract.
4. **[`src/components/insights/ShopOrdersCard.tsx`](file:///Users/2.o/businesskit/src/components/insights/ShopOrdersCard.tsx)**:
   - Removed unused `timeRange` from component parameters while retaining `{ state?: RealAnalyticsState; timeRange?: AnalyticsTimeRange }` in the props contract.
5. **[`src/components/insights/SocialCard.tsx`](file:///Users/2.o/businesskit/src/components/insights/SocialCard.tsx)**:
   - Removed unused `timeRange` from component parameters while retaining `{ state?: RealAnalyticsState; timeRange?: AnalyticsTimeRange }` in the props contract.
6. **[`src/components/insights/types.ts`](file:///Users/2.o/businesskit/src/components/insights/types.ts)**:
   - Converted `let raw` to `const raw` on line 70 in `resolveTimeSeriesData`.

---

### Verification
- `npm run lint`: **0 errors, 0 warnings**
- `npm run build`: **Exit code 0** (SSG generated 323 pages, type checking and SSR bundles completed cleanly).
