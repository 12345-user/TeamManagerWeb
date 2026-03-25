import { Router } from "express";
import { getUsers } from "../controllers/userController";
import { authGuard } from "../middleware/auth";

const router = Router();

router.use(authGuard);
router.get("/", getUsers);

export default router;
