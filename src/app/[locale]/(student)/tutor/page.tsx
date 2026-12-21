import { Suspense } from "react";
import { Tutor } from "@/components/learning/tutor";

export default function Page() {
  return (
    <Suspense>
      <Tutor />
    </Suspense>
  );
}
