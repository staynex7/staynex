import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { ArrowLeft, MapPin, ShieldCheck, LayoutGrid, BedDouble } from "lucide-react";
import { api, sessionAuth } from "../api/client.js";
import BedGrid from "../components/BedGrid.jsx";
import ReservationModal from "../components/ReservationModal.jsx";
import LoadingState from "../components/LoadingState.jsx";
import MediaGallery from "../components/MediaGallery.jsx";
import NotFound from "./NotFound.jsx";
import { catOf } from "../categories.js";
import { useSiteSettings } from "../hooks/useSiteSettings.js";

export default function HostelDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const settings = useSiteSettings();
  const [hostel, setHostel] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [notFound, setNotFound] = useState(false);
  const [reserving, setReserving] = useState(null); // { room, bed }
  const [waitlistNotice, setWaitlistNotice] = useState(null);

  function load() {
    setLoadError("");
    setNotFound(false);
    setHostel(null);
    api.getHostel(id)
      .then(setHostel)
      .catch((err) => {
        if (err.status === 404) setNotFound(true);
        else setLoadError(err.message || "Couldn't load this hostel.");
      });
  }

  useEffect(load, [id]);

  async function handleSelectRoom(room, isFull) {
    if (!sessionAuth.token) {
      navigate("/login", { state: { redirectTo: `/hostels/${id}` } });
      return;
    }
    if (isFull) {
      await api.joinWaitlist(room.id);
      setWaitlistNotice(`You're on the waitlist for ${room.room_code}. We'll text you the moment a bed frees up.`);
      return;
    }
    const openBed = room.beds.find((b) => b.status === "available");
    setReserving({ room, bed: openBed });
  }

  if (notFound) {
    return <NotFound title="We couldn't find that hostel" message="It may have been removed, or the link is incorrect. Browse available hostels instead." />;
  }

  if (loadError) {
    return (
      <div className="page-x py-16 text-center">
        <p className="text-sm text-ink/60 mb-4">{loadError}</p>
        <button
          onClick={load}
          className="bg-ink text-paper rounded-full px-5 py-2 text-sm font-medium hover:bg-rust"
        >
          Try again
        </button>
      </div>
    );
  }

  if (!hostel) return <LoadingState message="Loading hostel…" fullPage />;

  const openBeds = hostel.rooms.reduce(
    (n, r) => n + r.beds.filter((b) => b.status === "available").length,
    0
  );

  const cat = catOf(hostel.category);
  const noun = { hostel: "Student Hostel", storage: "Storage", apartment: "Apartment" }[cat.key];
  const pageTitle = `${hostel.name} — ${noun} in ${hostel.area} | StayNex`;
  const pageDescription = `Reserve a ${cat.space} at ${hostel.name} in ${hostel.area}. View prices and amenities and reserve online with a flexible deposit.`;

  return (
    <div>
      <Helmet>
        <title>{pageTitle}</title>
        <meta name="description" content={pageDescription} />
        <link rel="canonical" href={`https://staynex.vercel.app/hostels/${id}`} />
        <meta property="og:title" content={pageTitle} />
        <meta property="og:description" content={pageDescription} />
        <meta property="og:type" content="website" />
        {hostel.media?.[0]?.url && <meta property="og:image" content={hostel.media[0].url} />}
        <script type="application/ld+json">
          {JSON.stringify({
            "@context": "https://schema.org",
            "@type": "LodgingBusiness",
            name: hostel.name,
            address: hostel.area,
            image: hostel.media?.[0]?.url,
          })}
        </script>
      </Helmet>

      <div className="page-x pt-6">
        <Link to={cat.path} className="inline-flex items-center gap-1.5 text-sm text-ink/60 hover:text-ink mb-6 bg-white border border-ink/10 rounded-full px-4 py-2 shadow-soft">
          <ArrowLeft size={15} /> Back to {cat.label.toLowerCase()}
        </Link>
        {!hostel.verified && (
          <p role="status" className="text-sm bg-gold/15 text-[#7a5c14] rounded-lg px-4 py-3 mb-4">
            This listing is awaiting StayNex verification. It isn't listed publicly and can't take bookings yet.
          </p>
        )}
      </div>

      <div className="page-x pb-4 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h2 className="font-display text-3xl sm:text-4xl text-ink">{hostel.name}</h2>
            {hostel.verified && <ShieldCheck size={20} className="text-forest" />}
          </div>
          <p className="text-sm text-ink/50 flex items-center gap-1"><MapPin size={13} /> {hostel.area}</p>
          {hostel.landmark_distances && Object.keys(hostel.landmark_distances).length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {Object.entries(hostel.landmark_distances)
                .sort((a, b) => a[1].minutes - b[1].minutes)
                .map(([name, d]) => (
                  <span key={name} className="text-xs px-2.5 py-1 rounded-full bg-forest/10 text-forest">
                    {d.minutes} min walk to {name}
                  </span>
                ))}
            </div>
          )}
        </div>
        <div className="flex gap-1.5 flex-wrap">
          {(hostel.includes || []).map((i) => (
            <span key={i} className="inline-flex rounded-full px-2.5 py-1 text-[11px] font-mono uppercase bg-ink/[0.06] text-ink/70">
              {i}
            </span>
          ))}
        </div>
      </div>

      {hostel.media && hostel.media.length > 0 && (
        <div className="page-x mb-4">
          <MediaGallery initialItems={hostel.media} managerMode={false} altLabel={`${hostel.name} photo`} />
        </div>
      )}

      {hostel.additional_info && (
        <div className="page-x mb-4">
          <div className="surface p-5">
            <p className="font-mono text-[11px] uppercase tracking-wide text-ink/50 mb-1.5">Good to know</p>
            <p className="text-sm text-ink/70 whitespace-pre-wrap">{hostel.additional_info}</p>
          </div>
        </div>
      )}

      {waitlistNotice && (
        <div className="page-x">
          <p className="bg-gold/10 text-[#7a5c14] text-sm rounded-lg px-4 py-3 mb-4">{waitlistNotice}</p>
        </div>
      )}

      <div className="page-x pb-10 grid lg:grid-cols-[1fr_280px] gap-8 mt-2">
        <div>
          <div className="flex items-center gap-2 mb-3">
            <LayoutGrid size={16} className="text-rust" />
            <h3 className="font-mono text-xs uppercase tracking-wide text-ink/60">
              Live availability — {openBeds} {openBeds === 1 ? cat.space : cat.spaces} open
            </h3>
          </div>
          <BedGrid rooms={hostel.rooms} onSelectRoom={handleSelectRoom} cat={cat} />
          <div className="flex items-center gap-4 mt-4 text-xs text-ink/50">
            <span className="flex items-center gap-1.5"><BedDouble size={13} className="text-forest" /> Available</span>
            <span className="flex items-center gap-1.5"><BedDouble size={13} className="text-ink/25" /> Taken</span>
          </div>
        </div>

        <aside className="surface p-6 h-fit lg:sticky lg:top-24">
          <h4 className="font-mono text-xs uppercase tracking-wide text-ink/50 mb-3">Deposit policy</h4>
          <p className="text-sm text-ink/60 leading-relaxed">
            {Math.round(hostel.deposit_pct * 100)}% deposit due to reserve, balance due before
            move-in or drop-off. A ₵{settings?.serviceFee ?? 50} non-refundable service fee applies at checkout.{" "}
            <Link to="/refund-policy" className="text-rust hover:underline">Refund policy</Link>
          </p>
        </aside>
      </div>

      {reserving && (
        <ReservationModal
          room={reserving.room}
          cat={cat}
          bed={reserving.bed}
          onClose={() => setReserving(null)}
          onBooked={() => navigate("/dashboard")}
        />
      )}
    </div>
  );
}
