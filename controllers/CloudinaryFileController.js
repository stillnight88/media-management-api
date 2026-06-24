import File from "../models/CloudinaryFile.js";
import { sendErrorResponse, sendSuccessResponse } from "../utils/responseHelpers.js";
import { cleanupUploadedFiles } from "../middleware/cloudinaryMiddleware.js";
import crypto from "crypto";
import { v2 as cloudinary } from "cloudinary";

export const uploadFile = async (req, res) => {
    try {
        if (!req.file) {
            return sendErrorResponse(res, 400, 'No file provided');
        }

        const userId = req.user.id;
        const uploadedFile = req.file;

        // Validate Cloudinary response
        if (!uploadedFile.path || !uploadedFile.filename || !uploadedFile.size) {
            await cleanupUploadedFiles([uploadedFile]);
            return sendErrorResponse(res, 500, 'Invalid Cloudinary upload response: missing required fields');
        }

        const fileHash = crypto
            .createHash('sha256')
            .update(uploadedFile.filename + uploadedFile.originalname + userId)
            .digest('hex');

        const existingFile = await File.findDuplicate(userId, fileHash);
        if (existingFile) {
            await cleanupUploadedFiles([uploadedFile]);
            return sendSuccessResponse(res, 200, 'File already exists', {
                file: {
                    id: existingFile._id,
                    originalName: existingFile.originalName,
                    size: existingFile.size,
                    mimetype: existingFile.mimetype,
                    isDuplicate: true
                }
            });
        }

        const newFile = await File.create({
            userId,
            originalName: uploadedFile.originalname,
            filePath: uploadedFile.path,
            cloudinaryPublicId: uploadedFile.filename,
            size: uploadedFile.size,
            mimetype: uploadedFile.mimetype,
            fileHash
        });

        // Return sanitized file info
        const responseData = {
            id: newFile._id,
            originalName: newFile.originalName,
            size: newFile.size,
            mimetype: newFile.mimetype,
            humanSize: newFile.humanSize || (newFile.size / 1024).toFixed(2) + ' KB', // Fallback if humanSize is not defined
            extension: newFile.extension || uploadedFile.originalname.split('.').pop(),
            isPublic: newFile.isPublic,
            cloudinaryUrl: newFile.filePath,
            createdAt: newFile.createdAt
        };

        return sendSuccessResponse(res, 201, 'File uploaded successfully', {
            file: responseData
        });
    } catch (error) {
        console.error('UploadFile error:', error);
        if (req.file && req.file.filename) {
            await cleanupUploadedFiles([req.file]);
        }
        return sendErrorResponse(res, 500, `UploadFile error: ${error.message}`);
    }
};

export const getUserFiles = async (req, res) => {
    try {
        const userId = req.user.id;
        const files = await File.find({ userId }).sort({ createdAt: -1 });

        return sendSuccessResponse(res, 200, "Fetching your files successfully", {
            count: files.length,
            files,
        });
    } catch (error) {
        console.error("Fetch files error:", error);
        return sendErrorResponse(res, 500, 'Error fetching your files');
    }
};

export const getFileById = async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.user.id;

        const file = await File.findOne({
            _id: id,
            $or: [
                { userId },
                { isPublic: true }
            ]
        });

        if (!file) {
            return sendErrorResponse(res, 404, "File not found or access denied");
        }

        // For Cloudinary files, check if the file exists by trying to get its info
        try {
            if (file.cloudinaryPublicId) {
                await cloudinary.api.resource(file.cloudinaryPublicId);
            }
        } catch (error) {
            file.status = 'failed';
            await file.save();
            return sendErrorResponse(res, 404, "File not found on Cloudinary");
        }

        // Record access
        file.recordAccess().catch(err =>
            console.error('Failed to record file access:', err)
        );

        // For Cloudinary files, redirect to the secure URL
        // Or return the URL for frontend to handle
        return sendSuccessResponse(res, 200, "File retrieved successfully", {
            file: {
                id: file._id,
                originalName: file.originalName,
                size: file.size,
                mimetype: file.mimetype,
                downloadUrl: file.filePath, // This is the Cloudinary secure_url
                isPublic: file.isPublic
            }
        });

        // Alternative: Direct redirect to Cloudinary URL
        // return res.redirect(file.filePath);
        
    } catch (error) {
        console.error("Get file error:", error);
        return sendErrorResponse(res, 500, "Error retrieving file");
    }
};

export const deleteFile = async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.user.id;

        const file = await File.findOne({
            _id: id,
            userId,
            status: 'active'
        });

        if (!file) {
            return sendErrorResponse(res, 404, "File not found or access denied");
        }

        // Soft delete in database
        await file.softDelete();

        // Delete from Cloudinary
        try {
            if (file.cloudinaryPublicId) {
                await cloudinary.uploader.destroy(file.cloudinaryPublicId);
                console.log(`Deleted file from Cloudinary: ${file.cloudinaryPublicId}`);
            }
        } catch (cloudinaryError) {
            console.warn(`Cloudinary deletion failed for ${file.cloudinaryPublicId}:`, cloudinaryError.message);
            // Don't fail the entire operation if Cloudinary deletion fails
        }

        return sendSuccessResponse(res, 200, "File deleted successfully", {
            deletedFile: {
                id: file._id,
                originalName: file.originalName,
                size: file.size
            }
        });

    } catch (error) {
        console.error("Delete file error:", error);
        return sendErrorResponse(res, 500, "Failed to delete file");
    }
};

export const togglePublicStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.user.id;

        const file = await File.findOne({
            _id: id,
            userId,
            status: 'active'
        });

        if (!file) {
            return sendErrorResponse(res, 404, "File not found or access denied");
        }

        const previousState = file.isPublic;

        const updatedFile = await File.findByIdAndUpdate(
            id,
            {
                isPublic: !file.isPublic,
                lastAccessed: new Date()
            },
            {
                new: true,
                runValidators: true
            }
        );

        const statusMessage = updatedFile.isPublic ? "public" : "private";

        return sendSuccessResponse(res, 200, `File is now ${statusMessage}`, {
            file: {
                id: updatedFile._id,
                originalName: updatedFile.originalName,
                isPublic: updatedFile.isPublic,
                previousStatus: previousState ? "public" : "private",
                currentStatus: statusMessage,
                updatedAt: updatedFile.updatedAt
            }
        });
    } catch (error) {
        console.error("Toggle public status error:", error);
        return sendErrorResponse(res, 500, "Failed to toggle file visibility");
    }
};