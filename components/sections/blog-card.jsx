import Link from "next/link";
import { formatBlogDate } from "@/lib/blog-api";

export function BlogCard({ post }) {
  return <Link className="blog-card" href={`/blog/${post.slug}`}>
    <div className="blog-card-image">{post.coverImage ? <img src={post.coverImage} alt="" loading="lazy" /> : <span>{post.title.charAt(0).toUpperCase()}</span>}</div>
    <div className="blog-card-body"><span className="blog-meta">{formatBlogDate(post.publishedAt)} · {post.readingMinutes} min read</span><h3>{post.title}</h3>{post.excerpt && <p>{post.excerpt}</p>}</div>
  </Link>;
}
