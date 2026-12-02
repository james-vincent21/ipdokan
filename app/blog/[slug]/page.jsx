import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { BlogContent } from "@/components/sections/blog-content";
import { fetchBlogPost, formatBlogDate } from "@/lib/blog-api";
import { BlogCard } from "@/components/sections/blog-card";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const result = await fetchBlogPost(slug);
  if (!result?.post) return { title: "Blog | IP DOKAN" };
  const { post } = result;
  return { title: `${post.title} | IP DOKAN Blog`, description: post.excerpt || undefined, openGraph: { title: post.title, description: post.excerpt || undefined, type: "article", images: post.coverImage ? [post.coverImage] : undefined } };
}

export default async function BlogPostPage({ params }) {
  const { slug } = await params;
  const result = await fetchBlogPost(slug);
  if (result === null) notFound();
  return <><SiteHeader /><main className="blog-page">
    <div className="blog-shell">
      <Link className="blog-back" href="/blog">← All posts</Link>
      {!result ? <p className="blog-empty">This post could not be loaded right now. Please try again in a moment.</p> : <>
        <article className="blog-post">
          <header className="blog-post-header"><span className="blog-meta">{formatBlogDate(result.post.publishedAt)} · {result.post.readingMinutes} min read</span><h1 className="blog-post-title">{result.post.title}</h1></header>
          {result.post.coverImage && <img className="blog-post-cover" src={result.post.coverImage} alt="" />}
          <BlogContent content={result.post.content} />
        </article>
        {result.more?.length > 0 && <section className="blog-more"><h2>More from the blog</h2><div className="blog-grid">{result.more.map((post) => <BlogCard key={post.id} post={post} />)}</div></section>}
      </>}
    </div>
  </main><SiteFooter /></>;
}
