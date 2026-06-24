import File from "../models/File.js";
import { sendErrorResponse, sendSuccessResponse } from "../utils/responseHelpers.js";
import { cleanupUploadedFiles } from "../middleware/cloudinaryMiddleware.js";
import path from "path";
import fs from "fs/promises";
import crypto from "crypto";

export const uploadFile = async (req, res) => {
    try {
        if (!req.file) {
            return sendErrorResponse(res, 400, 'No file provided');
        }

        const userId = req.user.id;
        const uploadedFile = req.file;

        const fileHash = crypto
            .createHash('sha256')
            .update(uploadedFile.path + uploadedFile.originalname + userId)
            .digest('hex');

        const existingFile = await File.findDuplicate(userId, fileHash);

        if (existingFile) {
            await cleanupUploadedFiles([uploadedFile]);

            return sendSuccessResponse(res, 200, "File already exists", {
                file: {
                    id: existingFile._id,
                    originalName: existingFile.originalName,
                    size: existingFile.size,
                    mimetype: existingFile.mimetype,
                    isDuplicate: true
                }
            });
        };

        const newFile = await File.create({
            userId,
            originalName: uploadedFile.originalname,
            filePath: uploadedFile.path,
            size: uploadedFile.size,
            mimetype: uploadedFile.mimetype,
        });

        // Return sanitized file info (no file path for security)
        const responseData = {
            id: newFile._id,
            originalName: newFile.originalName,
            size: newFile.size,
            mimetype: newFile.mimetype,
            humanSize: newFile.humanSize,
            extension: newFile.extension,
            isPublic: newFile.isPublic,
            createdAt: newFile.createdAt
        };

        return sendSuccessResponse(res, 201, "File uploaded successfully", {
            file: responseData
        });
    } catch (error) {
        if (req.file) {
            await cleanupUploadedFiles([req.file]);
        };
        console.log('UploadFile error', error)
        return sendErrorResponse(res, 500, 'UploadFile error')
    };
};

export const getUserFiles = async (req, res) => {
    try {
        const userId = req.user.id;
        const files = await File.find({ userId }).sort({ createdAt: -1 });

        return sendSuccessResponse(res, 201, "fetching your files successfully", {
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
        };

        try {
            await fs.access(file.filePath)
        } catch (error) {
            file.status = 'failed';
            await file.save();
            return sendErrorResponse(res, 404, "File not found on server");
        };

        file.recordAccess().catch(err =>
            console.error('Failed to record file access:', err)
        );

        const filePath = path.resolve(file.filePath);
        return res.sendFile(filePath)
        // return res.download(filePath, file.originalName);
    } catch (error) {
        console.error("File not found on server", error);
        return sendErrorResponse(res, 500, "File not found on server");
    };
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

        await file.softDelete();

        try {
            await fs.unlink(file.filePath);
        } catch (unlinkError) {
            console.warn(`Physical file deletion failed for ${file.filePath}:`, unlinkError.message);
        };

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
}