import mongoose from "mongoose";
import { config } from "./config";

export const connectDatabase = async (): Promise<void> => {
  mongoose.set("strictQuery", true);
  await mongoose.connect(
    config.mongoUri,
    {
      serverSelectionTimeoutMS: 10_000,
      maxPoolSize: 20
    } as any
  );
};
