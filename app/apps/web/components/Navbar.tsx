"use client";

import Link from "next/link";
import { usePrivy, useWallets } from "@privy-io/react-auth";
import { useFundWallet, useExportWallet } from "@privy-io/react-auth/solana";
import { clsx } from "clsx";
import { useEffect, useState } from "react";
import { Wallet, Key } from "lucide-react";

export function Navbar() {
    const { ready, authenticated, login, logout, user } = usePrivy();
    const { fundWallet } = useFundWallet();
    const { exportWallet } = useExportWallet();
    const { wallets } = useWallets();
    const [scrolled, setScrolled] = useState(false);

    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 16);
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => window.removeEventListener("scroll", onScroll);
    }, []);

    const wallet =
        (user?.linkedAccounts?.find(
            (a: any) => a.type === "wallet" && a.chainType === "solana"
        ) as any)?.address ||
        (user?.linkedAccounts?.find((a) => a.type === "wallet") as any)?.address ||
        null;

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
                transition: "border-color 0.3s",
                backdropFilter: "none",
                WebkitBackdropFilter: "none",
                background: "transparent",
                borderBottom: scrolled
                    ? "1px solid rgba(255,255,255,0.08)"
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
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'var(--surface)', padding: '4px 12px', borderRadius: 100, border: '1px solid var(--border)' }}>
                                <span
                                    style={{
                                        fontSize: "0.78rem",
                                        color: "var(--text)",
                                        fontFamily: "monospace",
                                        fontWeight: 600
                                    }}
                                >
                                    {wallet.slice(0, 4)}…{wallet.slice(-4)}
                                </span>
                                <button
                                    className="btn btn-ghost"
                                    title="Fund Wallet"
                                    onClick={() => fundWallet({ address: wallet })}
                                    style={{ padding: '4px 6px', opacity: 0.8 }}
                                >
                                    <Wallet size={14} />
                                </button>
                                {user?.linkedAccounts.find(a => a.type === 'wallet' && a.address === wallet && a.walletClientType === 'privy') && (
                                    <button
                                        className="btn btn-ghost"
                                        title="Export Private Key"
                                        onClick={() => exportWallet({ address: wallet })}
                                        style={{ padding: '4px 6px', opacity: 0.8 }}
                                    >
                                        <Key size={14} />
                                    </button>
                                )}
                            </div>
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
                color: "var(--muted)",
                textDecoration: "none",
                fontSize: "0.9rem",
                fontWeight: 500,
                padding: "8px 14px",
                borderRadius: 100,
                transition: "color 0.15s, background 0.15s",
            }}
            onMouseEnter={(e) => {
                (e.currentTarget as HTMLElement).style.color = "var(--text)";
                (e.currentTarget as HTMLElement).style.background = "var(--surface-hover)";
            }}
            onMouseLeave={(e) => {
                (e.currentTarget as HTMLElement).style.color = "var(--muted)";
                (e.currentTarget as HTMLElement).style.background = "transparent";
            }}
        >
            {children}
        </Link>
    );
}
