import app from "./app";
import { config } from "./config";
import { connectDatabase } from "./db";
import mongoose from "mongoose";

const bootstrap = async (): Promise<void> => {
  try {
    await connectDatabase();
    const server = app.listen(config.port, () => {
      console.log(`Backend listening on port ${config.port}`);
    });

    const shutdown = async (signal: string) => {
      console.log(`Received ${signal}. Shutting down backend...`);
      server.close(async () => {
        try {
          await mongoose.connection.close();
        } finally {
          process.exit(0);
        }
      });
    };

    process.on("SIGINT", () => void shutdown("SIGINT"));
    process.on("SIGTERM", () => void shutdown("SIGTERM"));

    process.on("unhandledRejection", (reason) => {
      console.error("Unhandled rejection:", reason);
    });

    process.on("uncaughtException", (error) => {
      console.error("Uncaught exception:", error);
    });
  } catch (error) {
    console.error("Failed to start backend:", error);
    process.exit(1);
  }
};

bootstrap();
