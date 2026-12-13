const VIDEO_URL_RE =
  /https?:\/\/(?:www\.|m\.|vm\.|vt\.)?(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/|tiktok\.com\/|instagram\.com\/(?:reel|reels|p)\/)[^\s<>"']+/gi;

const TIKTOK_PHOTO_RE = /tiktok\.com\/@[^/]+\/photo\//i;

/**
 * Extracts standalone video URLs eligible for zero-token yt-dlp queueing.
 * Returns [] if surrounding prose is >= 40 chars (so Gemini classifies the full note)
 * or if a TikTok URL is an unsupported /photo/ slideshow.
 */
export function extractStandaloneVideoUrls(text: string): string[] {
  const rawMatches = text.match(VIDEO_URL_RE) || [];
  const videoUrls = Array.from(
    new Set(
      rawMatches
        .map((u) => u.replace(/[.,);\]]+$/, ""))
        .filter((u) => !TIKTOK_PHOTO_RE.test(u))
    )
  );
  if (videoUrls.length === 0) return [];

  let remainder = text;
  for (const u of videoUrls) {
    remainder = remainder.replace(u, "");
  }
  return remainder.trim().length < 40 ? videoUrls : [];
}
