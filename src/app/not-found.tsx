import Link from "next/link";

export default function NotFound() {
  return (
    <main className="ghop-content">
      <section className="ghop-workspace-panel" role="status">
        <span className="ghop-eyebrow">404 · PAGE NOT FOUND</span>
        <h1>This page is not available.</h1>
        <p>The address may be incorrect, or the page may not yet be part of the registered platform workspaces.</p>
        <Link className="ghop-back-link" href="/">Return to platform overview</Link>
      </section>
    </main>
  );
}
