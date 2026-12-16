import { AdminDashboard } from "@/components/sections/admin-dashboard";

// Kept out of search results and link previews.
export const metadata = { title: "Admin | IP DOKAN", robots: { index: false, follow: false }, openGraph: null, twitter: null };

// The admin panel has its own sidebar and top bar (links back to the site are in the sidebar).
export default function AdminPage() {
  return <AdminDashboard />;
}
