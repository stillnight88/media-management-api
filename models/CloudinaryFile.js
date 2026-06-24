import mongoose from "mongoose";
import crypto from "crypto";

const FileSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, "User ID is required"],
        index: true
    },
    originalName: {
        type: String,
        required: [true, "Original filename is required"],
        trim: true,
        maxlength: [255, "Filename cannot exceed 255 characters"]
    },
    filePath: {
        type: String,
        required: [true, "File path is required"],
        // For Cloudinary, this will be the secure_url
        index: true
    },
    cloudinaryPublicId: {
        type: String,
        required: true,
        unique: true,
        index: true
        // This is used for Cloudinary operations (delete, transform, etc.)
    },
    size: {
        type: Number,
        required: [true, "File size is required"],
        min: [1, "File size must be greater than 0"],
        max: [50 * 1024 * 1024, "File size cannot exceed 50MB"]
    },
    mimetype: {
        type: String,
        required: true
    },
    isPublic: {
        type: Boolean,
        default: false,
        index: true
    },
    status: {
        type: String,
        enum: ['active', 'deleted', 'processing', 'failed'],
        default: 'active',
        index: true
    },
    fileHash: {
        type: String,
        index: true
    },
    downloadCount: {
        type: Number,
        default: 0,
        min: 0
    },
    lastAccessed: {
        type: Date,
        default: Date.now
    },
    metadata: {
        width: { type: Number },
        height: { type: Number },
        duration: { type: Number },
        pages: { type: Number },
        encoding: { type: String }
    }
}, { timestamps: true, versionKey: false });


FileSchema.index({ userId: 1, status: 1 });
FileSchema.index({ userId: 1, isPublic: 1 });
FileSchema.index({ status: 1, lastAccessed: 1 });
FileSchema.index({ fileHash: 1, userId: 1 });


FileSchema.pre('save', function(next) {
    if (!this.fileHash && this.isNew) {
        // For Cloudinary files, use publicId + originalName + userId
        const hashInput = this.cloudinaryPublicId + this.originalName + this.userId;
        this.fileHash = crypto
            .createHash('sha256')
            .update(hashInput)
            .digest('hex');
    }
    next();
});

FileSchema.statics.findDuplicate = function(userId, fileHash) {
    return this.findOne({
        userId,
        fileHash,
        status: 'active'
    });
};

FileSchema.methods.recordAccess = function() {
    this.downloadCount += 1;
    this.lastAccessed = new Date();
    return this.save();
};

FileSchema.methods.softDelete = function() {
    this.status = 'deleted';
    return this.save();
};

FileSchema.set('toJSON', { virtuals: true });
FileSchema.set('toObject', { virtuals: true });

const File = mongoose.model('File', FileSchema);
export default File;