import { Router } from "express";
import {
  addSnapshotController,
  cloneProjectController,
  createProjectController,
  deleteProjectController,
  getProjectController,
  listProjectsController,
  listPublicProjectsController,
  listSnapshotsController,
  restoreSnapshotController,
  updateProjectController
} from "../controllers/projectController";

const router = Router();

router.post("/", createProjectController);
router.get("/", listProjectsController);
router.get("/public/gallery", listPublicProjectsController);
router.post("/:id/clone", cloneProjectController);
router.get("/:id/snapshots", listSnapshotsController);
router.post("/:id/snapshots", addSnapshotController);
router.post("/:id/restore/:snapshotId", restoreSnapshotController);
router.get("/:id", getProjectController);
router.put("/:id", updateProjectController);
router.delete("/:id", deleteProjectController);

export default router;
