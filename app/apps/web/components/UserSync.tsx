"use client";

import { usePrivy } from "@privy-io/react-auth";
import { useEffect, useRef } from "react";
import { Users, TapestryProfiles } from "../lib/api";

/**
 * Invisible component that syncs the authenticated user to our
 * backend DB and Tapestry on every login / page load.
 */
export function UserSync() {
    const { ready, authenticated, user } = usePrivy();
    const hasSynced = useRef(false);

    useEffect(() => {
        if (!ready || !authenticated || !user || hasSynced.current) return;

        const wallet =
            (user.linkedAccounts?.find(
                (a: any) => a.type === "wallet" && a.chainType === "solana"
            ) as any)?.address ||
            (user.linkedAccounts?.find((a) => a.type === "wallet") as any)?.address;
        if (!wallet) return;

        hasSynced.current = true;

        // Fire-and-forget: sync user to our Prisma DB
        Users.sync({
            walletAddress: wallet,
            email: user.email?.address,
            name: user.google?.name ?? undefined,
        }).catch(() => { });

        // Fire-and-forget: ensure Tapestry profile exists
        // Username defaults to first 8 chars of wallet if no better option
        const username =
            user.google?.name?.replace(/\s+/g, "").toLowerCase().slice(0, 16) ??
            wallet.slice(0, 8);

        TapestryProfiles.upsert({
            walletAddress: wallet,
            username:user.google?.name ?? "",
        }).catch(() => { });
    }, [ready, authenticated, user]);

    return null; // renders nothing
}
