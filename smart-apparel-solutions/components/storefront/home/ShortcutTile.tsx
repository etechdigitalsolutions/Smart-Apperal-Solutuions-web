import Link from "next/link";
import type { LucideIcon } from "lucide-react";

type Props = {
  title: string;
  href: string;
  icon: LucideIcon;
  tone: number;
};

export default function ShortcutTile({ title, href, icon: Icon, tone }: Props) {
  return (
    <Link href={href} className={`shortcut-tile shortcut-tile-tone-${tone}`}>
      <span className="shortcut-tile-copy">
        <strong>{title}</strong>
      </span>
      <span className="shortcut-tile-icon"><Icon size={34} strokeWidth={1.6} aria-hidden="true" /></span>
    </Link>
  );
}
