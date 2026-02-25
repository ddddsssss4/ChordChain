import { prisma } from "db/client";
import { SongStatus, RoleType } from "db/client";

export class SongService {
    async listSongs(filters?: { ownerId?: string; status?: SongStatus }) {
        return prisma.song.findMany({
            where: {
                ...(filters?.ownerId ? { owner: { walletAddress: filters.ownerId } } : {}),
                ...(filters?.status ? { status: filters.status } : {}),
            },
            include: { owner: true, splits: { include: { user: true } } },
            orderBy: { createdAt: "desc" },
        });
    }

    async createSong(data: { title: string; description?: string; ownerId: string }) {

        return prisma.song.create({
            data: {
                title: data.title,
                description: data.description,
                owner: {
                    connectOrCreate: {
                        where: { walletAddress: data.ownerId },
                        create: { walletAddress: data.ownerId },
                    }
                },
                status: SongStatus.DRAFT,
            },
        });
    }

    async getSongById(id: string) {
        return prisma.song.findUnique({
            where: { id },
            include: {
                revisions: { orderBy: { createdAt: "desc" } },
                contributions: { include: { contributor: true } },
                splits: { include: { user: true } },
                owner: true,
            },
        });
    }

    async addRevision(
        songId: string,
        data: { versionName: string; lyrics?: string; audioUrl?: string }
    ) {
        // Note: A robust system would check if the user adding the revision has permission.
        const song = await prisma.song.findUnique({ where: { id: songId } });
        if (!song) throw new Error("Song not found");
        if (song.status !== SongStatus.DRAFT) throw new Error("Song is locked for finalized state");

        return prisma.revision.create({
            data: {
                songId,
                versionName: data.versionName,
                lyrics: data.lyrics,
                audioUrl: data.audioUrl,
            },
        });
    }

    async addContribution(
        songId: string,
        data: { contributorId: string; role: RoleType; content?: string }
    ) {
        const song = await prisma.song.findUnique({ where: { id: songId } });
        if (!song) throw new Error("Song not found");
        if (song.status !== SongStatus.DRAFT) throw new Error("Song is locked for finalized state");

        return prisma.contribution.create({
            data: {
                song: { connect: { id: songId } },
                contributor: {
                    connectOrCreate: {
                        where: { walletAddress: data.contributorId },
                        create: { walletAddress: data.contributorId },
                    }
                },
                role: data.role,
                content: data.content,
            },
        });
    }

    async updateSplits(songId: string, splitsData: { userId: string; shares: number }[]) {
        // Ensure atomicity: the song check and split deletion/creation happen safely.
        return prisma.$transaction(async (tx) => {
            const song = await tx.song.findUnique({ where: { id: songId } });
            if (!song) throw new Error("Song not found");
            if (song.status !== SongStatus.DRAFT) throw new Error("Cannot modify splits of a locked song");

            // Erase previous splits
            await tx.split.deleteMany({ where: { songId } });

            // Ensure all users exist and get their internal IDs
            const splitsWithInternalIds = await Promise.all(splitsData.map(async (split) => {
                const user = await tx.user.upsert({
                    where: { walletAddress: split.userId },
                    update: {},
                    create: { walletAddress: split.userId }
                });
                return {
                    songId,
                    userId: user.id,
                    shares: split.shares,
                };
            }));

            // Create new splits atomically
            return tx.split.createMany({
                data: splitsWithInternalIds,
            });
        });
    }
}

export const songService = new SongService();
