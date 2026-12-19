import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { Search, MapPin, ShieldCheck, ArrowUpRight, SlidersHorizontal, Footprints } from "lucide-react";
import { api } from "../api/client.js";
import { catOf } from "../categories.js";
import FilterPanel from "../components/FilterPanel.jsx";
import LoadingState from "../components/LoadingState.jsx";

const EMPTY_FILTERS = {
  minPrice: "", maxPrice: "", roomTypes: [], hostelAmenities: [], roomAmenities: [],
  rmInterests: [], rmSports: [], rmLifestyle: [], rmReligion: "",
};

export default function Browse({ category = "hostel" }) {
  const cat = catOf(category);
  const [hostels, setHostels] = useState(null); // null until the first response
  const [query, setQuery] = useState("");
  const [gender, setGender] = useState("any");
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [amenityOptions, setAmenityOptions] = useState({});
  const [roommateOptions, setRoommateOptions] = useState({});
  const reqId = useRef(0);

  // Switching tabs resets everything: each category has its own filter options.
  useEffect(() => {
    setHostels(null);
    setFilters(EMPTY_FILTERS);
    setQuery("");
    setGender("any");
    setAmenityOptions({});
    api.amenityOptions(category).then(setAmenityOptions).catch((err) => console.error("Couldn't load filters:", err.message));
    if (category === "hostel") {
      api.roommateOptions().then(setRoommateOptions).catch((err) => console.error("Couldn't load roommate filters:", err.message));
    }
  }, [category]);

  const activeFilterCount =
    (filters.minPrice ? 1 : 0) + (filters.maxPrice ? 1 : 0) + filters.roomTypes.length +
    filters.hostelAmenities.length + filters.roomAmenities.length + filters.rmInterests.length +
    filters.rmSports.length + filters.rmLifestyle.length + (filters.rmReligion ? 1 : 0);

  useEffect(() => {
    const id = ++reqId.current;
    setRefreshing(true);
    setLoadError("");
    api.browseHostels({ search: query, gender, category, ...filters })
      .then((rows) => { if (id === reqId.current) setHostels(rows); })
      .catch((err) => { if (id === reqId.current) setLoadError(err.message || "Couldn't load listings."); })
      .finally(() => { if (id === reqId.current) setRefreshing(false); });
  }, [query, gender, filters, category]);

  const list = hostels || [];

  return (
    <div>
      <Helmet>
        <title>{category === "hostel" ? "StayNex — Student Hostel Booking" : `${cat.label} — StayNex`}</title>
      </Helmet>

      <section className="relative overflow-hidden bg-sea text-white page-x pt-12 pb-14 sm:pt-16 sm:pb-20">
        <div aria-hidden="true" className="absolute -right-24 -top-24 w-96 h-96 rounded-full border border-white/10" />
        <div aria-hidden="true" className="absolute -right-10 -top-10 w-64 h-64 rounded-full border border-gold/25" />
        <div className="relative">
          <p className="eyebrow text-gold mb-4 flex items-center gap-2">
            <span className="w-6 h-px bg-gold" /> {cat.kicker}
          </p>
          <h1 className="font-display font-medium text-4xl sm:text-5xl lg:text-[3.4rem] text-white max-w-2xl leading-[1.05] mb-5">
            {cat.title}
          </h1>
          <p className="text-white/75 max-w-lg mb-8 leading-relaxed text-[15px]">{cat.lead}</p>

          <div className="flex flex-col sm:flex-row gap-3 max-w-2xl bg-white/10 backdrop-blur-md border border-white/15 rounded-[1.75rem] sm:rounded-full p-2">
            <div className="flex-1 flex items-center gap-2 bg-white rounded-full px-5 py-3 shadow-soft">
              <Search size={17} className="text-rust" />
              <label htmlFor="browse-search" className="sr-only">{cat.search}</label>
              <input
                id="browse-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={cat.search}
                className="flex-1 outline-none bg-transparent text-sm text-ink placeholder:text-ink/40"
              />
            </div>
            {cat.showGender && (
              <select
                aria-label="Gender" value={gender} onChange={(e) => setGender(e.target.value)}
                className="bg-white rounded-full px-5 py-3 text-sm text-ink/80 outline-none shadow-soft"
              >
                <option value="any">Any gender</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
            )}
            <button
              type="button" onClick={() => setShowFilters(true)}
              className="relative flex items-center justify-center gap-2 bg-gold text-deep font-semibold rounded-full px-6 py-3 text-sm hover:shadow-glow transition-shadow"
            >
              <SlidersHorizontal size={15} /> Filters
              {activeFilterCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 bg-ink text-white text-[10px] rounded-full w-5 h-5 flex items-center justify-center ring-2 ring-white">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </section>

      <section className="page-x py-10" aria-busy={refreshing}>
        <div className="flex items-baseline justify-between mb-6">
          <h2 className="font-display text-2xl text-ink">{cat.label}</h2>
          {hostels && <p className="text-sm text-ink/50">{list.length} {list.length === 1 ? "listing" : "listings"}</p>}
        </div>

        {!hostels && !loadError && <LoadingState message={`Loading ${cat.label.toLowerCase()}…`} />}

        {loadError && (
          <div className="text-center py-10">
            <p className="text-sm text-ink/60 mb-4">{loadError}</p>
            <button onClick={() => setFilters({ ...filters })} className="btn-primary">Try again</button>
          </div>
        )}

        {hostels && list.length === 0 && !loadError && (
          <div className="surface text-center py-16 px-6">
            <cat.icon size={30} className="mx-auto text-ink/20 mb-3" />
            <p className="text-ink/60 text-sm">{cat.empty}</p>
          </div>
        )}

        {/* Results stay on screen (dimmed) while a refetch runs, so the page never collapses and jumps. */}
        <div className={`grid gap-6 sm:grid-cols-2 xl:grid-cols-3 transition-opacity ${refreshing && hostels ? "opacity-60" : ""}`}>
          {list.map((h) => {
            const closest = h.landmark_distances && Object.keys(h.landmark_distances).length
              ? Object.entries(h.landmark_distances).sort((a, b) => a[1].minutes - b[1].minutes)[0]
              : null;
            const open = Number(h.open_beds);
            return (
              <Link
                key={h.id} to={`/hostels/${h.id}`}
                className="group surface overflow-hidden hover:-translate-y-1 hover:shadow-lift transition-all duration-300 block"
              >
                <div className="relative aspect-[16/10] bg-ink/[0.06] overflow-hidden">
                  {h.cover_photo ? (
                    <img src={h.cover_photo} alt={`${h.name} cover photo`} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" />
                  ) : (
                    <div className="w-full h-full grid place-items-center bg-gradient-to-br from-ink/[0.04] to-rust/10">
                      <cat.icon size={34} className="text-ink/20" />
                    </div>
                  )}
                  <span className={`absolute top-3 left-3 rounded-full px-3 py-1 text-[11px] font-semibold backdrop-blur-md ${
                    open > 0 ? "bg-white/90 text-forest" : "bg-deep/80 text-gold"
                  }`}>
                    {open > 0 ? `${open} ${open === 1 ? cat.space : cat.spaces} open` : "Full · waitlist"}
                  </span>
                  {h.verified && (
                    <span className="absolute top-3 right-3 grid place-items-center w-8 h-8 rounded-full bg-white/90 backdrop-blur-md" title="Verified by StayNex">
                      <ShieldCheck size={16} className="text-forest" />
                    </span>
                  )}
                </div>
                <div className="p-5">
                  <h3 className="font-display text-xl text-ink leading-snug">{h.name}</h3>
                  <p className="text-xs text-ink/55 flex items-center gap-1 mt-1">
                    <MapPin size={12} /> {h.area}
                    {cat.showGender && <span className="ml-2 uppercase font-mono text-[10px] tracking-wider text-ink/45">· {h.gender_policy}</span>}
                  </p>
                  {closest && (
                    <p className="text-xs text-forest mt-2 flex items-center gap-1">
                      <Footprints size={12} /> {closest[1].minutes} min walk to {closest[0]}
                    </p>
                  )}
                  <div className="flex items-end justify-between mt-5 pt-4 border-t border-ink/[0.07]">
                    <div>
                      <p className="text-[10px] uppercase tracking-widest text-ink/40">From</p>
                      <p className="font-display text-xl text-ink">
                        ₵{Number(h.from_price || 0).toLocaleString()}<span className="text-xs font-sans text-ink/45">{cat.per}</span>
                      </p>
                    </div>
                    <span className="grid place-items-center w-9 h-9 rounded-full bg-ink/[0.05] text-ink group-hover:bg-gold group-hover:text-deep transition-colors">
                      <ArrowUpRight size={16} />
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {showFilters && (
        <FilterPanel
          filters={filters} setFilters={setFilters} cat={cat}
          amenityOptions={amenityOptions} roommateOptions={roommateOptions}
          onClose={() => setShowFilters(false)}
        />
      )}
    </div>
  );
}
