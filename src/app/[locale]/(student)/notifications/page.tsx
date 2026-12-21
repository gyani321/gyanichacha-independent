import { Suspense } from "react";
import { Inbox } from "@/components/reporting/student";
export const metadata = { robots: { index: false, follow: false } };
export default function Page() {
  return (
    <Suspense>
      <Inbox />
    </Suspense>
  );
}
