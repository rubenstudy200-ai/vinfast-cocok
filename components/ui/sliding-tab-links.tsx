import Link from "next/link";
import type { CSSProperties } from "react";

export type SlidingTabLink = {
  href: string;
  label: string;
  active: boolean;
};

/**
 * Tab navigasi (Link) dengan pil aktif yang meluncur, untuk filter berbasis URL
 * seperti periode dashboard admin atau filter tingkat minat prospek.
 */
export function SlidingTabLinks({
  links,
  ariaLabel,
  className = "",
}: {
  links: readonly SlidingTabLink[];
  ariaLabel: string;
  className?: string;
}) {
  const activeIndex = Math.max(
    0,
    links.findIndex((l) => l.active),
  );
  const style = {
    "--vf-tab-count": links.length,
    "--vf-tab-index": activeIndex,
  } as CSSProperties;

  return (
    <nav aria-label={ariaLabel} className={className}>
      <div className="vf-sliding-tabs" style={style}>
        <span className="vf-sliding-indicator" aria-hidden="true" />
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            aria-current={link.active ? "page" : undefined}
            className="vf-sliding-tab"
          >
            {link.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
