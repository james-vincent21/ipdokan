// Server-side reads of the public API. The site and the API run on the same server, so the API
// is called directly first; if that fails, the site's own public address is tried.
const trim = (url) => String(url || "").replace(/\/+$/, "");
const apiUrls = [...new Set([
  trim(process.env.API_INTERNAL_URL || `http://127.0.0.1:${process.env.API_PORT || 4000}`),
  trim(process.env.NEXT_PUBLIC_API_URL),
].filter(Boolean))];

// Resolves to the JSON body, null when the API answers 404, or undefined when it could not be reached.
export async function getJson(path) {
  for (const base of apiUrls) {
    try {
      const response = await fetch(`${base}/api${path}`, { cache: "no-store", signal: AbortSignal.timeout(8000) });
      if (response.status === 404) return null;
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } catch (error) {
      console.error(`API ${base}/api${path} failed:`, error.message);
    }
  }
  return undefined;
}
