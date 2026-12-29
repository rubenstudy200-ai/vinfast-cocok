import type { ReactNode } from "react";

/** Ikon garis konsisten untuk semua item menu (header, sidebar, subnav mobile). */
export function NavIcon({
  href,
  className = "h-4 w-4 shrink-0",
}: {
  href: string;
  className?: string;
}) {
  const path = ((): ReactNode => {
    if (href === "/rekomendasi") {
      return (
        <>
          <path d="M12 3.5l1.9 4.1 4.6.5-3.4 3.1.9 4.5L12 13.5l-4 2.2.9-4.5L5.5 8.1l4.6-.5L12 3.5z" />
        </>
      );
    }
    if (href === "/simulasi-biaya") {
      return (
        <>
          <rect x="5" y="3.5" width="14" height="17" rx="2" />
          <path d="M8.5 8h7M8.5 12h2M13 12h2.5M8.5 15.5h2M13 15.5h2.5" />
        </>
      );
    }
    if (href === "/booking") {
      return (
        <>
          <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
          <path d="M8 3.5v3M16 3.5v3M3.5 10h17M8 14h3" />
        </>
      );
    }
    if (href === "/notifikasi") {
      return (
        <>
          <path d="M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 1.5h-15L6 16.5z" />
          <path d="M10 20.5a2.2 2.2 0 0 0 4 0" />
        </>
      );
    }
    if (href.startsWith("/?inbox")) {
      return (
        <>
          <path d="M4 13.5 6.2 6.8A2 2 0 0 1 8.1 5.4h7.8a2 2 0 0 1 1.9 1.4L20 13.5v3.6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-3.6z" />
          <path d="M4 13.5h4.2l1.3 2h5l1.3-2H20" />
        </>
      );
    }
    if (href === "/admin") {
      return (
        <>
          <rect x="4" y="4" width="7" height="7" rx="1.5" />
          <rect x="13" y="4" width="7" height="7" rx="1.5" />
          <rect x="4" y="13" width="7" height="7" rx="1.5" />
          <rect x="13" y="13" width="7" height="7" rx="1.5" />
        </>
      );
    }
    if (href === "/admin/models") {
      return (
        <>
          <path d="M3.5 15.5l1.6-4.2A2 2 0 0 1 7 10h10a2 2 0 0 1 1.9 1.3l1.6 4.2v3a1.5 1.5 0 0 1-1.5 1.5h-1A1.5 1.5 0 0 1 16.5 18h-9A1.5 1.5 0 0 1 6 20H5a1.5 1.5 0 0 1-1.5-1.5v-3z" />
          <path d="M4 15.5h16M7.5 9l1-2.5h7L16.5 9" />
          <circle cx="7.5" cy="16" r="0.8" />
          <circle cx="16.5" cy="16" r="0.8" />
        </>
      );
    }
    if (href === "/admin/dealers") {
      return (
        <>
          <path d="M12 21s6-5.2 6-10.5A6 6 0 0 0 6 10.5C6 15.8 12 21 12 21z" />
          <circle cx="12" cy="10.5" r="2.2" />
        </>
      );
    }
    if (href === "/admin/documents") {
      return (
        <>
          <path d="M7 3.5h7l4 4V20a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 20V5A1.5 1.5 0 0 1 7.5 3.5H7z" />
          <path d="M14 3.5V8h4M9 12h6M9 15.5h6" />
        </>
      );
    }
    if (href === "/admin/users") {
      return (
        <>
          <circle cx="9" cy="8" r="3" />
          <path d="M3.5 19.5c.4-3.2 2.6-5 5.5-5s5.1 1.8 5.5 5" />
          <path d="M16 5.5a2.8 2.8 0 0 1 0 5.4M17 14.6c1.9.4 3.1 1.9 3.5 4.4" />
        </>
      );
    }
    if (href === "/sales/prospek") {
      return (
        <>
          <circle cx="9" cy="8" r="3" />
          <path d="M3.5 19.5c.4-3.2 2.6-5 5.5-5s5.1 1.8 5.5 5M16 5.5a2.8 2.8 0 0 1 0 5.4M17 14.6c1.9.4 3.1 1.9 3.5 4.4" />
        </>
      );
    }
    if (href === "/sales/booking") {
      return (
        <>
          <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
          <path d="M8 3.5v3M16 3.5v3M3.5 10h17M8.5 14l2.3 2.3 4.2-4.3" />
        </>
      );
    }
    // fallback: titik
    return <circle cx="12" cy="12" r="3" />;
  })();

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {path}
    </svg>
  );
}
