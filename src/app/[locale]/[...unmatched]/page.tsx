import { notFound } from "next/navigation";

// Let unmatched localized paths use the same branded recovery page as missing resources.
export default function UnmatchedPage() {
  notFound();
}
