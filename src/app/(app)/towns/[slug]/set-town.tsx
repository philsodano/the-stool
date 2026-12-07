"use client";
import { Button } from "@/components/ui";
export function SetTownButton({ slug }: { slug: string }) {
  return (
    <Button variant="gold" onClick={() => { document.cookie = `stool_town=${slug}; path=/; max-age=31536000; samesite=lax`; location.href = "/"; }}>
      Make this my town
    </Button>
  );
}
