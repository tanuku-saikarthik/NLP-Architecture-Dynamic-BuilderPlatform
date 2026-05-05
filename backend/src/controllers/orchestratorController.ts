import { Request, Response } from "express";
import { generateCode, validateArchitecture } from "../services/mlService";
import { asyncHandler } from "../utils/asyncHandler";
import { sanitizeArchitecturePayload } from "../validators/architectureValidator";

export const validateController = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const payload = sanitizeArchitecturePayload(req.body);
  const result = await validateArchitecture(payload);
  res.json(result);
});

export const codegenController = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const payload = sanitizeArchitecturePayload(req.body);
  const result = await generateCode(payload);
  res.json(result);
});
