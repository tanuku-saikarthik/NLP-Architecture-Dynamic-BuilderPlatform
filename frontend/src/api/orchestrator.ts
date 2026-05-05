import { apiClient } from "./client";
import { Architecture, GeneratedFiles, ValidationResult } from "../types/architecture";

export const validateArchitecture = async (
  payload: Architecture
): Promise<ValidationResult> => {
  const response = await apiClient.post<ValidationResult>("/validate", payload);
  return response.data;
};

export const generateCode = async (payload: Architecture): Promise<GeneratedFiles> => {
  const response = await apiClient.post<GeneratedFiles>("/codegen", payload);
  return response.data;
};
