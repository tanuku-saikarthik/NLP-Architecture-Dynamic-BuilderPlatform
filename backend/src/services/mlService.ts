import axios from "axios";
import { config } from "../config";
import {
  ArchitecturePayload,
  CodeGenerationResult,
  ValidationResult
} from "../types/architecture";
import { HttpError } from "../errors/HttpError";

const mlClient = axios.create({
  baseURL: config.mlServiceUrl,
  timeout: 20000,
  headers: {
    "Content-Type": "application/json"
  }
});

const sleep = async (ms: number): Promise<void> => {
  await new Promise((resolve) => setTimeout(resolve, ms));
};

const shouldRetry = (error: any): boolean => {
  if (!error) {
    return false;
  }

  const code = error.code as string | undefined;
  if (code === "ECONNABORTED" || code === "ECONNREFUSED" || code === "ETIMEDOUT") {
    return true;
  }

  const status = error?.response?.status as number | undefined;
  return status !== undefined && status >= 500;
};

const unwrapMlServiceError = (error: any, fallbackMessage: string): never => {
  const detail = error?.response?.data?.detail;

  if (detail && typeof detail === "object") {
    const message = typeof detail.message === "string" ? detail.message : fallbackMessage;
    throw new HttpError(400, message, detail);
  }

  if (typeof detail === "string") {
    throw new HttpError(400, detail);
  }

  const status = error?.response?.status as number | undefined;
  if (status && status >= 500) {
    throw new HttpError(502, "ML service failed while handling the request.");
  }

  throw new HttpError(400, String(error?.message || fallbackMessage));
};

const postWithRetry = async <T>(path: string, payload: ArchitecturePayload, fallbackMessage: string): Promise<T> => {
  const attempts = 2;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await mlClient.post<T>(path, payload);
      return response.data;
    } catch (error: any) {
      const retry = attempt < attempts && shouldRetry(error);
      if (retry) {
        await sleep(250 * attempt);
        continue;
      }
      unwrapMlServiceError(error, fallbackMessage);
    }
  }

  throw new HttpError(502, "ML service unavailable.");
};

export const validateArchitecture = async (
  architecture: ArchitecturePayload
): Promise<ValidationResult> => {
  return postWithRetry<ValidationResult>("/validate", architecture, "Validation failed.");
};

export const generateCode = async (
  architecture: ArchitecturePayload
): Promise<CodeGenerationResult> => {
  return postWithRetry<CodeGenerationResult>("/generate", architecture, "Code generation failed.");
};
