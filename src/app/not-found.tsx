import Link from "next/link";

export default function NotFound() {
  return (
    <div className="py-16 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">Page not found</h1>
      <p className="mt-2 text-muted">
        That show, movie or page doesn&apos;t exist.
      </p>
      <Link
        href="/search"
        className="mt-5 inline-block rounded-full bg-accent px-5 py-2 text-sm font-semibold text-accent-ink hover:opacity-90"
      >
        Search
      </Link>
    </div>
  );
}
