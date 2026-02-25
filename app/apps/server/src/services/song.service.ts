import { prisma } from "db/client";
import { SongStatus, RoleType } from "db/client";

export class SongService {
    async listSongs(filters?: { ownerId?: string; status?: SongStatus }) {
        return prisma.song.findMany({
            where: {
                ...(filters?.ownerId ? { ownerId: filters.ownerId } : {}),
                ...(filters?.status ? { status: filters.status } : {}),
            },
            include: { owner: true, splits: true },
            orderBy: { createdAt: "desc" },
        });
    }

    async createSong(data: { title: string; description?: string; ownerId: string }) {

        return prisma.song.create({
            data: {
                title: data.title,
                description: data.description,
                ownerId: data.ownerId,
                status: SongStatus.DRAFT,
            },
        });
    }

    async getSongById(id: string) {
        return prisma.song.findUnique({
            where: { id },
            include: {
                revisions: { orderBy: { createdAt: "desc" } },
                contributions: true,
                splits: true,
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
                songId,
                contributorId: data.contributorId,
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

            // Verify that all users being given a split actually exist
            for (const split of splitsData) {
                const userExists = await tx.user.findUnique({ where: { id: split.userId } });
                if (!userExists) throw new Error(`User ${split.userId} not found`);
            }

            // Erase previous splits
            await tx.split.deleteMany({ where: { songId } });

            // Create new splits atomically
            return tx.split.createMany({
                data: splitsData.map((s) => ({
                    songId,
                    userId: s.userId,
                    shares: s.shares,
                })),
            });
        });
    }
}

export const songService = new SongService();
