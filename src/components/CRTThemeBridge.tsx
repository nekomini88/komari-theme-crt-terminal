import { useContext, useEffect } from "react";
import { usePublicInfo } from "@/contexts/PublicInfoContext";
import { ThemeContext, allowedAppearances, type Appearance } from "@/contexts/ThemeContext";

/** Applies the managed default appearance when the visitor has no local preference. */
export default function CRTThemeBridge() {
  const { publicInfo } = usePublicInfo();
  const { setAppearance } = useContext(ThemeContext);

  useEffect(() => {
    if (!publicInfo) return;
    const settings = publicInfo.theme_settings ?? {};
    if (!localStorage.getItem("appearance") && allowedAppearances.includes(settings.appearanceDefault)) {
      setAppearance(settings.appearanceDefault as Appearance);
    }
  }, [publicInfo, setAppearance]);

  return null;
}
