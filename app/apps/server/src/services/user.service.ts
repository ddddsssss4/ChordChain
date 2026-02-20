import { prisma } from "db/client";
import type { User } from "db/client";

export class UserService {
    /**
     * Syncs the user across system boundary (Privy -> Our DB)
     */
    async syncUser(data: {
        walletAddress: string;
        email?: string;
        name?: string;
        avatarUrl?: string;
    }): Promise<User> {
        return prisma.user.upsert({
            where: { walletAddress: data.walletAddress },
            update: {
                email: data.email,
                name: data.name,
                avatarUrl: data.avatarUrl,
            },
            create: {
                walletAddress: data.walletAddress,
                email: data.email,
                name: data.name,
                avatarUrl: data.avatarUrl,
            },
        });
    }

    /**
     * Retrieves a user's full contextual data, inc. songs owned.
     */
    async getUserProfile(walletAddress: string) {
        return prisma.user.findUnique({
            where: { walletAddress },
            include: {
                ownedSongs: true,
                splits: true,
            },
        });
    }
}

export const userService = new UserService();
