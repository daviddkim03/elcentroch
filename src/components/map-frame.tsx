"use client";

import { useContent } from "@/lib/content";
import { useDebouncedValue } from "@/lib/use-debounced-value";

/** Google's map of the church's address, so the map follows when the address is changed. */
export function MapFrame({ className }: { className: string }) {
  const { text } = useContent();
  // Not on every keystroke while the address is being typed in the editor.
  const address = useDebouncedValue(text("church.address"), 800);
  return <iframe title="map" src={`https://www.google.com/maps?q=${encodeURIComponent(address)}&output=embed`} className={className} loading="lazy" />;
}
