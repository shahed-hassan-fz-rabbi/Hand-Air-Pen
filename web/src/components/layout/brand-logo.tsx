import Image from "next/image";
import Link from "next/link";

export function BrandLogo({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="inline-flex shrink-0 items-center rounded-lg" aria-label="Likhio home">
      <Image
        src="/likhio-logo.png"
        alt="Likhio"
        width={compact ? 106 : 126}
        height={compact ? 42 : 50}
        priority
        className="h-auto w-[106px] object-contain sm:w-[126px]"
      />
    </Link>
  );
}
