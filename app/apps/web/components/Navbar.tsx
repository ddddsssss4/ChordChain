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
                transition: "background 0.3s, border-color 0.3s, backdrop-filter 0.3s",
                backdropFilter: "blur(16px)",
                WebkitBackdropFilter: "blur(16px)",
                background: scrolled
                    ? "rgba(209, 189, 255, 0.85)"
                    : "rgba(204, 204, 204, 0.6)",
                borderBottom: scrolled
                    ? "1px solid rgba(255,255,255,0.12)"
                    : "1px solid rgba(255,255,255,0.06)",
            }}
        >
            {/* Logo — inline SVG, always transparent */}
            <Link href="/" style={{ display: "flex", alignItems: "center", textDecoration: "none" }}>
                <svg width="200" height="52" viewBox="0 0 200 52" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <defs>

                        <linearGradient id="cc-grad" x1="0" y1="0" x2="1" y2="1">
                            <stop offset="0%" stopColor="#4f46e5" />
                            <stop offset="50%" stopColor="#7c3aed" />
                            <stop offset="100%" stopColor="#db2777" />
                        </linearGradient>


                        <linearGradient id="cc-inner" x1="0" y1="0" x2="1" y2="1">
                            <stop offset="0%" stopColor="#1e1b4b" stopOpacity="0.6" />
                            <stop offset="100%" stopColor="#0f172a" stopOpacity="0.6" />
                        </linearGradient>
                    </defs>


                    <polygon
                        points="30,8 42,14 42,28 30,34 18,28 18,14"
                        fill="url(#cc-grad)"
                    />


                    <circle cx="15" cy="36" r="8" fill="url(#cc-grad)" />


                    <polygon
                        points="30,15 38,19 38,25 30,29 22,25 22,19"
                        fill="url(#cc-inner)"
                    />


                    <text
                        x="60"
                        y="34"
                        fontFamily="Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
                        fontWeight="700"
                        fontSize="24"
                        fill="url(#cc-grad)"
                        letterSpacing="-0.4"
                    >
                        ChordChain
                    </text>
                </svg>
            </Link>

            {/* Links */}
            <div className="text-green" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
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
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'var(--surface)', padding: '4px 12px', borderRadius: 'var(--radius-full)', border: '1px solid var(--border)' }}>
                                <span
                                    style={{
                                        fontSize: "var(--text-xs)",
                                        color: "var(--text)",
                                        fontFamily: "monospace",
                                        fontWeight: 600
                                    }}
                                >
                                    {wallet.slice(0, 4)}…{wallet.slice(-4)}
                                </span>
                                <button
                                    className="btn btn-ghost btn-icon-sm"
                                    title="Fund Wallet"
                                    onClick={() => fundWallet({ address: wallet })}
                                    style={{ opacity: 0.8 }}
                                >
                                    <Wallet size={14} />
                                </button>
                                {user?.linkedAccounts.find(a => a.type === 'wallet' && a.address === wallet && a.walletClientType === 'privy') && (
                                    <button
                                        className="btn btn-ghost btn-icon-sm"
                                        title="Export Private Key"
                                        onClick={() => exportWallet({ address: wallet })}
                                        style={{ opacity: 0.8 }}
                                    >
                                        <Key size={14} />
                                    </button>
                                )}
                            </div>
                        )}
                        <button
                            className="btn btn-ghost btn-sm"
                            onClick={logout}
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
                fontSize: "var(--text-sm)",
                fontWeight: 500,
                padding: "8px 14px",
                borderRadius: "var(--radius-full)",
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
