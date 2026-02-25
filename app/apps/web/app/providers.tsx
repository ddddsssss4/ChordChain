"use client";

import { PrivyProvider } from "@privy-io/react-auth";
import { toSolanaWalletConnectors } from "@privy-io/react-auth/solana";
import { UserSync } from "../components/UserSync";

export function Providers({ children }: { children: React.ReactNode }) {
    return (
        <PrivyProvider
            appId={process.env.NEXT_PUBLIC_PRIVY_APP_ID ?? "cmbdummyappid"}
            config={{
                appearance: {
                    theme: "dark",
                    accentColor: "#7c3aed",
                },
                embeddedWallets: {
                    solana: {
                        createOnLogin: "users-without-wallets",
                    },
                },
                externalWallets: {
                    solana: {
                        connectors: toSolanaWalletConnectors(),
                    },
                },
                loginMethods: ["wallet", "email", "google"],
            }}
        >
            <UserSync />
            {children}
        </PrivyProvider>
    );
}

