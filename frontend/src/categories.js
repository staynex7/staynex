import { Building2, Package, Home, DoorClosed } from "lucide-react";

// One source of truth for how each listing kind is named and routed in the UI.
export const CATEGORIES = {
  hostel: {
    key: "hostel", path: "/", label: "Hostels", icon: Building2,
    blurb: "Beds in student hostels",
    unit: "room", space: "bed", spaces: "beds", per: "/yr", period: "Full year",
    kicker: "Hostels near campus",
    title: "Reserve your room with ease.",
    lead: "All rooms here are verified.",
    search: "Search hostel or area",
    showGender: true, showRoommates: true,
    empty: "No hostels match that search yet.",
  },
  storage: {
    key: "storage", path: "/storage", label: "Storage", icon: Package,
    blurb: "Keep luggage safe over vacations",
    unit: "unit", space: "slot", spaces: "slots", per: "/period", period: "Storage period",
    kicker: "Vacation & long-term storage",
    title: "Reserve your storage with ease.",
    lead: "All storage here is verified.",
    search: "Search storage or area",
    showGender: false, showRoommates: false,
    empty: "No storage listings yet. Check back soon.",
  },
  apartment: {
    key: "apartment", path: "/apartments", label: "Apartments", icon: Home,
    blurb: "For graduates, interns & more",
    unit: "apartment type", space: "unit", spaces: "units", per: "/yr", period: "Full year",
    kicker: "Graduates · interns · young professionals",
    title: "Reserve your apartment with ease.",
    lead: "All apartments here are verified.",
    search: "Search apartment or area",
    showGender: false, showRoommates: false,
    empty: "No apartments listed yet. Check back soon.",
  },
  selfcontained: {
    key: "selfcontained", path: "/self-contained", label: "Self-contained rooms", icon: DoorClosed,
    blurb: "Everything private, in the room",
    unit: "room", space: "room", spaces: "rooms", per: "/yr", period: "Full year",
    kicker: "Private bathroom · private space",
    title: "Reserve your self-contained room with ease.",
    lead: "All rooms here are verified.",
    search: "Search room or area",
    showGender: true, showRoommates: false,
    empty: "No self-contained rooms listed yet. Check back soon.",
  },
};

export const CATEGORY_LIST = ["hostel", "selfcontained", "apartment", "storage"].map((k) => CATEGORIES[k]); // sidebar tabs, in order
// Kinds a landlord can create a listing as. "Self-contained" is a view, not a kind.
export const LISTING_KINDS = [CATEGORIES.hostel, CATEGORIES.storage, CATEGORIES.apartment];
export const catOf = (k) => CATEGORIES[k] || CATEGORIES.hostel;
