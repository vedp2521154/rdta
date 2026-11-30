import { AdminLoadingPanel } from "@/components/layout/admin-loading";

export default function AdminLoading() {
  return (
    <div className="admin-loading-page">
      <AdminLoadingPanel message="Loading admin page…" />
    </div>
  );
}
