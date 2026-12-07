import type { Metadata } from "next";
import { Prose } from "@/components/prose";
export const metadata: Metadata = { title: "Terms of Service" };
export default function Terms() {
  return (
    <Prose eyebrow="Legal" title="Terms of Service" updated="December 7, 2026">
      <p><strong>Draft for MVP. Have counsel review before public launch.</strong></p>
      <h2>1. What The Stool is</h2>
      <p>The Stool is an information service that lists bars, restaurants, specials and events. We do not sell, serve or deliver alcohol, and we are not affiliated with listed venues unless a listing says it is a verified business.</p>
      <h2>2. Age</h2>
      <p>Alcohol-related content is intended for people of legal drinking age (21+ in the United States). Venues set and enforce their own entry and age policies.</p>
      <h2>3. Accuracy</h2>
      <p>Specials, prices and hours change. We show each item&apos;s source and last-verified date, but we cannot guarantee any venue will honor a listed price or time. Confirm with the venue.</p>
      <h2>4. Accounts and business listings</h2>
      <p>Business users must be authorized to act for the venue they claim and must post accurate, lawful promotions that comply with Delaware and local alcohol regulations. We may remove content or revoke verification for misleading or non-compliant posts.</p>
      <h2>5. User reports</h2>
      <p>Reports must be made in good faith. We may moderate or discard reports.</p>
      <h2>6. Sponsored content</h2>
      <p>Paid placements are labeled &ldquo;Sponsored&rdquo; and do not affect organic ordering.</p>
      <h2>7. Responsible use</h2>
      <p>Do not use The Stool to encourage excessive drinking, drunk driving or underage drinking.</p>
    </Prose>
  );
}
