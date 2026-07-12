import { component$, Slot, useContext, useTask$, useContextProvider, useStore } from "@builder.io/qwik";
import { useLocation } from "@builder.io/qwik-city";
import { CommunityCtx } from "~/lib/community-context";
import { CommunityStateContext } from "../layout";

export default component$(() => {
  const loc = useLocation();
  const globalStore = useContext(CommunityStateContext);
  const communityId = loc.params.communityId;

  const commCtx = useStore({
    communityTitle: ""
  });
  useContextProvider(CommunityCtx, commCtx);

  useTask$(({ track }) => {
    track(() => communityId);
    track(() => globalStore.communities);
    const existing = globalStore.communities.find(c => c.id === communityId);
    if (existing) {
      commCtx.communityTitle = existing.name;
    } else {
      commCtx.communityTitle = "";
    }
  });

  return <Slot />;
});
