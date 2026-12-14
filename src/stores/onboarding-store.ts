"use client";
import * as React from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { BranchInput, BusinessProfileInput, InviteRow, StarterProductInput } from "@/server/validation/onboarding";

type DraftState = {
  /** Whose draft this is, so a different person signing in on the same tab never sees it. */
  ownerId: string | null;
  profile: BusinessProfileInput | null;
  branch: BranchInput | null;
  invites: InviteRow[] | null;
  products: StarterProductInput[] | null;
  claim: (ownerId: string) => void;
  setProfile: (v: BusinessProfileInput) => void;
  setBranchStep: (branch: BranchInput, invites: InviteRow[]) => void;
  setProducts: (v: StarterProductInput[]) => void;
  clear: () => void;
};

const empty = { ownerId: null, profile: null, branch: null, invites: null, products: null };

/**
 * Wizard answers are kept in this browser tab (sessionStorage) until "Finish setup", which sends
 * everything to the server in one request so the business is created in a single transaction.
 */
export const useOnboardingStore = create<DraftState>()(
  persist(
    (set, get) => ({
      ...empty,
      claim: (ownerId) => { if (get().ownerId !== ownerId) set({ ...empty, ownerId }); },
      setProfile: (profile) => set({ profile }),
      setBranchStep: (branch, invites) => set({ branch, invites }),
      setProducts: (products) => set({ products }),
      clear: () => set({ ...empty }),
    }),
    { name: "stockwell-onboarding", storage: createJSONStorage(() => sessionStorage), skipHydration: true },
  ),
);

/** True once the saved draft has been read (after mount) and claimed for this user. */
export function useOnboardingReady(userId: string): boolean {
  const [ready, setReady] = React.useState(false);
  React.useEffect(() => {
    let cancelled = false;
    void Promise.resolve(useOnboardingStore.persist.rehydrate()).then(() => {
      useOnboardingStore.getState().claim(userId);
      if (!cancelled) setReady(true);
    });
    return () => { cancelled = true; };
  }, [userId]);
  return ready;
}
