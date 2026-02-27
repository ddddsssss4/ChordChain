import { Request, Response } from "express";
import { songService } from "../services/song.service";

export class SongController {
    async listSongs(req: Request, res: Response) {
        const { ownerId, status } = req.query as { ownerId?: string; status?: any };
        const songs = await songService.listSongs({ ownerId, status });
        return res.json({ status: "success", data: songs });
    }

    async createSong(req: Request, res: Response) {
        const { title, description, price, ownerId } = req.body;
        const song = await songService.createSong({ title, description, price, ownerId });
        return res.status(201).json({ status: "success", data: song });
    }

    async getSong(req: Request, res: Response) {
        const { songId } = req.params;
        const song = await songService.getSongById(songId as string);

        if (!song) {
            return res.status(404).json({ status: "error", message: "Song not found" });
        }

        return res.status(200).json({ status: "success", data: song });
    }

    async deleteSong(req: Request, res: Response) {
        const { songId } = req.params;
        try {
            await songService.deleteSong(songId as string);
            return res.status(200).json({ status: "success", message: "Song deleted" });
        } catch (err: any) {
            return res.status(400).json({ status: "error", message: err.message });
        }
    }

    async addRevision(req: Request, res: Response) {
        const { songId } = req.params;
        const { versionName, lyrics, audioUrl } = req.body;

        // Inside a complete app, we would verify here that the user is the owner or a contributor

        try {
            const revision = await songService.addRevision(songId as string, { versionName, lyrics, audioUrl });
            return res.status(201).json({ status: "success", data: revision });
        } catch (err: any) {
            return res.status(400).json({ status: "error", message: err.message });
        }
    }

    async addContribution(req: Request, res: Response) {
        const { songId } = req.params;
        const { contributorId, role, content, requestedCut } = req.body;

        try {
            const contribution = await songService.addContribution(songId as string, { contributorId, role, content, requestedCut });
            return res.status(201).json({ status: "success", data: contribution });
        } catch (err: any) {
            return res.status(400).json({ status: "error", message: err.message });
        }
    }

    async reviewContribution(req: Request, res: Response) {
        const { songId, contributionId } = req.params;
        const { status, reviewNotes } = req.body;

        try {
            const contribution = await songService.reviewContribution(songId as string, contributionId as string, { status, reviewNotes });
            return res.status(200).json({ status: "success", message: "Contribution updated", data: contribution });
        } catch (err: any) {
            return res.status(400).json({ status: "error", message: err.message });
        }
    }
}

export const songController = new SongController();
