import Image from "next/image";
import { APP_NAME } from "@/config";
import { cn } from "@/lib/utils";

export function BrandIcon({ className }: { className?: string }) {
  return (
    <Image
      src="/assets/brand/brand-icon.png"
      width={512}
      height={512}
      sizes="80px"
      alt=""
      className={className ?? "size-10"}
    />
  );
}

export function Logo({
  className,
  compact = false,
  tagline,
}: {
  className?: string;
  compact?: boolean;
  tagline?: string;
}) {
  if (compact) return <BrandIcon className={cn("size-9", className)} />;
  return (
    <span className={cn("inline-flex max-w-full flex-col align-middle", className)}>
      <Image
        src="/assets/brand/gyanichacha-logo.png"
        alt={APP_NAME}
        width={1086}
        height={199}
        sizes="200px"
        className="h-auto w-40 max-w-full mix-blend-multiply"
      />
      {tagline && (
        <span className="hidden text-[10px] leading-3 text-muted md:block">{tagline}</span>
      )}
    </span>
  );
}
