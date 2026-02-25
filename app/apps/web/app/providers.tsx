"use client";

import { PrivyProvider } from "@privy-io/react-auth";
import { toSolanaWalletConnectors } from "@privy-io/react-auth/solana";

export function Providers({ children }: { children: React.ReactNode }) {
    return (
        <PrivyProvider
            appId={process.env.NEXT_PUBLIC_PRIVY_APP_ID ?? "placeholder-privy-app-id"}
            config={{
                appearance: {
                    theme: "dark",
                    accentColor: "#7c3aed",
                    logo: "/logo.png",
                },
                externalWallets: {
                    solana: {
                        connectors: toSolanaWalletConnectors(),
                    },
                },
                embeddedWallets: {
                    solana: {
                        createOnLogin: "all-users",
                    },
                },
                loginMethods: ["wallet", "email", "google"],
            }}
        >
            {children}
        </PrivyProvider>
    );
}
