import { notFound, permanentRedirect } from "next/navigation";
import { BlogList, blogMetadata } from "@/components/seo/blog-list";

// /blog/page/2, /blog/page/3…; /blog/page/1 is /blog.
export const dynamic = "force-dynamic";

function pageNumber(value) {
  return /^\d{1,4}$/.test(value) ? Number(value) : 0;
}

export async function generateMetadata({ params }) {
  const page = pageNumber((await params).page);
  return page >= 2 ? blogMetadata(page) : { robots: { index: false } };
}

export default async function BlogListPage({ params }) {
  const page = pageNumber((await params).page);
  if (page === 1) permanentRedirect("/blog");
  if (page < 2) notFound();
  return <BlogList page={page} />;
}
