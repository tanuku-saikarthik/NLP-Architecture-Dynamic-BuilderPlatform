import express from "express";
import cors from "cors";
import { randomUUID } from "crypto";
import routes from "./routes";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";

const app = express();

app.use(
  cors({
    origin: true,
    credentials: false
  })
);
app.use(express.json({ limit: "2mb" }));
app.use((req, res, next) => {
  res.setHeader("X-Request-Id", randomUUID());
  next();
});

app.use("/api", routes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
