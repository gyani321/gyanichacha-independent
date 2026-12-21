import { Suspense } from "react";
import { TutorAdmin } from "@/components/learning/tutor";

export default function Page() {
  return (
    <Suspense>
      <TutorAdmin />
    </Suspense>
  );
}
