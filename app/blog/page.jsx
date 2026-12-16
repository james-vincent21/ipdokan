import { BlogList, blogMetadata } from "@/components/seo/blog-list";

// Title, description, H1 and intro: Admin → SEO → Blog.
export const dynamic = "force-dynamic";
export const generateMetadata = () => blogMetadata(1);

export default function BlogPage() {
  return <BlogList page={1} />;
}
