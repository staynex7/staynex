import { Building2, Package, Home } from "lucide-react";

// One source of truth for how each listing kind is named and routed in the UI.
export const CATEGORIES = {
  hostel: {
    key: "hostel", path: "/", label: "Hostels", icon: Building2,
    blurb: "Beds in student hostels",
    unit: "room", space: "bed", spaces: "beds", per: "/yr", period: "Full year",
    kicker: "Student housing · 2026/27 academic year",
    title: "Reserve your room before you set foot on campus.",
    lead: "Every bed below is live, not a listing someone forgot to update. Browse, pay a deposit, done — no hostel-to-hostel tours required.",
    search: "Search hostel or area",
    showGender: true, showRoommates: true,
    empty: "No hostels match that search yet.",
  },
  storage: {
    key: "storage", path: "/storage", label: "Storage", icon: Package,
    blurb: "Keep luggage safe over vacations",
    unit: "unit", space: "slot", spaces: "slots", per: "/period", period: "Storage period",
    kicker: "Vacation & long-term storage",
    title: "Leave for the break. Your things stay safe.",
    lead: "Secure, verified storage near campus for trunks, boxes and whole rooms — over the vacation or longer. Reserve a slot online.",
    search: "Search storage or area",
    showGender: false, showRoommates: false,
    empty: "No storage listings yet. Check back soon.",
  },
  apartment: {
    key: "apartment", path: "/apartments", label: "Apartments", icon: Home,
    blurb: "For graduates, interns & more",
    unit: "apartment type", space: "unit", spaces: "units", per: "/yr", period: "Full year",
    kicker: "Graduates · interns · young professionals",
    title: "Your first place after campus.",
    lead: "Studios and apartments from verified landlords, for graduates, national service personnel and interns. Reserve with a deposit.",
    search: "Search apartment or area",
    showGender: false, showRoommates: false,
    empty: "No apartments listed yet. Check back soon.",
  },
};

export const CATEGORY_LIST = Object.values(CATEGORIES);
export const catOf = (k) => CATEGORIES[k] || CATEGORIES.hostel;
