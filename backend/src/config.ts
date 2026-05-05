import dotenv from "dotenv";
import { HttpError } from "./errors/HttpError";

dotenv.config();

const parseNumber = (value: string | undefined, fallback: number, field: string): number => {
  if (!value) {
    return fallback;
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new HttpError(500, `Invalid environment value for ${field}.`);
  }
  return parsed;
};

export const config = {
  port: parseNumber(process.env.PORT, 4000, "PORT"),
  mongoUri: process.env.MONGO_URI || "mongodb://localhost:27017/nlp_arch_builder",
  mlServiceUrl: process.env.ML_SERVICE_URL || "http://localhost:8000"
};
