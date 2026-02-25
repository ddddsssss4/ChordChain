"use client";

import { PrivyProvider } from "@privy-io/react-auth";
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
                        createOnLogin: "all-users",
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

