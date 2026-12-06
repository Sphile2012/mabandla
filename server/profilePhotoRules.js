export const PROFILE_PHOTO_FIELDS = Object.freeze({
  avatar_url: 'avatar',
  profile_cover_url: 'cover',
  app_wallpaper_url: 'wallpaper',
});

export function isOwnedProfilePhotoUrl(value, userId, folder, supabaseUrl, publicBucket) {
  if (typeof value !== 'string' || !supabaseUrl || !publicBucket) return false;
  try {
    const url = new URL(value);
    const expected = new URL(
      `${supabaseUrl.replace(/\/$/, '')}/storage/v1/object/public/${publicBucket}/profiles/${encodeURIComponent(userId)}/${folder}/`,
    );
    if (url.origin !== expected.origin || !url.pathname.startsWith(expected.pathname) || url.search || url.hash) return false;
    const fileName = decodeURIComponent(url.pathname.slice(expected.pathname.length));
    return /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$/i.test(fileName);
  } catch {
    return false;
  }
}
