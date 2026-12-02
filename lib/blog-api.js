// Server-side reads of the public blog API. The site and the API run on the same server, so the API
// is called directly first; if that fails, the site's own public address is tried.
const trim = (url) => String(url || "").replace(/\/+$/, "");
const apiUrls = [...new Set([
  trim(process.env.API_INTERNAL_URL || `http://127.0.0.1:${process.env.API_PORT || 4000}`),
  trim(process.env.NEXT_PUBLIC_API_URL),
].filter(Boolean))];

async function getJson(path) {
  for (const base of apiUrls) {
    try {
      const response = await fetch(`${base}/api${path}`, { cache: "no-store", signal: AbortSignal.timeout(8000) });
      if (response.status === 404) return null;
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } catch (error) {
      console.error(`Blog API ${base}/api${path} failed:`, error.message);
    }
  }
  return undefined; // undefined = could not load; null = not found
}

export const fetchBlogPosts = () => getJson("/blogs?limit=60");
export const fetchBlogPost = (slug) => getJson(`/blogs/${encodeURIComponent(slug)}`);

export function formatBlogDate(value) {
  return value ? new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : "";
}
