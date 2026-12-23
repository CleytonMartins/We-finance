"use client";

import { SessionProvider } from "next-auth/react";
import TravaApp from "@/components/TravaApp";

export default function Providers({ children }: { children: React.ReactNode }) {
  return <SessionProvider><TravaApp>{children}</TravaApp></SessionProvider>;
}
