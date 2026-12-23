import { NavLink } from "react-router-dom";
import { CATEGORY_LIST } from "../categories.js";
import { useSiteSettings } from "../hooks/useSiteSettings.js";

// Shown until the admin's tab settings arrive (storage is off by default).
const DEFAULT_TABS = { hostels: true, selfcontained: true, apartments: true, storage: false };
const TAB_KEY = { hostel: "hostels", selfcontained: "selfcontained", apartment: "apartments", storage: "storage" };
export function useVisibleTabs() {
  const settings = useSiteSettings();
  const tabs = settings?.tabs || DEFAULT_TABS;
  return { loaded: !!settings, tabs: CATEGORY_LIST.filter((c) => tabs[TAB_KEY[c.key]]) };
}

/**
 * Category switcher. Desktop: sticky left rail. Mobile: a scrollable pill bar
 * pinned under the header so the three sections are always one tap away.
 */
export default function Sidebar() {
  const { tabs } = useVisibleTabs();
  return (
    <>
      {/* Desktop rail */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-ink/[0.07] bg-white/50">
        <nav aria-label="Browse by category" className="sticky top-[65px] p-5 space-y-1.5">
          <p className="eyebrow text-ink/40 px-3 pb-2">Browse</p>
          {tabs.map((c) => (
            <NavLink
              key={c.key} to={c.path} end
              className={({ isActive }) =>
                `group flex items-center gap-3 rounded-2xl px-3 py-3 transition-all ${
                  isActive ? "bg-ink text-white shadow-lift" : "text-ink/75 hover:bg-ink/[0.05]"
                }`}
            >
              {({ isActive }) => (
                <>
                  <span className={`grid place-items-center w-9 h-9 rounded-xl shrink-0 ${isActive ? "bg-white/15 text-gold" : "bg-ink/[0.06] text-rust group-hover:bg-white"}`}>
                    <c.icon size={18} strokeWidth={1.9} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold leading-tight">{c.label}</span>
                    <span className={`block text-[11px] leading-snug mt-0.5 ${isActive ? "text-white/65" : "text-ink/45"}`}>{c.blurb}</span>
                  </span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
      </aside>

      {/* Mobile pills */}
      <nav aria-label="Browse by category" className="lg:hidden sticky top-[57px] z-30 bg-paper/90 backdrop-blur border-b border-ink/[0.07] page-x py-2.5 flex gap-2 overflow-x-auto">
        {tabs.map((c) => (
          <NavLink
            key={c.key} to={c.path} end
            className={({ isActive }) =>
              `flex items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                isActive ? "bg-ink text-white shadow-soft" : "bg-white text-ink/70 border border-ink/10"
              }`}
          >
            <c.icon size={15} /> {c.label}
          </NavLink>
        ))}
      </nav>
    </>
  );
}
