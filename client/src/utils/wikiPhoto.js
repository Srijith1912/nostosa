// Fetches a photo URL for a search query via the public Wikipedia API.
// No API key. CORS allowed via origin=*. Returns the article's pageimage thumbnail.
//
// Why Wikipedia: Unsplash's Source API (source.unsplash.com) was deprecated in 2024,
// so we needed a free, key-less alternative. Wikipedia covers landmarks/cities very well.

const memoryCache = new Map(); // query -> url | null
const inflight = new Map();    // query -> Promise

// Lead images that make poor travel photos (country flags, locator maps, SVG diagrams)
const NOT_A_PHOTO = /\.svg|flag_of|locator|location_map|_map[._]|map_of|coat_of_arms/i;

const normalize = (q) => q.trim().toLowerCase();

export async function getWikiPhoto(query, size = 600) {
  if (!query || !query.trim()) return null;
  const key = normalize(query);
  if (memoryCache.has(key)) return memoryCache.get(key);
  if (inflight.has(key)) return inflight.get(key);

  // Wikipedia's "query+pageimages with generator=search" gets the most relevant article
  // AND its thumbnail in a single round trip.
  const url =
    `https://en.wikipedia.org/w/api.php?action=query&prop=pageimages&format=json&` +
    `pithumbsize=${size}&pilicense=any&generator=search&gsrsearch=${encodeURIComponent(query)}&gsrlimit=3&origin=*`;

  const promise = (async () => {
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      const data = await res.json();
      const pages = data?.query?.pages;
      if (!pages) return null;
      // Take the best-ranked result whose image is a photo, not a flag, map or diagram
      const ranked = Object.values(pages).sort((x, y) => (x.index ?? 0) - (y.index ?? 0));
      const photo = ranked.find((p) => p.thumbnail?.source && !NOT_A_PHOTO.test(p.thumbnail.source));
      return photo?.thumbnail.source || null;
    } catch {
      return null;
    }
  })();

  inflight.set(key, promise);
  const result = await promise;
  memoryCache.set(key, result);
  inflight.delete(key);
  return result;
}
