import multer from "multer";
import path from "path";
import fs from "fs/promises";
import crypto from "crypto";

const UPLOAD_CONFIG = {
    MAX_FILE_SIZE: 50 * 1024 * 1024,
    MAX_FILES: 5,
    UPLOAD_BASE_DIR: "uploads",
    ALLOWED_MIME_TYPES: {
        images: ["image/jpeg", "image/jpg", "image/png", "image/gif", "image/webp"],
        documents: ["application/pdf", "text/plain", "text/csv"],
        office: [
            "application/msword",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "application/vnd.ms-excel",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        ]
    }
};

const getAllowedMimeTypes = () => {
    return Object.values(UPLOAD_CONFIG.ALLOWED_MIME_TYPES).flat();
};

const createUploadDirectories = async () => {
    try {
        const directories = [
            path.join(UPLOAD_CONFIG.UPLOAD_BASE_DIR, 'images'),
            path.join(UPLOAD_CONFIG.UPLOAD_BASE_DIR, 'documents'),
            path.join(UPLOAD_CONFIG.UPLOAD_BASE_DIR, 'temp')
        ];

        for (const dir of directories) {
            try {
                await fs.access(dir);
            } catch {
                await fs.mkdir(dir, { recursive: true });
                console.log(`Created directory: ${dir}`);
            }
        };

    } catch (error) {
        console.error("Failed to create upload directories:", error);
        throw new Error("Upload system initialization failed");
    };
};

await createUploadDirectories();

const generateSecureFilename = (originalName, userId) => {
    const ext = path.extname(originalName).toLowerCase();
    const timestamp = Date.now();
    const randomBytes = crypto.randomBytes(8).toString('hex');
    const userHash = userId ? crypto.createHash("md5").update(userId.toString()).digest("hex").substring(0, 8) : "anon";

    return `${timestamp}_${userHash}_${randomBytes}${ext}`
};

const getFileCategory = (mimetype) => {
    if (UPLOAD_CONFIG.ALLOWED_MIME_TYPES.images.includes(mimetype)) {
        return "images";
    }
    if (UPLOAD_CONFIG.ALLOWED_MIME_TYPES.documents.includes(mimetype) ||
        UPLOAD_CONFIG.ALLOWED_MIME_TYPES.office.includes(mimetype)) {
        return "documents";
    }
    return "temp";
};

const storage = multer.diskStorage({
    destination: async (req, file, cb) => {
        try {
            const category = getFileCategory(file.mimetype);
            const uploadPath = path.join(UPLOAD_CONFIG.UPLOAD_BASE_DIR, category);

            try {
                await fs.access(uploadPath);
            } catch {
                await fs.mkdir(uploadPath, { recursive: true });
            }
            cb(null, uploadPath);
        } catch (error) {
            cb(new Error(`Failed to create upload directory: ${error.message}`));
        }
    },

    filename: (req, file, cb) => {
        try {
            const userId = req.user?.id;
            const secureFilename = generateSecureFilename(file.originalname, userId);

            cb(null, secureFilename);
        } catch (error) {
            cb(new Error(`Failed to generate filename: ${error.message}`));
        }
    }
});

const fileFilter = (req, file, cb) => {
    try {
        const allowedMimeTypes = getAllowedMimeTypes();

        if (!allowedMimeTypes.includes(file.mimetype)) {
            return cb(new Error(`Unsupported file type: ${file.mimetype}. Allowed types: ${allowedMimeTypes.join(", ")}`), false);
        }
        const sanitizedName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "");
        if (sanitizedName.length === 0) {
            return cb(new Error("Invalid filename characters"), false);
        }

        if (file.originalname.length > 255) {
            return cb(new Error("Filename too long (max 255 characters)"), false);
        }

        cb(null, true)
    } catch (error) {
        cb(new Error(`File validation error: ${error.message}`), false);
    }
};

export const uploadConfigs = {

    single: (fieldName = "file") => multer({
        storage,
        fileFilter,
        limits: {
            fileSize: UPLOAD_CONFIG.MAX_FILE_SIZE,
            files: 1
        }
    }).single(fieldName),

    multiple: (fieldName = "files", maxCount = UPLOAD_CONFIG.MAX_FILES) => multer({
        storage,
        fileFilter,
        limits: {
            fileSize: UPLOAD_CONFIG.MAX_FILE_SIZE,
            files: maxCount
        }
    }).array(fieldName, maxCount),

    fields: (fields) => multer({
        storage,
        fileFilter,
        limits: {
            fileSize: UPLOAD_CONFIG.MAX_FILE_SIZE,
            files: UPLOAD_CONFIG.MAX_FILES
        }
    }).fields(fields),
};

export const cleanupUploadedFiles = async (files) => {
    if (!files || files.length === 0) return;
    
    const filesToDelete = Array.isArray(files) ? files : [files];
    
    for (const file of filesToDelete) {
        try {
            await fs.unlink(file.path);
            console.log(`Cleaned up file: ${file.path}`);
        } catch (error) {
            console.error(`Failed to cleanup file ${file.path}:`, error);
        }
    }
};

// export const getFileInfo = (file, userId = null) => {
//     const category = getFileCategory(file.mimetype);
//     return {
//         originalName: file.originalname,
//         filename: file.filename,
//         filePath: file.path,
//         size: file.size,
//         mimetype: file.mimetype,
//         category,
//         userId,
//         uploadedAt: new Date()
//     };
// };

export const upload = uploadConfigs.single();