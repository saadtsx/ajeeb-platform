"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { setDriverAvailabilityAction } from "@/server/actions/driver-shifts";
import { DriverOfflinePickupModal } from "./driver-offline-pickup-modal";

export function useDriverOfflinePickupGuard(locale: string) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const promptGoOnline = useCallback(() => {
    setOpen(true);
  }, []);

  async function goOnline() {
    setLoading(true);
    const result = await setDriverAvailabilityAction(locale, true);
    setLoading(false);
    if (!result?.error) {
      setOpen(false);
      router.refresh();
    }
  }

  const modal = (
    <DriverOfflinePickupModal
      locale={locale}
      open={open}
      loading={loading}
      onClose={() => setOpen(false)}
      onGoOnline={goOnline}
    />
  );

  return { modal, promptGoOnline };
}
