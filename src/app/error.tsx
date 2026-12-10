"use client";

export default function Error({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="ghop-content">
      <section className="ghop-workspace-panel" role="alert">
        <span className="ghop-eyebrow">WORKSPACE ERROR</span>
        <h1>The page could not be loaded.</h1>
        <p>No changes have been confirmed. Retry the page or return to the platform overview.</p>
        <div className="ghop-action-row">
          <button className="ghop-primary-action" type="button" onClick={() => reset()}>Retry page</button>
          <a className="ghop-back-link" href="/">Return to overview</a>
        </div>
      </section>
    </main>
  );
}
