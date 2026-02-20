import { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";
import logger from "../utils/logger";

export const errorHandler = (
    err: Error,
    req: Request,
    res: Response,
    next: NextFunction
) => {
    if (err instanceof ZodError) {
        logger.warn({ err: err.errors }, "Validation error");
        return res.status(400).json({
            status: "error",
            message: "Validation Error",
            errors: err.errors,
        });
    }

    // Handle generic and Prisma errors
    logger.error({ err }, "Unhandled Server Error");

    res.status(500).json({
        status: "error",
        message: process.env.NODE_ENV === "production" ? "Internal Server Error" : err.message,
    });
};
