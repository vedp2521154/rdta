export default function PublicLoading() {
  return (
    <div aria-busy="true" aria-live="polite" className="page-container loading-page">
      <span className="eyebrow">Public information</span>
      <p>Loading this page…</p>
      <div aria-hidden="true" className="loading-rule" />
    </div>
  );
}
