import Link from "next/link";
export default function NotFound() {
  return (
    <main className="mx-auto max-w-md px-4 py-24 text-center">
      <p className="eyebrow">404</p>
      <h1 className="font-display mt-1 text-4xl font-semibold">This stool is empty</h1>
      <p className="mt-2 text-muted">That page doesn&apos;t exist.</p>
      <Link href="/" className="mt-6 inline-block font-semibold text-accent">Back to The Stool →</Link>
    </main>
  );
}
