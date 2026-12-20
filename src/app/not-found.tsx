import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import logo from "@/assests/logo.png";
import styles from "./not-found.module.css";

// Unknown URLs are answered by the App Router (it owns `/`), so
// src/pages/404.js never renders for them. This keeps that page on the shared
// Aquakart tokens instead of Next's unstyled default.
export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: true },
};

const LINKS = [
  { href: "/shop", label: "Shop products" },
  { href: "/compare", label: "Compare" },
  { href: "/blogs", label: "Water guides" },
  { href: "/contact-us", label: "Contact us" },
];

export default function NotFound() {
  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <Link href="/" className={styles.brand} aria-label="Aquakart home">
          <Image src={logo} alt="" width={36} height={36} priority />
          <span>Aquakart</span>
        </Link>
        <p className={styles.eyebrow}>Error 404</p>
        <h1 className={styles.title}>This page isn’t here.</h1>
        <p className={styles.lede}>
          The link may be old or mistyped. Ask Aqua on the home page, or pick up
          where most people go next.
        </p>
        <div className={styles.actions}>
          <Link href="/" className={styles.primary}>
            Ask Aqua
          </Link>
          <Link href="/shop" className={styles.secondary}>
            Browse the shop
          </Link>
        </div>
        <nav aria-label="Popular pages" className={styles.links}>
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href}>
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </main>
  );
}
