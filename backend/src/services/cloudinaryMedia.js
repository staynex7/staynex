import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8MB
export const MAX_VIDEO_BYTES = 25 * 1024 * 1024; // 25MB — enough for a short clip, not a movie
export const MAX_VIDEO_SECONDS = 45; // enforced client-side before upload even starts
export const MAX_MEDIA_PER_ROOM = 8;

/**
 * Uploads a buffer to Cloudinary. Images are auto-compressed and capped at
 * a sane display width; videos are transcoded down too — this is what
 * keeps "a bunch of hostel photos" from ever becoming a storage problem,
 * regardless of what a manager's phone camera originally produced.
 */
function streamUpload(buffer, options) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(options, (err, result) => (err ? reject(err) : resolve(result)));
    stream.end(buffer);
  });
}

/**
 * Uploads with on-upload compression (eager transformation). Some Cloudinary accounts
 * reject that (e.g. strict transformation settings) with a 403, so on any failure we
 * retry once as a plain upload: the file is stored as-is (size is already capped) and
 * the manager still gets their photo instead of an error.
 */
export async function uploadRoomMedia(buffer, resourceType) {
  const base = { resource_type: resourceType, folder: "staynex/rooms" };
  const eager =
    resourceType === "image"
      ? [{ width: 1600, crop: "limit", quality: "auto", fetch_format: "auto" }]
      : [{ width: 720, crop: "limit", quality: "auto" }];
  try {
    return await streamUpload(buffer, { ...base, eager, eager_async: false });
  } catch (err) {
    console.error("[cloudinary] eager upload failed, retrying plain:", err?.http_code, err?.message);
    return streamUpload(buffer, base);
  }
}

export function deleteRoomMedia(publicId, resourceType) {
  return cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
}

/**
 * Profile photos get their own settings — a small square crop centered on
 * the face where possible, not the wide-format room-photo treatment. Kept
 * as a separate function rather than overloading uploadRoomMedia's options,
 * since the two will likely keep diverging (e.g. moderation rules later).
 */
export async function uploadProfilePhoto(buffer) {
  const base = { resource_type: "image", folder: "staynex/profiles" };
  try {
    return await streamUpload(buffer, {
      ...base,
      eager: [{ width: 400, height: 400, crop: "thumb", gravity: "face", quality: "auto", fetch_format: "auto" }],
      eager_async: false,
    });
  } catch (err) {
    console.error("[cloudinary] eager profile upload failed, retrying plain:", err?.http_code, err?.message);
    return streamUpload(buffer, base);
  }
}

// 1x1 PNG used by /health?deep=1 to test a real upload.
const TINY_PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");

export async function testUpload() {
  const result = {};
  for (const [name, opts] of [
    ["plain", { resource_type: "image", folder: "staynex/_healthcheck" }],
    ["eager", { resource_type: "image", folder: "staynex/_healthcheck", eager: [{ width: 50, crop: "limit", quality: "auto" }], eager_async: false }],
  ]) {
    try {
      const r = await streamUpload(TINY_PNG, opts);
      await cloudinary.uploader.destroy(r.public_id).catch(() => {});
      result[name] = "ok";
    } catch (e) {
      result[name] = `error ${e?.http_code || ""}: ${e?.message || "unknown"}`;
    }
  }
  return result;
}
