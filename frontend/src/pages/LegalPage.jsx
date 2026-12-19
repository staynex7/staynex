import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import { useSiteSettings } from "../hooks/useSiteSettings.js";
import LoadingState from "../components/LoadingState.jsx";

const PAGES = {
  terms: { title: "Terms of Service", field: "terms" },
  privacy: { title: "Privacy Policy", field: "privacy" },
  refund: { title: "Cancellation & Refund Policy", field: "refund" },
};

// Plain text from the admin editor: blank line = new paragraph, "# " = heading.
function Body({ text }) {
  return String(text || "").split(/\n{2,}/).map((block, i) => {
    const b = block.trim();
    if (!b) return null;
    if (b.startsWith("# ")) return <h2 key={i} className="font-display text-xl text-ink mt-8 mb-2">{b.slice(2)}</h2>;
    return <p key={i} className="text-sm text-ink/70 leading-relaxed mb-4 whitespace-pre-line">{b}</p>;
  });
}

export default function LegalPage({ page }) {
  const settings = useSiteSettings();
  const meta = PAGES[page];
  return (
    <div className="px-6 sm:px-10 py-10 max-w-2xl mx-auto">
      <Helmet><title>{meta.title} · StayNex</title></Helmet>
      <h1 className="font-display text-3xl text-ink mb-6">{meta.title}</h1>
      {!settings ? <LoadingState message="Loading…" /> : (
        <>
          <Body text={settings[meta.field]} />
          {(settings.supportEmail || settings.supportPhone) && (
            <p className="text-sm text-ink/60 mt-8 border-t border-ink/10 pt-4">
              Questions? {settings.supportEmail && <a className="text-rust hover:underline" href={`mailto:${settings.supportEmail}`}>{settings.supportEmail}</a>}
              {settings.supportEmail && settings.supportPhone && " · "}
              {settings.supportPhone && <a className="text-rust hover:underline" href={`tel:${settings.supportPhone}`}>{settings.supportPhone}</a>}
            </p>
          )}
        </>
      )}
      <Link to="/" className="inline-block mt-8 text-sm text-rust hover:underline">← Back to hostels</Link>
    </div>
  );
}
