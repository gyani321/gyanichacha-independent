import { Suspense } from "react";
import { Goals } from "@/components/reporting/student";
export const metadata = { robots: { index: false, follow: false } };
export default function Page() {
  return (
    <Suspense>
      <Goals />
    </Suspense>
  );
}
