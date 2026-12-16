import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { BlogCard } from "@/components/sections/blog-card";
import { JsonLd } from "@/components/seo/seo-content";
import { fetchBlogPosts, formatBlogDate } from "@/lib/blog-api";
import { loadPageSeo, seoMetadata } from "@/lib/seo";
import { breadcrumbs, customSchema, webPage } from "@/lib/structured-data";
import { SITE_URL } from "@/lib/site";
import "@/styles/seo-pages.css";

// The blog list: /blog is page 1, then /blog/page/2, /blog/page/3… each with its own canonical.
export const blogPagePath = (page) => (page > 1 ? `/blog/page/${page}` : "/blog");

export async function blogMetadata(page = 1) {
  const seo = await loadPageSeo("blog");
  return seoMetadata(page > 1 ? { ...seo, title: seo.title.replace(/\s*\|\s*IP DOKAN Blog$/, ` – Page ${page} | IP DOKAN Blog`) } : seo, blogPagePath(page));
}

export async function BlogList({ page = 1 }) {
  const [seo, result] = await Promise.all([loadPageSeo("blog"), fetchBlogPosts(page)]);
  const posts = result?.posts || [];
  if (result && page > 1 && page > result.pages) notFound();
  const [featured, ...rest] = page === 1 ? posts : [null, ...posts];
  const crumbs = [{ name: "Home", path: "/" }, { name: "Blog", path: "/blog" }];
  return <><SiteHeader /><main className="blog-page">
    <div className="blog-shell">
      <header className="blog-page-heading"><span className="auth-kicker">IP DOKAN BLOG</span><h1>{seo.h1}{page > 1 ? ` – Page ${page}` : ""}</h1>{seo.intro && <p>{seo.intro}</p>}</header>
      {result === undefined ? <p className="blog-empty">The blog could not be loaded right now. Please try again in a moment.</p>
        : !posts.length ? <p className="blog-empty">No posts yet. Check back soon.</p>
        : <>
          {featured && <Link className="blog-featured" href={`/blog/${featured.slug}`}>
            {featured.coverImage && <img src={featured.coverImage} alt={featured.coverAlt || featured.title} />}
            <div><span className="blog-meta">{formatBlogDate(featured.publishedAt)} · {featured.readingMinutes} min read</span><h2>{featured.title}</h2>{featured.excerpt && <p>{featured.excerpt}</p>}<span className="blog-read-more">Read post →</span></div>
          </Link>}
          {rest.length > 0 && <div className="blog-grid">{rest.map((post) => <BlogCard key={post.id} post={post} />)}</div>}
          {result.pages > 1 && <nav className="seo-pagination" aria-label="Blog pages">
            {page > 1 && <Link href={blogPagePath(page - 1)} rel="prev">← Newer</Link>}
            {Array.from({ length: result.pages }, (_, index) => index + 1).map((number) => number === page ? <span key={number} aria-current="page">{number}</span> : <Link key={number} href={blogPagePath(number)}>{number}</Link>)}
            {page < result.pages && <Link href={blogPagePath(page + 1)} rel="next">Older →</Link>}
          </nav>}
        </>}
    </div>
  </main>
  <JsonLd data={[{ ...webPage("Blog", { name: seo.h1, description: seo.description, path: blogPagePath(page) }), blogPost: posts.filter(Boolean).map((post) => ({ "@type": "BlogPosting", headline: post.title, url: `${SITE_URL}/blog/${post.slug}`, datePublished: post.publishedAt })) }, breadcrumbs(crumbs), ...customSchema(seo.schema)]} />
  <SiteFooter /></>;
}
