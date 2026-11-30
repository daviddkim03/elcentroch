"use client";

import { useContent } from "@/lib/content";

type Props = Omit<React.ComponentProps<"a">, "href">;

/** Calls the church's number. */
export function PhoneLink(props: Props) {
  const { text } = useContent();
  return <a href={`tel:${text("church.phone")}`} {...props} />;
}

/** The church's address on Google Maps. */
export function MapLink(props: Props) {
  const { text } = useContent();
  return (
    <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(text("church.address"))}`} target="_blank" rel="noreferrer" {...props} />
  );
}
