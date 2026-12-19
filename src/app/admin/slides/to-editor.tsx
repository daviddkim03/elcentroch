"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

export function ToEditor() {
  const router = useRouter();
  useEffect(() => router.replace("/admin/edit"), [router]);
  return null;
}
