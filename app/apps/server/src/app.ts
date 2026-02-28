import "express-async-errors";
import express, { Request, Response } from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { errorHandler } from "./middlewares/errorHandler";

const app = express();

// Global Middlewares
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(morgan("dev"));

// Healthcheck Router
app.get("/health", (req: Request, res: Response) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
});

import userRouter from "./routes/user.routes";
import songRouter from "./routes/song.routes";
import finalizationRouter from "./routes/finalization.routes";
import tapestryRouter from "./routes/tapestry.routes";

// v1 Routes 
app.use("/api/v1/users", userRouter);
app.use("/api/v1/songs", songRouter);
app.use("/api/v1/songs", finalizationRouter);
app.use("/api/v1/tapestry", tapestryRouter);

// Fallback route
app.use((req: Request, res: Response) => {
    res.status(404).json({ error: "Route not found" });
});

// Global Error Handler
app.use(errorHandler);

export default app;
