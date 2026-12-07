import type { Metadata } from "next";
import { Prose } from "@/components/prose";

export const metadata: Metadata = { title: "How we verify data" };

export default function AboutPage() {
  return (
    <Prose eyebrow="Data accuracy" title="How we verify every listing" updated="December 7, 2026">
      <p>The Stool answers one question: where should we go tonight? A wrong happy hour is worse than no happy hour, so accuracy beats coverage every time.</p>
      <h2>Source priority</h2>
      <p>When sources disagree we trust them in this order:</p>
      <ol className="ml-5 list-decimal space-y-1">
        <li>Direct posts from the verified business</li>
        <li>The venue&apos;s official website</li>
        <li>Official menus and promotional materials</li>
        <li>Official Instagram and Facebook accounts</li>
        <li>Google Maps and reservation/ordering listings (OpenTable, Toast)</li>
        <li>Tourism and downtown directories</li>
        <li>Reputable local news</li>
      </ol>
      <h2>What the labels mean</h2>
      <ul>
        <li><strong>Verified [date]</strong>: the date our team (or the business) last checked this item against its source. Tap it to see the sources.</li>
        <li><strong>Unconfirmed</strong>: we only found it in an undated or secondary source, or a time or price is missing.</li>
        <li><strong>Sources disagree</strong>: two sources conflict. We show the most authoritative one and say what the other says.</li>
        <li><strong>Happy hour now / On now</strong>: only shown when the schedule says it&apos;s running <em>and</em> the data is confirmed. Disputed items show &ldquo;Possibly on now · verify&rdquo; instead.</li>
        <li><strong>Verified business ✓</strong>: an owner or manager proved they run the venue. It can&apos;t be bought.</li>
        <li><strong>Sponsored</strong>: a paid placement. It never changes how organic results are ranked.</li>
      </ul>
      <h2>What we never do</h2>
      <ul>
        <li>Invent or estimate a price, time, special, event or business.</li>
        <li>Show an expired promotion as active.</li>
        <li>Use photos we don&apos;t have rights to. Venues without uploaded photos get a simple monogram.</li>
      </ul>
      <h2>Keeping it fresh</h2>
      <p>Every record carries its verification date. Anything older than 45 days is flagged stale in our admin queue for re-checking, and user reports go straight to the same queue. The refresh process only uses permitted sources: official sites, the venues themselves, and authorized integrations.</p>
    </Prose>
  );
}
