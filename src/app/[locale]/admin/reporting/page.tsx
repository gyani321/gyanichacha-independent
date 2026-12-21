import { Suspense } from "react";
import { Reporting } from "@/components/reporting/admin";
export const metadata = { robots: { index: false, follow: false } };
export default function Page() {
  return (
    <Suspense>
      <Reporting />
    </Suspense>
  );
}
