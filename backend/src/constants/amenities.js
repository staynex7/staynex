// Single source of truth for both amenity checklists. Fixed lists (not
// free-text tags) so student filtering is actually reliable — "WiFi" and
// "Wi-Fi" typed by two different managers would never match each other.

// Property-wide — set once per hostel, applies to every room in it.
export const HOSTEL_AMENITIES = [
  "Security",
  "WiFi Services",
  "Generators/Plants",
  "Dry Lines",
  "Water Heater",
  "CCTV Camera",
  "Fenced Wall",
];

// Per-room — set on each individual room. Deliberately excludes property-wide
// items like Basketball Court/Gym, per how this was scoped.
export const ROOM_AMENITIES = [
  "Self-contained",
  "Private Bathroom",
  "Shared Bathroom",
  "Shared Kitchen",
  "Wardrobe",
  "Balcony/Kitchen",
  "AC",
  "Fridge",
  "Study Desk",
  "Bunk Beds",
];

// Storage and apartment listings use their own checklists.
export const STORAGE_AMENITIES = ["Security", "CCTV Camera", "Fenced Wall", "24/7 Access", "Pickup & Delivery", "Fire Safety", "Insured", "Dry / Pest-proof"];
export const STORAGE_UNIT_AMENITIES = ["Lockable", "Shelving", "Ground Floor"];
export const APARTMENT_AMENITIES = ["Security", "CCTV Camera", "Fenced Wall", "WiFi Services", "Generators/Plants", "Water Heater", "Water Tank", "Parking"];
export const APARTMENT_UNIT_AMENITIES = ["Self-contained", "Furnished", "Private Bathroom", "Kitchen", "Wardrobe", "Balcony/Kitchen", "AC", "Fridge"];

/** Strips out anything not on the approved list — never trust client input here. */
export function sanitizeAmenities(input, allowedList) {
  if (!Array.isArray(input)) return [];
  const allowed = new Set(allowedList);
  return [...new Set(input.filter((item) => allowed.has(item)))];
}
