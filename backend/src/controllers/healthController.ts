import { Request, Response } from "express";

export const healthController = (_req: Request, res: Response): void => {
  res.json({
    status: "ok",
    service: "backend",
    timestamp: new Date().toISOString()
  });
};
