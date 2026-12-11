import { cn } from "@/lib/utils";

/** Copyright and developer credit, shared by the public footer and the dashboard footer. */
export function CreditsBar({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "mx-auto flex flex-col items-center gap-1.5 px-4 py-4 text-center text-xs text-muted-foreground sm:flex-row sm:justify-between sm:px-6 sm:text-left",
        className,
      )}
    >
      <p>© {new Date().getFullYear()} CribLink Embu · Embu County, Kenya</p>
      <p>
        Website and system developed by{" "}
        <a
          href="https://nakolaexpertsystems.com/"
          target="_blank"
          rel="noopener"
          className="font-semibold whitespace-nowrap text-primary-strong underline-offset-4 hover:underline focus-visible:underline"
        >
          Nakola Expert Systems<span className="sr-only"> (opens in a new tab)</span>
        </a>
      </p>
    </div>
  );
}
