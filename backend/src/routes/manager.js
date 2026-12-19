import express from "express";
import multer from "multer";
import { query } from "../db/pool.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { createSubaccount, listGhanaBanks } from "../services/paystack.js";
import {
  uploadRoomMedia,
  deleteRoomMedia,
  MAX_IMAGE_BYTES,
  MAX_VIDEO_BYTES,
  MAX_MEDIA_PER_ROOM,
} from "../services/cloudinaryMedia.js";
import { sanitizeAmenities } from "../constants/amenities.js";
import { CATEGORIES, CATEGORY_KEYS } from "../constants/categories.js";
import { KNUST_LANDMARKS } from "../constants/landmarks.js";
import { geocode, getWalkingDistance } from "../services/openRouteService.js";
import { notifyNextInWaitlist } from "./waitlist.js";

const router = express.Router();
router.use(requireAuth, requireRole("manager"));

// ---- input validation (reject bad input with a clear 400 instead of a database 500) ----
const GENDER_POLICIES = ["male", "female", "mixed"];
const BED_STATUSES = ["available", "taken", "maintenance"];
const MAX_BEDS_PER_ROOM = 12;
const MAX_PRICE = 1_000_000;

/** Returns an error message, or null when the room fields are valid. */
function roomFieldError({ roomCode, roomType, pricePerYear }, roomTypes) {
  if (typeof roomCode !== "string" || !roomCode.trim() || roomCode.trim().length > 20) return "Room code is required (max 20 characters).";
  if (!roomTypes.includes(roomType)) return `Type must be one of: ${roomTypes.join(", ")}.`;
  const price = Number(pricePerYear);
  if (!Number.isFinite(price) || price <= 0 || price > MAX_PRICE) return `Price per year must be a number between 1 and ${MAX_PRICE.toLocaleString()}.`;
  return null;
}

// Memory storage — the file never touches disk here, it's streamed straight
// to Cloudinary. Multer's own limit is set to the larger of the two caps;
// the route below enforces the tighter image-specific cap afterward.
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_VIDEO_BYTES } });

/** Create a hostel listing. Free — no subscription, ever. */
router.post("/hostels", async (req, res) => {
  const { name, area, genderPolicy, includes, depositPct, additionalInfo } = req.body;
  const category = req.body.category === undefined ? "hostel" : req.body.category;
  if (!CATEGORY_KEYS.includes(category)) return res.status(400).json({ error: "Category must be hostel, storage or apartment." });
  const cleanName = typeof name === "string" ? name.trim() : "";
  const cleanArea = typeof area === "string" ? area.trim() : "";
  if (cleanName.length < 2 || cleanName.length > 120) return res.status(400).json({ error: "Hostel name is required (2-120 characters)." });
  if (cleanArea.length < 2 || cleanArea.length > 120) return res.status(400).json({ error: "Area is required (2-120 characters)." });
  if (genderPolicy !== undefined && !GENDER_POLICIES.includes(genderPolicy)) return res.status(400).json({ error: "Gender policy must be male, female or mixed." });
  const safeAmenities = sanitizeAmenities(includes, CATEGORIES[category].listingAmenities);
  const safeDepositPct = Math.min(1, Math.max(0.1, Number(depositPct) || 0.35));
  const safeAdditionalInfo = (additionalInfo || "").trim().slice(0, 2000) || null;
  const result = await query(
    `INSERT INTO hostels (manager_id, name, area, gender_policy, includes, deposit_pct, additional_info, category)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
    [req.user.id, cleanName, cleanArea, genderPolicy || "mixed", safeAmenities, safeDepositPct, safeAdditionalInfo, category]
  );
  res.status(201).json(result.rows[0]);
});

router.get("/hostels", async (req, res) => {
  // One round trip for everything — hostels, rooms, and beds all nested via
  // json_agg — instead of one query per hostel. On a database that's a few
  // hundred ms away (Render's Oregon region, if you're testing from Ghana),
  // each extra round trip is the dominant cost, so this matters a lot more
  // than trimming query complexity would.
  const result = await query(
    `SELECT h.*,
            (SELECT COALESCE(
               json_agg(
                 json_build_object('id', m.id, 'url', m.url, 'resource_type', m.resource_type)
                 ORDER BY m.created_at
               ), '[]'
             ) FROM media m WHERE m.hostel_id = h.id) AS media,
            COALESCE(
              json_agg(
                json_build_object(
                  'id', r.id, 'room_code', r.room_code, 'room_type', r.room_type,
                  'price_per_year', r.price_per_year, 'beds', r.beds, 'media', r.media,
                  'amenities', r.amenities
                ) ORDER BY r.room_code
              ) FILTER (WHERE r.id IS NOT NULL), '[]'
            ) AS rooms
     FROM hostels h
     LEFT JOIN (
       SELECT rm.id, rm.hostel_id, rm.room_code, rm.room_type, rm.price_per_year, rm.amenities,
              (SELECT COALESCE(
                 json_agg(
                   json_build_object('id', b.id, 'bed_index', b.bed_index, 'status', b.status)
                   ORDER BY b.bed_index
                 ), '[]'
               ) FROM beds b WHERE b.room_id = rm.id) AS beds,
              (SELECT COALESCE(
                 json_agg(
                   json_build_object('id', m.id, 'url', m.url, 'resource_type', m.resource_type)
                   ORDER BY m.created_at
                 ), '[]'
               ) FROM media m WHERE m.room_id = rm.id) AS media
       FROM rooms rm
     ) r ON r.hostel_id = h.id
     WHERE h.manager_id = $1
     GROUP BY h.id
     ORDER BY h.created_at DESC`,
    [req.user.id]
  );

  res.json(result.rows);
});

/** Powers the bank dropdown on the Connect Paystack form — name shown, code sent. */
router.get("/banks", async (req, res) => {
  const banks = await listGhanaBanks();
  res.json(banks.map((b) => ({ name: b.name, code: b.code })));
});

/** Onboarding step: link a real bank account so deposits settle directly to the manager. */
router.post("/hostels/:id/connect-paystack", async (req, res) => {
  const { businessName, bankCode, accountNumber } = req.body;
  const owned = await query("SELECT id FROM hostels WHERE id = $1 AND manager_id = $2", [req.params.id, req.user.id]);
  if (!owned.rows.length) return res.status(403).json({ error: "You don't manage this hostel" });
  const subaccount = await createSubaccount({
    businessName,
    bankCode,
    accountNumber,
    percentageCharge: 0, // StayNex takes its cut via the flat service fee, not a % of rent
  });
  await query(
    "UPDATE hostels SET paystack_subaccount_code = $1 WHERE id = $2 AND manager_id = $3",
    [subaccount.subaccount_code, req.params.id, req.user.id]
  );
  res.json({ subaccountCode: subaccount.subaccount_code });
});

/** Add a room with N beds pre-created as available. */
router.post("/hostels/:hostelId/rooms", async (req, res) => {
  const { roomCode, roomType, pricePerYear, bedCount, amenities } = req.body;
  const owns = await query("SELECT id, category FROM hostels WHERE id = $1 AND manager_id = $2", [req.params.hostelId, req.user.id]);
  if (!owns.rows.length) return res.status(403).json({ error: "You don't manage this listing" });
  const cat = CATEGORIES[owns.rows[0].category];
  const safeAmenities = sanitizeAmenities(amenities, cat.unitAmenities);

  const fieldError = roomFieldError({ roomCode, roomType, pricePerYear }, cat.roomTypes);
  if (fieldError) return res.status(400).json({ error: fieldError });
  const beds = Number(bedCount);
  if (!Number.isInteger(beds) || beds < 1 || beds > MAX_BEDS_PER_ROOM) {
    return res.status(400).json({ error: `Number of beds must be a whole number from 1 to ${MAX_BEDS_PER_ROOM}.` });
  }

  let room;
  try {
    room = (await query(
      `INSERT INTO rooms (hostel_id, room_code, room_type, price_per_year, amenities) VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [req.params.hostelId, roomCode.trim(), roomType, Number(pricePerYear), safeAmenities]
    )).rows[0];
  } catch (err) {
    if (err.code === "23505") return res.status(409).json({ error: "This hostel already has a room with that code." });
    throw err;
  }

  // One statement instead of N separate inserts.
  await query(
    "INSERT INTO beds (room_id, bed_index, status) SELECT $1, g, 'available' FROM generate_series(0, $2::int - 1) AS g",
    [room.id, beds]
  );

  res.status(201).json(room);
});

/**
 * Edit a room's basic details. Bed count is intentionally NOT editable here —
 * changing headcount on a room with live bookings is a data-integrity
 * minefield (which bed does a paid student lose?). Managers can still
 * delete+recreate an empty room if they need a different bed count.
 */
/**
 * Live address search while the manager is placing their pin. Proxied
 * through our backend (rather than called directly from the browser) so we
 * control the API key and the required User-Agent, and so the free daily
 * quota is shared sensibly across every manager rather than each browser
 * hitting the geocoder on its own.
 */
router.get("/geocode-search", async (req, res) => {
  const { q } = req.query;
  if (!q || q.trim().length < 3) return res.json([]);
  try {
    const results = await geocode(q);
    res.json(results);
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

/**
 * Looks up a landmark's coordinates once, ever — cached in the `landmarks`
 * table permanently after the first successful geocode, since a real
 * place's coordinates don't change. Every hostel that sets a pin after
 * that reuses the cached value instead of re-geocoding the same landmark.
 */
async function getOrGeocodeLandmark(landmark) {
  const cached = (await query("SELECT * FROM landmarks WHERE name = $1", [landmark.name])).rows[0];
  if (cached?.latitude != null) return cached;

  const results = await geocode(landmark.searchQuery);
  if (!results.length) throw new Error(`Couldn't find "${landmark.name}" — check the search query.`);
  const { latitude, longitude } = results[0];

  const saved = await query(
    `INSERT INTO landmarks (name, search_query, latitude, longitude, geocoded_at)
     VALUES ($1, $2, $3, $4, now())
     ON CONFLICT (name) DO UPDATE SET latitude = $3, longitude = $4, geocoded_at = now()
     RETURNING *`,
    [landmark.name, landmark.searchQuery, latitude, longitude]
  );
  return saved.rows[0];
}

/**
 * Sets a hostel's pin location and computes walking distance to every
 * KNUST landmark — ONCE, right now, not on every future page view. This is
 * the one and only place that calls the routing API for a given hostel
 * update, which is what keeps this comfortably inside a free daily quota
 * no matter how many students later browse the site.
 */
/** Update the free-text note shown to students on the hostel's page. */
router.patch("/hostels/:hostelId/additional-info", async (req, res) => {
  const owns = await query("SELECT id FROM hostels WHERE id = $1 AND manager_id = $2", [req.params.hostelId, req.user.id]);
  if (!owns.rows.length) return res.status(403).json({ error: "You don't manage this hostel" });

  const safeAdditionalInfo = (req.body.additionalInfo || "").trim().slice(0, 2000) || null;
  const result = await query(
    "UPDATE hostels SET additional_info = $1 WHERE id = $2 RETURNING *",
    [safeAdditionalInfo, req.params.hostelId]
  );
  res.json(result.rows[0]);
});

router.patch("/hostels/:hostelId/location", async (req, res) => {
  const { latitude, longitude } = req.body;
  const owns = await query("SELECT id FROM hostels WHERE id = $1 AND manager_id = $2", [req.params.hostelId, req.user.id]);
  if (!owns.rows.length) return res.status(403).json({ error: "You don't manage this hostel" });

  if (
    typeof latitude !== "number" || typeof longitude !== "number" ||
    !Number.isFinite(latitude) || !Number.isFinite(longitude) ||
    Math.abs(latitude) > 90 || Math.abs(longitude) > 180
  ) {
    return res.status(400).json({ error: "A valid latitude and longitude are required." });
  }

  const distances = {};
  const errors = [];
  for (const landmark of KNUST_LANDMARKS) {
    try {
      const point = await getOrGeocodeLandmark(landmark);
      const { minutes, meters } = await getWalkingDistance(latitude, longitude, point.latitude, point.longitude);
      distances[landmark.name] = { minutes, meters };
    } catch (err) {
      // One landmark failing (e.g. genuinely unreachable on foot) shouldn't
      // block the others or the pin save itself — surface it, don't crash.
      errors.push(`${landmark.name}: ${err.message}`);
    }
  }

  const result = await query(
    "UPDATE hostels SET latitude = $1, longitude = $2, landmark_distances = $3 WHERE id = $4 RETURNING *",
    [latitude, longitude, JSON.stringify(distances), req.params.hostelId]
  );

  res.json({ hostel: result.rows[0], warnings: errors });
});

router.patch("/rooms/:roomId", async (req, res) => {
  const { roomCode, roomType, pricePerYear, amenities } = req.body;
  const owns = await query(
    `SELECT r.id, h.category FROM rooms r JOIN hostels h ON h.id = r.hostel_id
     WHERE r.id = $1 AND h.manager_id = $2`,
    [req.params.roomId, req.user.id]
  );
  if (!owns.rows.length) return res.status(403).json({ error: "You don't manage this room" });
  const cat = CATEGORIES[owns.rows[0].category];
  const safeAmenities = sanitizeAmenities(amenities, cat.unitAmenities);

  const fieldError = roomFieldError({ roomCode, roomType, pricePerYear }, cat.roomTypes);
  if (fieldError) return res.status(400).json({ error: fieldError });

  try {
    const result = await query(
      `UPDATE rooms SET room_code = $1, room_type = $2, price_per_year = $3, amenities = $4
       WHERE id = $5 RETURNING *`,
      [roomCode.trim(), roomType, Number(pricePerYear), safeAmenities, req.params.roomId]
    );
    res.json(result.rows[0]);
  } catch (err) {
    if (err.code === "23505") return res.status(409).json({ error: "This hostel already has a room with that code." });
    throw err;
  }
});

/**
 * Delete a room (and its beds, via ON DELETE CASCADE). Blocked at the
 * database level if any bed in the room has booking history — a student
 * who paid a deposit can't have their room silently vanish. We catch that
 * FK violation (code 23503) and turn it into a clear message instead of a
 * raw 500.
 */
router.delete("/rooms/:roomId", async (req, res) => {
  const owns = await query(
    `SELECT r.id FROM rooms r JOIN hostels h ON h.id = r.hostel_id
     WHERE r.id = $1 AND h.manager_id = $2`,
    [req.params.roomId, req.user.id]
  );
  if (!owns.rows.length) return res.status(403).json({ error: "You don't manage this room" });

  const roomMedia = (await query("SELECT public_id, resource_type FROM media WHERE room_id = $1", [req.params.roomId])).rows;
  try {
    await query("DELETE FROM rooms WHERE id = $1", [req.params.roomId]);
  } catch (err) {
    if (err.code === "23503") {
      return res.status(409).json({
        error: "This room has booking history and can't be deleted. Mark its beds as unavailable instead if it's no longer in use.",
      });
    }
    throw err;
  }
  // Only after the database delete succeeded: remove the files from Cloudinary (best effort).
  for (const m of roomMedia) {
    try { await deleteRoomMedia(m.public_id, m.resource_type); } catch (err) { console.error("Cloudinary cleanup failed (continuing):", err.message); }
  }
  res.status(204).end();
});

/**
 * Delete a hostel entirely — its rooms, beds, and media cascade with it.
 * Blocked at the database level (same mechanism as room deletion) if any
 * bed anywhere in the hostel has booking history — a hostel that's had
 * real students in it can't just vanish.
 */
router.delete("/hostels/:hostelId", async (req, res) => {
  const owns = await query("SELECT id FROM hostels WHERE id = $1 AND manager_id = $2", [req.params.hostelId, req.user.id]);
  if (!owns.rows.length) return res.status(403).json({ error: "You don't manage this hostel" });

  // Refuse BEFORE touching anything if the hostel has booking history, so a
  // blocked delete never leaves a hostel with photos wiped from Cloudinary.
  const hasHistory = await query(
    `SELECT 1 FROM bookings bo JOIN beds b ON b.id = bo.bed_id JOIN rooms r ON r.id = b.room_id
     WHERE r.hostel_id = $1 LIMIT 1`,
    [req.params.hostelId]
  );
  if (hasHistory.rows.length) {
    return res.status(409).json({
      error: "This hostel has booking history and can't be deleted. Mark its beds as unavailable instead if it's no longer in use.",
    });
  }

  const allMedia = await query(
    `SELECT public_id, resource_type FROM media WHERE hostel_id = $1
     UNION
     SELECT m.public_id, m.resource_type FROM media m
     JOIN rooms r ON r.id = m.room_id WHERE r.hostel_id = $1`,
    [req.params.hostelId]
  );

  try {
    await query("DELETE FROM hostels WHERE id = $1", [req.params.hostelId]);
  } catch (err) {
    if (err.code === "23503") {
      return res.status(409).json({
        error: "This hostel has booking history and can't be deleted. Mark its beds as unavailable instead if it's no longer in use.",
      });
    }
    throw err;
  }

  // The database rows are gone; now remove the orphaned files from Cloudinary (best effort).
  for (const m of allMedia.rows) {
    try {
      await deleteRoomMedia(m.public_id, m.resource_type);
    } catch (err) {
      console.error("Cloudinary cleanup failed for one file (continuing):", err.message);
    }
  }
  res.status(204).end();
});

/**
 * Upload a photo or short clip for a room. Files are streamed straight to
 * Cloudinary — never written to this server's disk and never stored in
 * Postgres — so uploads can never bloat the database, no matter how many
 * managers use this.
 */
router.post("/rooms/:roomId/media", upload.single("file"), async (req, res) => {
  const owns = await query(
    `SELECT r.id FROM rooms r JOIN hostels h ON h.id = r.hostel_id
     WHERE r.id = $1 AND h.manager_id = $2`,
    [req.params.roomId, req.user.id]
  );
  if (!owns.rows.length) return res.status(403).json({ error: "You don't manage this room" });

  if (!req.file) return res.status(400).json({ error: "No file was uploaded." });

  const isImage = req.file.mimetype.startsWith("image/");
  const isVideo = req.file.mimetype.startsWith("video/");
  if (!isImage && !isVideo) {
    return res.status(415).json({ error: "Only images and videos are supported." });
  }
  if (isImage && req.file.size > MAX_IMAGE_BYTES) {
    return res.status(413).json({ error: `Images must be under ${MAX_IMAGE_BYTES / 1024 / 1024}MB.` });
  }
  if (isVideo && req.file.size > MAX_VIDEO_BYTES) {
    return res.status(413).json({ error: `Video clips must be under ${MAX_VIDEO_BYTES / 1024 / 1024}MB — keep it short.` });
  }

  const countResult = await query("SELECT COUNT(*) FROM media WHERE room_id = $1", [req.params.roomId]);
  if (Number(countResult.rows[0].count) >= MAX_MEDIA_PER_ROOM) {
    return res.status(409).json({ error: `Each room can have at most ${MAX_MEDIA_PER_ROOM} photos/clips. Delete one to add another.` });
  }

  const resourceType = isImage ? "image" : "video";
  let uploadResult;
  try {
    uploadResult = await uploadRoomMedia(req.file.buffer, resourceType);
  } catch (err) {
    console.error("[cloudinary] upload failed:", err?.http_code, err?.message);
    return res.status(502).json({ error: `Upload to media storage failed: ${err?.message || "unknown error"}` });
  }

  // Store the EAGER (compressed/resized) version, not the original —
  // that's the whole point of compressing on upload.
  const url = uploadResult.eager?.[0]?.secure_url || uploadResult.secure_url;

  const result = await query(
    `INSERT INTO media (room_id, url, public_id, resource_type) VALUES ($1, $2, $3, $4) RETURNING *`,
    [req.params.roomId, url, uploadResult.public_id, resourceType]
  );
  res.status(201).json(result.rows[0]);
});

/**
 * Upload a cover photo/clip for the HOSTEL itself — separate from room
 * photos, since a hostel needs at least one image before any room exists
 * (e.g. right at creation time, or a building-exterior shot).
 */
router.post("/hostels/:hostelId/media", upload.single("file"), async (req, res) => {
  const owns = await query("SELECT id FROM hostels WHERE id = $1 AND manager_id = $2", [req.params.hostelId, req.user.id]);
  if (!owns.rows.length) return res.status(403).json({ error: "You don't manage this hostel" });

  if (!req.file) return res.status(400).json({ error: "No file was uploaded." });

  const isImage = req.file.mimetype.startsWith("image/");
  const isVideo = req.file.mimetype.startsWith("video/");
  if (!isImage && !isVideo) {
    return res.status(415).json({ error: "Only images and videos are supported." });
  }
  if (isImage && req.file.size > MAX_IMAGE_BYTES) {
    return res.status(413).json({ error: `Images must be under ${MAX_IMAGE_BYTES / 1024 / 1024}MB.` });
  }
  if (isVideo && req.file.size > MAX_VIDEO_BYTES) {
    return res.status(413).json({ error: `Video clips must be under ${MAX_VIDEO_BYTES / 1024 / 1024}MB — keep it short.` });
  }

  const countResult = await query("SELECT COUNT(*) FROM media WHERE hostel_id = $1", [req.params.hostelId]);
  if (Number(countResult.rows[0].count) >= MAX_MEDIA_PER_ROOM) {
    return res.status(409).json({ error: `A hostel can have at most ${MAX_MEDIA_PER_ROOM} photos/clips. Delete one to add another.` });
  }

  const resourceType = isImage ? "image" : "video";
  let uploadResult;
  try {
    uploadResult = await uploadRoomMedia(req.file.buffer, resourceType);
  } catch (err) {
    console.error("[cloudinary] upload failed:", err?.http_code, err?.message);
    return res.status(502).json({ error: `Upload to media storage failed: ${err?.message || "unknown error"}` });
  }

  const url = uploadResult.eager?.[0]?.secure_url || uploadResult.secure_url;

  const result = await query(
    `INSERT INTO media (hostel_id, url, public_id, resource_type) VALUES ($1, $2, $3, $4) RETURNING *`,
    [req.params.hostelId, url, uploadResult.public_id, resourceType]
  );
  res.status(201).json(result.rows[0]);
});

/** Delete a room OR hostel photo/clip — removes it from Cloudinary too, not just the DB row. */
router.delete("/media/:mediaId", async (req, res) => {
  const owns = await query(
    `SELECT m.* FROM media m
     LEFT JOIN rooms r ON r.id = m.room_id
     LEFT JOIN hostels h ON h.id = COALESCE(r.hostel_id, m.hostel_id)
     WHERE m.id = $1 AND h.manager_id = $2`,
    [req.params.mediaId, req.user.id]
  );
  const media = owns.rows[0];
  if (!media) return res.status(403).json({ error: "You don't manage this media" });

  try {
    await deleteRoomMedia(media.public_id, media.resource_type);
  } catch (err) {
    console.error("Cloudinary delete failed (continuing to remove DB record):", err.message);
  }
  await query("DELETE FROM media WHERE id = $1", [req.params.mediaId]);
  res.status(204).end();
});

/**
 * The core adoption-driving interaction: tap a bed to flip its status.
 * Deliberately a single request, single tap — complexity here is the
 * enemy of managers actually keeping it updated.
 */
router.patch("/beds/:bedId", async (req, res) => {
  const { status, confirmOverride } = req.body; // 'available' | 'taken' | 'maintenance'
  if (!BED_STATUSES.includes(status)) {
    return res.status(400).json({ error: `Status must be one of: ${BED_STATUSES.join(", ")}.` });
  }

  const bed = (await query(
    `SELECT b.*, r.hostel_id, r.id AS room_id, r.room_code, h.name AS hostel_name, h.manager_id
     FROM beds b JOIN rooms r ON r.id = b.room_id JOIN hostels h ON h.id = r.hostel_id
     WHERE b.id = $1`,
    [req.params.bedId]
  )).rows[0];

  if (!bed || bed.manager_id !== req.user.id) {
    return res.status(403).json({ error: "You don't manage this hostel" });
  }

  const wasFullyTaken = bed.status === "taken";

  // Unchecking a bed that has an actual paid booking on it is exactly how a
  // student ends up silently un-housed while someone else gets waitlist-
  // notified into their room. Block it unless the manager explicitly
  // confirms, and show them who's actually affected first.
  if (wasFullyTaken && status !== "taken") {
    const activeBooking = (await query(
      `SELECT bo.id, bo.status, bo.deposit_amount, u.name AS student_name, u.phone AS student_phone
       FROM bookings bo JOIN users u ON u.id = bo.student_id
       WHERE bo.bed_id = $1 AND bo.status NOT IN ('forfeited', 'cancelled')
       ORDER BY bo.created_at DESC LIMIT 1`,
      [bed.id]
    )).rows[0];

    if (activeBooking && !confirmOverride) {
      return res.status(409).json({
        error: "This bed has an active booking. Confirm to override.",
        booking: {
          studentName: activeBooking.student_name,
          studentPhone: activeBooking.student_phone,
          depositAmount: activeBooking.deposit_amount,
        },
      });
    }

    if (activeBooking && confirmOverride) {
      // Keep the booking record honest — it shouldn't still say
      // "deposit_paid" while the bed itself says available again.
      await query("UPDATE bookings SET status = 'cancelled' WHERE id = $1", [activeBooking.id]);
    }
  }

  await query("UPDATE beds SET status = $1, hold_expires_at = NULL WHERE id = $2", [status, req.params.bedId]);

  // Marking a bed vacated kicks off the waitlist notification chain automatically.
  if (wasFullyTaken && status === "available") {
    await notifyNextInWaitlist(bed.room_id, bed.hostel_name, bed.room_code);
  }

  res.json({ id: req.params.bedId, status });
});

/** Manager's booking list — who's paid what, per hostel. */
router.get("/hostels/:hostelId/bookings", async (req, res) => {
  const owns = await query("SELECT id FROM hostels WHERE id = $1 AND manager_id = $2", [req.params.hostelId, req.user.id]);
  if (!owns.rows.length) return res.status(403).json({ error: "You don't manage this hostel" });

  const result = await query(
    `SELECT bo.*, u.name AS student_name, u.phone AS student_phone, u.profile_photo_url AS student_photo, r.room_code
     FROM bookings bo
     JOIN beds be ON be.id = bo.bed_id
     JOIN rooms r ON r.id = be.room_id
     JOIN users u ON u.id = bo.student_id
     WHERE r.hostel_id = $1
     ORDER BY bo.created_at DESC`,
    [req.params.hostelId]
  );
  res.json(result.rows);
});

export default router;
