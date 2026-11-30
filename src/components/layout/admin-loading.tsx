export function AdminLoadingPanel({ message = "Loading staff area…" }: { message?: string }) {
  return (
    <div aria-busy="true" aria-live="polite" className="admin-loading-panel" role="status">
      <span aria-hidden="true" className="admin-loading-spinner" />
      <span>{message}</span>
    </div>
  );
}
