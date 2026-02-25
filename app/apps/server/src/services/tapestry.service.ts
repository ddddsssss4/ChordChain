import { SocialFi } from "socialfi";

const TAPESTRY_API_URL = "https://api.usetapestry.dev/v1/";
const TAPESTRY_API_KEY = process.env.TAPESTRY_API_KEY ?? "";

function getSocialFiClient(): SocialFi {
    return new SocialFi({
        baseURL: TAPESTRY_API_URL,
        apiKey: TAPESTRY_API_KEY,
    });
}

export class TapestryService {
    /**
     * Find or create a Tapestry profile for a wallet address.
     * Called automatically when a user connects their wallet in ChordChain.
     */
    async findOrCreateProfile(params: {
        walletAddress: string;
        username: string;
        bio?: string;
        imageUrl?: string;
    }) {
        const client = getSocialFiClient();

        const profile = await client.profiles.findOrCreateCreate(
            { apiKey: TAPESTRY_API_KEY },
            {
                walletAddress: params.walletAddress,
                username: params.username,
                bio: params.bio,
                blockchain: "SOLANA",
                execution: "FAST_UNCONFIRMED",
                customProperties: [
                    ...(params.imageUrl
                        ? [{ key: "profileImage", value: params.imageUrl }]
                        : []),
                    { key: "platform", value: "chordchain" },
                ],
            }
        );

        return profile;
    }

    /**
     * Fetch a Tapestry profile by wallet address.
     */
    async getProfile(walletAddress: string) {
        try {
            const res = await fetch(
                `${TAPESTRY_API_URL}profiles?walletAddress=${walletAddress}&apiKey=${TAPESTRY_API_KEY}`
            );
            if (!res.ok) return null;
            const data = await res.json();
            return data?.profile ?? null;
        } catch {
            return null;
        }
    }

    /**
     * Fetch a Tapestry profile by username.
     */
    async getProfileByUsername(username: string) {
        try {
            const res = await fetch(
                `${TAPESTRY_API_URL}profiles/${username}?apiKey=${TAPESTRY_API_KEY}`
            );
            if (!res.ok) return null;
            return await res.json();
        } catch {
            return null;
        }
    }

    /**
     * Follow a user on Tapestry's social graph.
     */
    async followUser(params: {
        followerWallet: string;
        followedWallet: string;
    }) {
        const client = getSocialFiClient();
        return client.follows.followCreate(
            { apiKey: TAPESTRY_API_KEY },
            {
                followerWalletAddress: params.followerWallet,
                followedWalletAddress: params.followedWallet,
                blockchain: "SOLANA",
                execution: "FAST_UNCONFIRMED",
            }
        );
    }

    /**
     * Unfollow a user on Tapestry's social graph.
     */
    async unfollowUser(params: {
        followerWallet: string;
        followedWallet: string;
    }) {
        const client = getSocialFiClient();
        return client.follows.followDelete(
            { apiKey: TAPESTRY_API_KEY },
            {
                followerWalletAddress: params.followerWallet,
                followedWalletAddress: params.followedWallet,
                blockchain: "SOLANA",
                execution: "FAST_UNCONFIRMED",
            }
        );
    }
}

export const tapestryService = new TapestryService();
