import { Router } from "express";
import {
  createTask,
  createTaskLink,
  deleteTask,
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
router.delete("/:id", adminGuard, deleteTask);
router.get("/links/list", getTaskLinks);
router.post("/links", adminGuard, createTaskLink);

export default router;
