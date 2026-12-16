import { getJson } from "./server-api";

export const BLOG_PAGE_SIZE = 12;
export const fetchBlogPosts = (page = 1) => getJson(`/blogs?limit=${BLOG_PAGE_SIZE}&page=${page}`);
export const fetchBlogPost = (slug) => getJson(`/blogs/${encodeURIComponent(slug)}`);

export function formatBlogDate(value) {
  return value ? new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : "";
}
