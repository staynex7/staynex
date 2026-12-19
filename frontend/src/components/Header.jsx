import { Link, useNavigate } from "react-router-dom";
import { Wallet, LogOut, LayoutDashboard } from "lucide-react";
import { sessionAuth } from "../api/client.js";

export default function Header({ user, onLogout }) {
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-40 bg-white/80 backdrop-blur-xl border-b border-ink/[0.07]">
      <div className="page-x py-3.5 flex items-center justify-between">
        <Link to="/" className="font-display text-2xl tracking-tight flex items-baseline" aria-label="StayNex home">
          <span className="font-semibold text-rust">stay</span>
          <span className="font-black text-ink">NEX</span>
          <span className="ml-0.5 w-1.5 h-1.5 rounded-full bg-gold self-end mb-1.5" aria-hidden="true" />
        </Link>

        <div className="flex items-center gap-2 sm:gap-4">
          {!user && (
            <>
              <Link to="/login" className="text-sm text-ink/70 hover:text-ink px-3 py-2">Log in</Link>
              <Link to="/signup" className="btn-primary !py-2">Sign up</Link>
            </>
          )}

          {user?.role === "student" && (
            <Link to="/dashboard" className="flex items-center gap-1.5 text-sm font-medium text-ink/80 hover:text-rust px-3 py-2 rounded-full hover:bg-ink/[0.04]">
              <Wallet size={15} /> My bookings
            </Link>
          )}

          {user?.role === "manager" && (
            <Link to="/manager" className="flex items-center gap-1.5 text-sm font-medium text-ink/80 hover:text-rust px-3 py-2 rounded-full hover:bg-ink/[0.04]">
              <LayoutDashboard size={15} /> Manager tools
            </Link>
          )}

          {user && (
            <button
              onClick={() => {
                sessionAuth.token = null;
                sessionAuth.user = null;
                onLogout();
                navigate("/");
              }}
              className="flex items-center gap-1.5 text-sm text-ink/50 hover:text-ink px-2 py-2"
            >
              <LogOut size={14} /> <span className="hidden sm:inline">Log out</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
