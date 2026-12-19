import {
  HOSTEL_AMENITIES, ROOM_AMENITIES, STORAGE_AMENITIES, STORAGE_UNIT_AMENITIES,
  APARTMENT_AMENITIES, APARTMENT_UNIT_AMENITIES,
} from "./amenities.js";

// One listing model, three kinds of listing. "room"/"bed" stay the internal
// table names; the labels below are what people see.
export const CATEGORIES = {
  hostel: {
    roomTypes: ["Single", "2-in-1", "3-in-1", "4-in-1"],
    listingAmenities: HOSTEL_AMENITIES,
    unitAmenities: ROOM_AMENITIES,
  },
  storage: {
    roomTypes: ["Trunk / Box space", "Quarter room", "Half room", "Full room"],
    listingAmenities: STORAGE_AMENITIES,
    unitAmenities: STORAGE_UNIT_AMENITIES,
  },
  apartment: {
    roomTypes: ["Studio", "1-Bedroom", "2-Bedroom", "3-Bedroom"],
    listingAmenities: APARTMENT_AMENITIES,
    unitAmenities: APARTMENT_UNIT_AMENITIES,
  },
};

export const CATEGORY_KEYS = Object.keys(CATEGORIES);
export const categoryOf = (v) => (CATEGORIES[v] ? v : "hostel");
