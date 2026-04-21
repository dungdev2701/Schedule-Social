"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/social-groups", label: "Social Groups" },
  { href: "/entity-check", label: "Entity Checker" },
  { href: "/schedules", label: "Schedules" },
];

export default function Header() {
  const pathname = usePathname();

  return (
    <header className="bg-gray-900 border-b border-gray-700">
      <div className="flex items-center justify-between px-8 h-14">
        <Link href="/" className="text-lg font-bold text-white hover:text-blue-400">
          Schedule Social
        </Link>
        <nav className="flex gap-1">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`px-4 py-2 rounded text-sm transition-colors ${
                pathname === item.href
                  ? "bg-blue-600 text-white"
                  : "text-gray-400 hover:text-white hover:bg-gray-800"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
