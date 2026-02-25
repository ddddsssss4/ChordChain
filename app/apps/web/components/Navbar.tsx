"use client";

import Link from "next/link";
import { usePrivy } from "@privy-io/react-auth";
import { clsx } from "clsx";
import { useEffect, useState } from "react";

export function Navbar() {
    const { ready, authenticated, login, logout, user } = usePrivy();
    const [scrolled, setScrolled] = useState(false);

    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 16);
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => window.removeEventListener("scroll", onScroll);
    }, []);

    const wallet =
        user?.linkedAccounts?.find((a) => a.type === "wallet")?.address ?? null;

    return (
        <nav
            style={{
                position: "fixed",
                top: 0,
                left: 0,
                right: 0,
                zIndex: 100,
                padding: "0 24px",
                height: "64px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                transition: "background 0.3s, box-shadow 0.3s, border-color 0.3s",
                backdropFilter: scrolled ? "blur(24px) saturate(180%)" : "none",
                WebkitBackdropFilter: scrolled ? "blur(24px) saturate(180%)" : "none",
                background: scrolled
                    ? "rgba(6, 0, 15, 0.75)"
                    : "transparent",
                borderBottom: scrolled
                    ? "1px solid rgba(255,255,255,0.07)"
                    : "1px solid transparent",
            }}
        >
            {/* Logo */}
            <Link
                href="/"
                style={{
                    fontFamily: "var(--font-display)",
                    fontWeight: 800,
                    fontSize: "1.35rem",
                    textDecoration: "none",
                    background: "linear-gradient(135deg, #facc15, #ec4899)",
                    WebkitBackgroundClip: "text",
                    WebkitTextFillColor: "transparent",
                    backgroundClip: "text",
                    letterSpacing: "-0.03em",
                }}
            >
                ChordChain
            </Link>

            {/* Links */}
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <NavLink href="/discover">Discover</NavLink>
                {authenticated && wallet && (
                    <NavLink href={`/profile/${wallet}`}>My Profile</NavLink>
                )}
                {authenticated && (
                    <NavLink href="/dashboard">Dashboard</NavLink>
                )}
            </div>

            {/* Auth */}
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                {!ready ? (
                    <div
                        className="skeleton"
                        style={{ width: 90, height: 36, borderRadius: 100 }}
                    />
                ) : authenticated ? (
                    <>
                        {wallet && (
                            <span
                                style={{
                                    fontSize: "0.78rem",
                                    color: "rgba(255,255,255,0.45)",
                                    fontFamily: "monospace",
                                }}
                            >
                                {wallet.slice(0, 4)}…{wallet.slice(-4)}
                            </span>
                        )}
                        <button
                            className="btn btn-ghost"
                            onClick={logout}
                            style={{ fontSize: "0.82rem", padding: "8px 16px" }}
                        >
                            Sign out
                        </button>
                    </>
                ) : (
                    <button className="btn btn-primary" onClick={login}>
                        Connect Wallet
                    </button>
                )}
            </div>
        </nav>
    );
}

function NavLink({
    href,
    children,
}: {
    href: string;
    children: React.ReactNode;
}) {
    return (
        <Link
            href={href}
            style={{
                color: "rgba(255,255,255,0.6)",
                textDecoration: "none",
                fontSize: "0.9rem",
                fontWeight: 500,
                padding: "8px 14px",
                borderRadius: 100,
                transition: "color 0.15s, background 0.15s",
            }}
            onMouseEnter={(e) => {
                (e.currentTarget as HTMLElement).style.color = "#fff";
                (e.currentTarget as HTMLElement).style.background =
                    "rgba(255,255,255,0.06)";
            }}
            onMouseLeave={(e) => {
                (e.currentTarget as HTMLElement).style.color =
                    "rgba(255,255,255,0.6)";
                (e.currentTarget as HTMLElement).style.background = "transparent";
            }}
        >
            {children}
        </Link>
    );
}
