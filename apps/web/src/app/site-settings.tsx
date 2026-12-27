import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

type PublicSettings = {
  announcement: string | null;
  whatsappNumber: string | null;
  brandName: string;
  supportEmail: string | null;
  supportPhone: string | null;
  studioAddress: string | null;
  businessHours: string | null;
  isFixture: boolean;
};

const Settings = createContext<PublicSettings | null>(null);
export const useSiteSettings = () => useContext(Settings);

export function SiteSettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<PublicSettings | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/v1/site-settings", { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: PublicSettings | null) => {
        if (!controller.signal.aborted && data) setSettings(data);
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);


  return <Settings.Provider value={settings}>{children}</Settings.Provider>;
}
