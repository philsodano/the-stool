import type { Metadata } from "next";
import { Prose } from "@/components/prose";
export const metadata: Metadata = { title: "Responsible drinking" };
export default function Responsible() {
  return (
    <Prose eyebrow="Our position" title="Responsible drinking">
      <p>The Stool helps you pick where to go, not how much to drink. We don&apos;t run drinking challenges, streaks, badges or anything that rewards consumption.</p>
      <ul>
        <li>You must be 21+ to drink. Bring a valid ID; venues enforce their own policies.</li>
        <li>Eat something. Many listed happy hours include food deals for a reason.</li>
        <li>Plan your ride home before you go out. Never drive after drinking.</li>
        <li>Look out for your friends. If someone is unresponsive or having trouble breathing, call 911.</li>
      </ul>
      <p>Help is available 24/7: SAMHSA National Helpline, 1-800-662-4357 (free, confidential).</p>
    </Prose>
  );
}
