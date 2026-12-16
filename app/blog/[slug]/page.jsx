import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { BlogContent } from "@/components/sections/blog-content";
import { BlogCard } from "@/components/sections/blog-card";
import { JsonLd } from "@/components/seo/seo-content";
import { fetchBlogPost, formatBlogDate } from "@/lib/blog-api";
import { blogPosting, breadcrumbs } from "@/lib/structured-data";
import { SITE_NAME } from "@/lib/site";
import "@/styles/seo-pages.css";

// SEO title, meta description, canonical, image alt, author and the "Ready to buy?" link: Admin → Blogs.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const result = await fetchBlogPost(slug);
  if (!result?.post) return { title: { absolute: "Blog | IP DOKAN" }, robots: { index: false, follow: true } };
  const { post } = result;
  const title = post.seoTitle || `${post.title} | IP DOKAN Blog`;
  const description = post.metaDescription || post.excerpt || undefined;
  const canonical = post.canonical || `/blog/${post.slug}`;
  const images = post.coverImage ? [{ url: post.coverImage, alt: post.coverAlt || post.title }] : undefined;
  return {
    title: { absolute: title }, description, alternates: { canonical },
    openGraph: { type: "article", url: canonical, siteName: SITE_NAME, title, description, images, publishedTime: post.publishedAt || undefined, modifiedTime: post.updatedAt || undefined, authors: post.authorName ? [post.authorName] : undefined },
    twitter: { card: images ? "summary_large_image" : "summary", title, description, images: images?.map((image) => image.url) },
  };
}

export default async function BlogPostPage({ params }) {
  const { slug } = await params;
  const result = await fetchBlogPost(slug);
  if (result === null) notFound();
  const post = result?.post;
  const path = post ? `/blog/${post.slug}` : "/blog";
  const crumbs = post ? [{ name: "Home", path: "/" }, { name: "Blog", path: "/blog" }, { name: post.title, path }] : [];
  const updated = post?.updatedAt && post?.publishedAt && new Date(post.updatedAt) - new Date(post.publishedAt) > 86400000;
  return <><SiteHeader /><main className="blog-page">
    <div className="blog-shell">
      <Link className="blog-back" href="/blog">← All posts</Link>
      {!post ? <p className="blog-empty">This post could not be loaded right now. Please try again in a moment.</p> : <>
        <article className="blog-post">
          <header className="blog-post-header">
            <span className="blog-meta">{formatBlogDate(post.publishedAt)} · {post.readingMinutes} min read</span>
            <h1 className="blog-post-title">{post.title}</h1>
            <p className="blog-byline">By {post.authorName || "the IP DOKAN team"}{updated ? <> · Updated <time dateTime={post.updatedAt}>{formatBlogDate(post.updatedAt)}</time></> : <> · <time dateTime={post.publishedAt}>{formatBlogDate(post.publishedAt)}</time></>}</p>
          </header>
          {post.coverImage && <img className="blog-post-cover" src={post.coverImage} alt={post.coverAlt || post.title} />}
          <BlogContent content={post.content} />
          {post.relatedPath && <aside className="blog-related-box" aria-label="Ready to buy?">
            <div><strong>Ready to buy?</strong><p>{post.relatedLabel ? `See ${post.relatedLabel}, priced in BDT and ready 3–5 minutes after payment.` : "See the matching plans, priced in BDT and ready 3–5 minutes after payment."}</p></div>
            <Link className="button button-primary" href={post.relatedPath}>{post.relatedLabel || "See plans"} <span aria-hidden="true">→</span></Link>
          </aside>}
        </article>
        {result.more?.length > 0 && <section className="blog-more"><h2>More from the blog</h2><div className="blog-grid">{result.more.map((item) => <BlogCard key={item.id} post={item} />)}</div></section>}
      </>}
    </div>
  </main>
  {post && <JsonLd data={[blogPosting(post, path), breadcrumbs(crumbs)]} />}
  <SiteFooter /></>;
}
