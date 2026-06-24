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
        unique: true,
        index: true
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
        index: true // Index for filtering public/private files
    },
    status: {
        type: String,
        enum: ['active', 'deleted', 'processing', 'failed'],
        default: 'active',
        index: true
    },
    fileHash: {
        type: String,
        index: true // For duplicate detection queries
    },
    // Download/access tracking
    downloadCount: {
        type: Number,
        default: 0,
        min: 0
    },
    // Last accessed timestamp for cleanup policies
    lastAccessed: {
        type: Date,
        default: Date.now
    },
    // Metadata for additional file information
    metadata: {
        width: { type: Number }, // For images
        height: { type: Number }, // For images
        duration: { type: Number }, // For videos/audio
        pages: { type: Number }, // For documents
        encoding: { type: String } // For text files
    }
}, { timestamps: true, versionKey: false });

FileSchema.index({ userId: 1, status: 1 }); // User's active files
FileSchema.index({ userId: 1, isPublic: 1 }); // User's public/private files
FileSchema.index({ status: 1, lastAccessed: 1 }); // Cleanup queries
FileSchema.index({ fileHash: 1, userId: 1 }); // Duplicate detection per user

FileSchema.pre('save', function(next){
    if (!this.fileHash && this.isNew) {
        this.fileHash = crypto
        .createHash('sha256')
        .update(this.filePath + this.originalName + this.userId)
        .digest('hex')
    };
    next();
});

FileSchema.statics.findDuplicate = function (userId,fileHash) {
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

const File = mongoose.model('File', FileSchema);
export default File;