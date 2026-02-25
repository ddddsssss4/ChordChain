import { Request, Response } from "express";
import { songService } from "../services/song.service";

export class SongController {
    async listSongs(req: Request, res: Response) {
        const { ownerId, status } = req.query as { ownerId?: string; status?: any };
        const songs = await songService.listSongs({ ownerId, status });
        return res.json({ status: "success", data: songs });
    }

    async createSong(req: Request, res: Response) {
        const { title, description, ownerId } = req.body;
        const song = await songService.createSong({ title, description, ownerId });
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
        const { contributorId, role, content } = req.body;

        try {
            const contribution = await songService.addContribution(songId as string, { contributorId, role, content });
            return res.status(201).json({ status: "success", data: contribution });
        } catch (err: any) {
            return res.status(400).json({ status: "error", message: err.message });
        }
    }

    async updateSplits(req: Request, res: Response) {
        const { songId } = req.params;
        const { splits } = req.body;

        // Inside a complete app, we'd ensure ONLY the owner can dispatch this 
        // And potentially enforce that the contributors array must reflect split users (or inverse)

        try {
            const dbResponse = await songService.updateSplits(songId as string, splits);
            return res.status(200).json({
                status: "success",
                message: "Splits updated successfully",
                data: dbResponse
            });
        } catch (err: any) {
            return res.status(400).json({ status: "error", message: err.message });
        }
    }
}

export const songController = new SongController();
