import Link from "next/link";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { BlogCard } from "@/components/sections/blog-card";
import { fetchBlogPosts, formatBlogDate } from "@/lib/blog-api";

export const dynamic = "force-dynamic";
export const metadata = { title: "Blog | IP DOKAN", description: "Guides, tips and news about proxies, VPS and servers from IP DOKAN." };

export default async function BlogPage() {
  const result = await fetchBlogPosts();
  const posts = result?.posts || [];
  const [featured, ...rest] = posts;
  return <><SiteHeader /><main className="blog-page">
    <div className="blog-shell">
      <header className="blog-page-heading"><span className="auth-kicker">IP DOKAN BLOG</span><h1>Blog</h1><p>Guides, tips and news about proxies, VPS and servers.</p></header>
      {result === undefined ? <p className="blog-empty">The blog could not be loaded right now. Please try again in a moment.</p>
        : !posts.length ? <p className="blog-empty">No posts yet. Check back soon.</p>
        : <>
          <Link className="blog-featured" href={`/blog/${featured.slug}`}>
            {featured.coverImage && <img src={featured.coverImage} alt="" />}
            <div><span className="blog-meta">{formatBlogDate(featured.publishedAt)} · {featured.readingMinutes} min read</span><h2>{featured.title}</h2>{featured.excerpt && <p>{featured.excerpt}</p>}<span className="blog-read-more">Read post →</span></div>
          </Link>
          {rest.length > 0 && <div className="blog-grid">{rest.map((post) => <BlogCard key={post.id} post={post} />)}</div>}
        </>}
    </div>
  </main><SiteFooter /></>;
}

