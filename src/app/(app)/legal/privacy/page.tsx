import type { Metadata } from "next";
import { Prose } from "@/components/prose";
export const metadata: Metadata = { title: "Privacy" };
export default function Privacy() {
  return (
    <Prose eyebrow="Legal" title="Privacy Policy" updated="December 7, 2026">
      <p><strong>Draft for MVP. Have counsel review before public launch.</strong></p>
      <h2>Without an account</h2>
      <p>Favorites, saves and preferences are stored in your browser&apos;s local storage and never leave your device.</p>
      <h2>Location</h2>
      <p>Only requested when you tap a distance filter or &ldquo;Show my location&rdquo;. It is used in your browser to calculate distance and is never sent to or stored on our servers.</p>
      <h2>With an account</h2>
      <p>We store your email, favorites, saves and notification settings so they sync across devices. You can delete your account and data at any time.</p>
      <h2>Analytics</h2>
      <p>We count anonymous events (a bar profile view, a directions tap) per venue so bars can see engagement. We do not store IP addresses or build advertising profiles, and we do not sell personal data.</p>
      <h2>Reports</h2>
      <p>Inaccuracy reports may be submitted anonymously. To limit spam we keep a one-way hash of request metadata for a short period.</p>
    </Prose>
  );
}
