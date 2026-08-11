import Image from "next/image";
import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 py-16 text-center">
      <Image
        src="/images/banners/academybanner.png"
        alt="FiveM Coach"
        width={1200}
        height={337}
        className="mb-8 w-full max-w-sm"
        priority
      />
      <h1 className="text-6xl font-bold text-foreground/20 font-display">
        404
      </h1>
      <h2 className="mt-2 text-lg font-bold text-foreground font-display">
        Page not found
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">
        The page you&apos;re looking for doesn&apos;t exist or has been moved.
      </p>
      <div className="mt-6 flex flex-col items-center gap-3 sm:flex-row">
        <Link
          href="/"
          className="rounded-lg bg-foreground px-5 py-2.5 text-sm font-semibold text-card transition-opacity hover:opacity-90"
        >
          Back to home
        </Link>
        <Link
          href="/blog"
          className="rounded-lg border border-border px-5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-secondary/40"
        >
          Read the blog
        </Link>
      </div>
    </div>
  );
}

