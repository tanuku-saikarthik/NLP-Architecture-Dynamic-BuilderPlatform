import { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";
import { HttpError, isHttpError } from "../errors/HttpError";

export const notFoundHandler = (req: Request, _res: Response, next: NextFunction): void => {
  next(new HttpError(404, `Route not found: ${req.method} ${req.originalUrl}`));
};

export const errorHandler = (error: unknown, _req: Request, res: Response, _next: NextFunction): void => {
  if (error instanceof SyntaxError && "body" in error) {
    res.status(400).json({
      message: "Malformed JSON payload."
    });
    return;
  }

  if (isHttpError(error)) {
    res.status(error.statusCode).json({
      message: error.message,
      details: error.details ?? undefined
    });
    return;
  }

  if (error instanceof mongoose.Error.ValidationError) {
    res.status(400).json({
      message: "Validation failed.",
      details: Object.values(error.errors).map((entry) => entry.message)
    });
    return;
  }

  if (error instanceof mongoose.Error.CastError) {
    res.status(400).json({
      message: `Invalid value for '${error.path}'.`
    });
    return;
  }

  console.error("Unhandled backend error:", error);
  res.status(500).json({
    message: "Internal server error"
  });
};
