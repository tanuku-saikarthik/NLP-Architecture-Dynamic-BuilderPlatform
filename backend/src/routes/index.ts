import { Router } from "express";
import projectRoutes from "./projectRoutes";
import orchestratorRoutes from "./orchestratorRoutes";
import { healthController } from "../controllers/healthController";

const router = Router();

router.get("/health", healthController);
router.use("/projects", projectRoutes);
router.use("/", orchestratorRoutes);

export default router;
