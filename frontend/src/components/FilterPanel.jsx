import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import AmenityChips from "./AmenityChips.jsx";


export default function FilterPanel({ filters, setFilters, amenityOptions, roommateOptions = {}, cat, onClose }) {
  const panelRef = useRef(null);

  // Keep the latest onClose in a ref: the parent passes a new inline function on every
  // render, and depending on it here re-ran the focus call (jumping the panel to its top)
  // each time a filter changed. Focus happens once, on open.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => {
    panelRef.current?.focus();
    function onKeyDown(e) {
      if (e.key === "Escape") onCloseRef.current();
    }
    document.addEventListener("keydown", onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden"; // page behind must not scroll or reflow
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  function toggleFrom(key, item) {
    setFilters((f) => ({
      ...f,
      [key]: f[key].includes(item) ? f[key].filter((x) => x !== item) : [...f[key], item],
    }));
  }

  function clearAll() {
    setFilters({
      minPrice: "", maxPrice: "", roomTypes: [], hostelAmenities: [], roomAmenities: [],
      rmInterests: [], rmSports: [], rmLifestyle: [], rmReligion: "",
    });
  }

  return (
    <div className="fixed inset-0 bg-ink/50 backdrop-blur-sm flex items-end sm:items-center justify-center z-50">
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Filters"
        tabIndex={-1}
        className="bg-white rounded-t-3xl sm:rounded-3xl shadow-lift w-full sm:max-w-md max-h-[85vh] overflow-y-auto overscroll-contain p-6 outline-none"
      >
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-display text-xl text-ink">Filters</h2>
          <button type="button" onClick={onClose} aria-label="Close filters" className="text-ink/40 hover:text-ink outline-none focus-visible:ring-2 focus-visible:ring-rust rounded p-1">
            <X size={20} />
          </button>
        </div>

        <div className="space-y-6">
          {(cat.key === "hostel" || cat.key === "apartment") && (
            <button
              type="button" aria-pressed={filters.roomAmenities.includes("Self-contained")}
              onClick={() => toggleFrom("roomAmenities", "Self-contained")}
              className={`w-full text-left rounded-2xl border px-4 py-3 transition-colors ${
                filters.roomAmenities.includes("Self-contained") ? "bg-ink text-white border-ink" : "bg-white border-ink/15 hover:border-rust/50"}`}
            >
              <span className="block font-display text-sm">Self-contained room</span>
              <span className={`block text-xs mt-0.5 ${filters.roomAmenities.includes("Self-contained") ? "text-white/70" : "text-ink/50"}`}>
                Everything private, inside the room
              </span>
            </button>
          )}

          <div>
            <p className="font-display text-sm text-ink mb-2">Price range (₵{cat.per})</p>
            <div className="flex items-center gap-2">
              <label htmlFor="f-min" className="sr-only">Minimum price</label>
              <input
                id="f-min" type="number" min="0" placeholder="Min" value={filters.minPrice}
                onChange={(e) => setFilters((f) => ({ ...f, minPrice: e.target.value }))}
                className="w-full border border-ink/15 rounded-lg px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-rust"
              />
              <span className="text-ink/40 text-sm">—</span>
              <label htmlFor="f-max" className="sr-only">Maximum price</label>
              <input
                id="f-max" type="number" min="0" placeholder="Max" value={filters.maxPrice}
                onChange={(e) => setFilters((f) => ({ ...f, maxPrice: e.target.value }))}
                className="w-full border border-ink/15 rounded-lg px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-rust"
              />
            </div>
          </div>

          <div>
            <p className="font-display text-sm text-ink mb-2">{(cat.key === "hostel" || cat.key === "selfcontained") ? "Room type" : "Type"}</p>
            <AmenityChips
              options={amenityOptions.roomTypes || []}
              selected={filters.roomTypes}
              onToggle={(item) => toggleFrom("roomTypes", item)}
            />
          </div>

          {amenityOptions.hostelAmenities?.length > 0 && (
            <div>
              <p className="font-display text-sm text-ink mb-2">{(cat.key === "hostel" || cat.key === "selfcontained") ? "Hostel amenities" : "Amenities"}</p>
              <AmenityChips
                options={amenityOptions.hostelAmenities}
                selected={filters.hostelAmenities}
                onToggle={(item) => toggleFrom("hostelAmenities", item)}
              />
            </div>
          )}

          {amenityOptions.roomAmenities?.length > 0 && (
            <div>
              <p className="font-display text-sm text-ink mb-2">{(cat.key === "hostel" || cat.key === "selfcontained") ? "Room amenities" : "Unit amenities"}</p>
              <AmenityChips
                options={amenityOptions.roomAmenities.filter((a) => a !== "Self-contained")}
                selected={filters.roomAmenities}
                onToggle={(item) => toggleFrom("roomAmenities", item)}
              />
            </div>
          )}

          {cat.showRoommates && roommateOptions.interests?.length > 0 && (
            <div className="border-t border-ink/10 pt-6">
              <p className="font-display text-base text-ink mb-1">Roommates</p>
              <p className="text-xs text-ink/50 mb-4">
                Show hostels where a current resident (who opted in) matches. Anonymous — you only see that a match exists.
              </p>
              <div className="space-y-4">
                <AmenityChips label="Likes" options={roommateOptions.interests} selected={filters.rmInterests} onToggle={(i) => toggleFrom("rmInterests", i)} />
                <AmenityChips label="Sport interests" options={roommateOptions.sports} selected={filters.rmSports} onToggle={(i) => toggleFrom("rmSports", i)} />
                <AmenityChips label="Lifestyle" options={roommateOptions.lifestyle} selected={filters.rmLifestyle} onToggle={(i) => toggleFrom("rmLifestyle", i)} />
                <AmenityChips
                  label="Religion"
                  options={roommateOptions.religions}
                  selected={filters.rmReligion ? [filters.rmReligion] : []}
                  onToggle={(r) => setFilters((f) => ({ ...f, rmReligion: f.rmReligion === r ? "" : r }))}
                />
              </div>
            </div>
          )}
        </div>

        <div className="flex gap-2 mt-6 sticky bottom-0 bg-white pt-3 -mb-1 pb-1">
          <button
            type="button"
            onClick={clearAll}
            className="flex-1 border border-rust/40 text-rust rounded-full py-2.5 text-sm font-medium hover:bg-rust/5 outline-none focus-visible:ring-2 focus-visible:ring-rust"
          >
            Clear selections
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 bg-ink text-paper rounded-full py-2.5 text-sm font-medium hover:bg-rust outline-none focus-visible:ring-2 focus-visible:ring-rust"
          >
            Show results
          </button>
        </div>
      </div>
    </div>
  );
}
