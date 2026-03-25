import { Router } from "express";
import {
  createTask,
  createTaskLink,
  deleteTask,
  deleteTaskLink,
  getAllTasks,
  getMyTasks,
  getTaskLinks,
  updateMyTaskStatus,
  updateTask,
  updateTaskGraphPosition
} from "../controllers/taskController";
import { adminGuard, authGuard } from "../middleware/auth";

const router = Router();

router.use(authGuard);

router.get("/", getAllTasks);
router.get("/mine", getMyTasks);
router.post("/", adminGuard, createTask);
router.patch("/:id/status", updateMyTaskStatus);
router.patch("/:id/graph-position", adminGuard, updateTaskGraphPosition);
router.put("/:id", adminGuard, updateTask);
router.get("/links/list", getTaskLinks);
router.post("/links", adminGuard, createTaskLink);
router.delete("/links/:linkId", adminGuard, deleteTaskLink);
router.delete("/:id", adminGuard, deleteTask);

export default router;
