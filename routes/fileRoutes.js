import express from "express";
// import { uploadFile, getUserFiles, getFileById, deleteFile,togglePublicStatus } from "../controllers/fileController.js";
import { uploadFile, getUserFiles, getFileById, deleteFile,togglePublicStatus } from "../controllers/CloudinaryFileController.js";
import { protect } from "../middleware/authMiddleware.js";
import { uploadConfigs } from "../middleware/cloudinaryMiddleware.js";

const router = express.Router();
router.use(protect)

router.post("/upload", uploadConfigs.single('file'), uploadFile);
router.get("/", getUserFiles);
router.get("/:id", getFileById);
router.delete("/:id", deleteFile);
router.patch("/:id/toggle", protect, togglePublicStatus);

export default router;