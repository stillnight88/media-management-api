import multer from "multer";
import { CloudinaryStorage } from "multer-storage-cloudinary";
import { v2 as cloudinary } from "cloudinary";
import crypto from "crypto";
import dotenv from 'dotenv'
dotenv.config();

const CLOUDINARY_CONFIG = {
    MAX_FILE_SIZE: 50 * 1024 * 1024, 
    MAX_FILES: 5, 
    FOLDER_BASE: "uploads",
    ALLOWED_FORMATS: {
        images: ["jpg", "jpeg", "png", "gif", "webp"],
        documents: ["pdf"],
        raw: ["txt", "csv", "doc", "docx", "xls", "xlsx"] 
    }
};

const getAllowedFormats = () => {
    return Object.values(CLOUDINARY_CONFIG.ALLOWED_FORMATS).flat();
};

try {
    cloudinary.config({
        cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
        api_key: process.env.CLOUDINARY_API_KEY,
        api_secret: process.env.CLOUDINARY_API_SECRET,
        secure: true 
    });

    
    await cloudinary.api.ping();
    console.log("Cloudinary connection successful");
} catch (error) {
    console.error("Cloudinary configuration failed:", error);
    throw new Error("Cloudinary initialization failed");
}


const generateSecurePublicId = (originalName, userId, category) => {
    const nameWithoutExt = originalName.replace(/\.[^/.]+$/, "");
    const timestamp = Date.now();
    const randomBytes = crypto.randomBytes(8).toString("hex");
    const userHash = userId ? crypto.createHash("md5").update(userId.toString()).digest("hex").substring(0, 8) : "anon";
    
    return `${category}/${timestamp}_${userHash}_${randomBytes}_${nameWithoutExt}`;
};

const getFileCategory = (originalName, mimetype) => {
    const ext = originalName.split('.').pop()?.toLowerCase();
    
    if (!ext) {
        return "temp";
    }
    
    if (CLOUDINARY_CONFIG.ALLOWED_FORMATS.images.includes(ext)) {
        return "images";
    }
    if (CLOUDINARY_CONFIG.ALLOWED_FORMATS.documents.includes(ext)) {
        return "documents";
    }
    if (CLOUDINARY_CONFIG.ALLOWED_FORMATS.raw.includes(ext)) {
        return "raw_files";
    }
    return "temp"; 
};


const storage = new CloudinaryStorage({
    cloudinary: cloudinary,
    params: async (req, file) => {
        try {
            const userId = req.user?.id || req.userId;
            const category = getFileCategory(file.originalname, file.mimetype);
            const folder = `${CLOUDINARY_CONFIG.FOLDER_BASE}/${category}`;
            const publicId = generateSecurePublicId(file.originalname, userId, category);
            
            // STEP 1: Save file info for later use in our route
            // (Like breadcrumbs - we'll need this info after upload)
            if (!req.uploadedFiles) {
                req.uploadedFiles = []; // Create empty array if doesn't exist
            }
            req.uploadedFiles.push({
                originalName: file.originalname,    // "photo.jpg"
                generatedPublicId: publicId,        // "images/123456_abc_def_photo"
                mimetype: file.mimetype,            // "image/jpeg"
                category: category                  // "images"
            });
            
            // STEP 2: Create basic settings that ALL files need
            const commonSettings = {
                folder: folder,                     // Where to store: "uploads/images"
                public_id: publicId,               // Unique name: "123456_abc_def_photo"
                allowed_formats: getAllowedFormats(), // ["jpg", "png", "pdf", etc.]
                use_filename: false,               // Don't use original name (security)
                unique_filename: false             // We already made it unique
            };
            
            // STEP 3: Add special settings based on file type
            if (category === "images") {
                // For photos: optimize them automatically
                return {
                    ...commonSettings,              // Include all common settings
                    resource_type: "image",         // Tell Cloudinary: this is an image
                    transformation: [
                        { quality: "auto:good" },   // Make file smaller but keep quality
                        { fetch_format: "auto" }    // Convert to best format (WebP, etc.)
                    ]
                };
            } 
            
            else if (category === "documents") {
                // For PDFs: treat as images so we can show previews
                return {
                    ...commonSettings,
                    resource_type: "image",         // PDFs become preview images
                    pages: true                     // Can access each page separately
                };
            } 
            
            else {
                // For everything else (Word docs, Excel, etc.)
                return {
                    ...commonSettings,
                    resource_type: "raw"            // Store as-is, no processing
                };
            }
        } catch (error) {
            throw new Error(`Cloudinary params generation failed: ${error.message}`);
        }
    }
});

const fileFilter = (req, file, cb) => {
    try {
        const allowedFormats = getAllowedFormats();
        const fileExt = file.originalname.split('.').pop()?.toLowerCase();
        
        if (!fileExt || !allowedFormats.includes(fileExt)) {
            return cb(new Error(`Unsupported file format: ${fileExt}. Allowed formats: ${allowedFormats.join(", ")}`), false);
        }
        
        const sanitizedName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "");
        if (sanitizedName.length === 0) {
            return cb(new Error("Invalid filename characters"), false);
        }
        
        if (file.originalname.length > 255) {
            return cb(new Error("Filename too long (max 255 characters)"), false);
        }
        
        cb(null, true);
        
    } catch (error) {
        cb(new Error(`File validation error: ${error.message}`), false);
    }
};

export const uploadConfigs = {

    single: (fieldName = "file") => multer({
        storage,
        fileFilter,
        limits: {
            fileSize: CLOUDINARY_CONFIG.MAX_FILE_SIZE,
            files: 1
        }
    }).single(fieldName),
    
    multiple: (fieldName = "files", maxCount = CLOUDINARY_CONFIG.MAX_FILES) => multer({
        storage,
        fileFilter,
        limits: {
            fileSize: CLOUDINARY_CONFIG.MAX_FILE_SIZE,
            files: maxCount
        }
    }).array(fieldName, maxCount),

    fields: (fields) => multer({
        storage,
        fileFilter,
        limits: {
            fileSize: CLOUDINARY_CONFIG.MAX_FILE_SIZE,
            files: CLOUDINARY_CONFIG.MAX_FILES
        }
    }).fields(fields),
    
};

export const cleanupUploadedFiles = async (files) => {
    if (!files || files.length === 0) return;
    
    const filesToDelete = Array.isArray(files) ? files : [files];
    
    for (const file of filesToDelete) {
        try {
            if (file.filename) {
                await cloudinary.uploader.destroy(file.filename);
                console.log(`Cleaned up Cloudinary file: ${file.filename}`);
            } else {
                console.warn('No filename found for cleanup:', file);
            }
        } catch (error) {
            console.error(`Failed to cleanup Cloudinary file ${file.filename || 'unknown'}:`, error);
        }
    }
};


// export const getFileInfo = (file, userId = null) => {
//     const category = getFileCategory(file.originalname, file.mimetype);
//     return {
//         originalName: file.originalname,
//         filename: file.filename, // Cloudinary filename
//         filePath: file.path, // Cloudinary secure_url
//         cloudinaryPublicId: file.public_id, // Store for future operations
//         cloudinaryUrl: file.secure_url, // Direct access URL
//         size: file.bytes, // Cloudinary uses 'bytes' instead of 'size'
//         mimetype: file.mimetype,
//         category,
//         userId,
//         uploadedAt: new Date()
//     };
// };

export const upload = uploadConfigs.single();