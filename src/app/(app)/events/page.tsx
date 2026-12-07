import type { Metadata } from "next";
import { EventsScreen } from "./events-screen";

export const metadata: Metadata = { title: "Live music & events" };

export default function EventsPage() {
  return <EventsScreen />;
}
