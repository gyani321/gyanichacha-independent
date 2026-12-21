import { Suspense } from "react";
import { Reports } from "@/components/reporting/reports";
export const metadata = { robots: { index: false, follow: false } };
export default function Page() {
  return (
    <Suspense>
      <Reports shared />
    </Suspense>
  );
}
