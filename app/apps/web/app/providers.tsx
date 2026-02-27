"use client";

import { PrivyProvider  } from "@privy-io/react-auth";
import { toSolanaWalletConnectors } from "@privy-io/react-auth/solana";
import { UserSync  } from "../components/UserSync";
import {createSolanaRpc, createSolanaRpcSubscriptions} from "@solana/kit";


export function Providers({ children }: { children: React.ReactNode }) {
    return (
        <PrivyProvider
            appId={process.env.NEXT_PUBLIC_PRIVY_APP_ID ?? "cmbdummyappid"}
            config={{
                solana: {
                    rpcs: {
                        'solana:mainnet': {
                            rpc: createSolanaRpc('http://127.0.0.1:8899'),
                            rpcSubscriptions: createSolanaRpcSubscriptions('ws://127.0.0.1:8900'),
                        },
                    },
                },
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

