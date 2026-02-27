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

    async createSong(data: { title: string; description?: string; price?: number; ownerId: string }) {

        return prisma.song.create({
            data: {
                title: data.title,
                description: data.description,
                price: data.price,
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
                purchases: { include: { user: true } },
                owner: true,
            },
        });
    }

    async deleteSong(songId: string) {
        return prisma.song.delete({ where: { id: songId } });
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
        data: { contributorId: string; role: RoleType; content?: string; requestedCut?: number }
    ) {
        const song = await prisma.song.findUnique({ where: { id: songId } });
        if (!song) throw new Error("Song not found");
        if (song.status === SongStatus.FINALIZATION_PENDING) throw new Error("Song is locked for finalization processing");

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
                requestedCut: data.requestedCut,
                status: "PENDING",
            },
        });
    }

    async reviewContribution(songId: string, contributionId: string, data: { status: "ACCEPTED" | "REJECTED"; reviewNotes?: string }) {
        return prisma.$transaction(async (tx) => {
            const song = await tx.song.findUnique({ where: { id: songId } });
            if (!song) throw new Error("Song not found");
            if (song.status === SongStatus.FINALIZATION_PENDING) throw new Error("Cannot review contributions of a song pending finalization");

            const contrib = await tx.contribution.findUnique({ where: { id: contributionId, songId } });
            if (!contrib) throw new Error("Contribution not found");

            const updatedContrib = await tx.contribution.update({
                where: { id: contributionId },
                data: { status: data.status, content: data.reviewNotes ? `${contrib.content || ""} [Owner Note: ${data.reviewNotes}]` : contrib.content },
            });

            // If accepted, recreate splits immediately based on all ACCEPTED contributions
            if (data.status === "ACCEPTED") {
                const allAccepted = await tx.contribution.findMany({
                    where: { songId, status: "ACCEPTED" }
                });

                // Clear old splits
                await tx.split.deleteMany({ where: { songId } });

                let totalContributorCut = 0;
                const newSplits = [];

                for (const acc of allAccepted) {
                    const cut = acc.requestedCut || 0;
                    totalContributorCut += cut;
                    newSplits.push({ songId, userId: acc.contributorId, fixedCut: cut });
                }

                // If song has a set price, ensure cuts don't exceed price. If not, validate during finalization.
                if (song.price && totalContributorCut > song.price) {
                    throw new Error("Total requested cuts exceed the current song price. Cannot accept.");
                }

                // Deduplicate splits by user (a user might have multiple accepted contributions)
                // Just use the sum of their fixed cuts
                const splitMap = new Map<string, number>();
                for (const s of newSplits) {
                    splitMap.set(s.userId, (splitMap.get(s.userId) || 0) + s.fixedCut);
                }

                const finalSplits = Array.from(splitMap.entries()).map(([userId, fixedCut]) => ({
                    songId,
                    userId,
                    fixedCut,
                }));

                await tx.split.createMany({ data: finalSplits });
            }

            return updatedContrib;
        });
    }
}

export const songService = new SongService();
