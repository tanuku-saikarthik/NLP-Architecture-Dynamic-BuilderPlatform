import { Router } from "express";
import { codegenController, validateController } from "../controllers/orchestratorController";

const router = Router();

router.post("/validate", validateController);
router.post("/codegen", codegenController);

export default router;
