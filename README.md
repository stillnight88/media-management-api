# Media Management API

A backend API built with Node.js, Express, MongoDB, Multer, and Cloudinary for managing media uploads, file storage, access control, and file lifecycle operations.

This project was created while learning backend concepts such as file upload handling, cloud storage integration, metadata management, duplicate detection, access control, and secure file processing.

---

## Project Context

The primary goal of this project was exploring how file management systems operate beyond simple upload endpoints.

The application allows authenticated users to upload files, manage stored media, control file visibility, track file access, and store files using Cloudinary.

Key concepts explored include:

* File upload workflows
* Cloud storage integration
* Media management
* Duplicate file detection
* File access tracking
* Public and private file access
* Soft deletion strategies
* Metadata management

---

## Features

### Authentication

* User registration
* User login
* JWT-based authentication
* Protected file operations

### File Uploads

* Single file uploads
* Image uploads
* Document uploads
* Office file uploads
* File type validation
* File size validation
* Secure filename generation

### Cloud Storage

* Cloudinary integration
* Cloud-based file storage
* Automatic file optimization
* Media categorization
* Secure file URLs

### File Management

* View uploaded files
* Retrieve files by ID
* Delete files
* Toggle public/private visibility
* Duplicate file detection
* Soft deletion support

### File Tracking

* Download tracking
* Access history tracking
* Last accessed timestamps
* File metadata storage

### Security

* JWT authentication
* Input validation
* File type restrictions
* Upload sanitization
* Secure file naming

---

## Tech Stack

### Backend

* Node.js
* Express.js

### Database

* MongoDB
* Mongoose

### Authentication

* JSON Web Tokens (JWT)
* bcrypt

### File Uploads

* Multer

### Cloud Storage

* Cloudinary
* multer-storage-cloudinary

### Security

* Helmet

### Performance

* Compression

### Validation

* validator.js

---

## Project Structure

```text
controllers/      File upload and management logic
middleware/       Authentication and upload middleware
models/           User and file schemas
routes/           Authentication and file routes
uploads/          Local storage implementation (legacy/local mode)
utils/            Response helpers
app.js            Express application setup
server.js         Server startup and lifecycle management
```

---

## Installation

### Prerequisites

* Node.js
* MongoDB
* Cloudinary account

### Clone the Repository

```bash
git clone <repository-url>
cd media-management-api
```

### Install Dependencies

```bash
npm install
```

### Configuration

Copy the example environment file:

```bash
cp .env.example .env
```

Update the values for your environment.

Refer to `.env.example` for the complete list of required configuration variables.

### Start the Application

Development:

```bash
npm run dev
```

Production:

```bash
npm start
```

---

## File Lifecycle

The application follows a complete file management workflow:

```text
User Upload
      ↓
File Validation
      ↓
Storage Processing
      ↓
Cloudinary Upload
      ↓
Metadata Storage
      ↓
Access Control
      ↓
Usage Tracking
      ↓
Soft Deletion
```

The project focuses on managing the entire lifecycle of uploaded media rather than only handling file uploads.

---

## Storage Architecture

The repository contains two storage implementations:

### Cloudinary Storage

The active implementation uses Cloudinary for:

* Cloud-based storage
* Media delivery
* Image optimization
* Secure URLs
* Asset management

### Local Storage

A secondary implementation using local disk storage is also included for learning and comparison purposes.

This implementation stores files inside categorized upload directories.

---

## File Categories

Supported file categories include:

### Images

```text
jpg
jpeg
png
gif
webp
```

### Documents

```text
pdf
txt
csv
```

### Office Files

```text
doc
docx
xls
xlsx
```

Files are automatically categorized during upload and stored in the appropriate location.

---

## Access Control

Files support visibility controls:

### Private Files

Accessible only by the file owner.

### Public Files

Accessible by users who have access to the file identifier.

Visibility can be changed after upload through dedicated API endpoints.

---

## Duplicate Detection

The application generates file hashes and checks for existing uploads before storing new records.

This prevents users from repeatedly storing identical files within their own storage space.

---

## API Overview

### Authentication Routes

```http
POST /api/auth/signup
POST /api/auth/login
```

### File Routes

```http
POST   /api/files/upload
GET    /api/files
GET    /api/files/:id
DELETE /api/files/:id
PATCH  /api/files/:id/toggle
```

All file routes require authentication.

---

## Cloudinary Integration

Cloudinary is used as the primary storage provider.

The implementation includes:

* Upload validation
* Secure public ID generation
* File categorization
* Asset cleanup
* Storage abstraction

The repository also handles Cloudinary cleanup when upload operations fail.

---

## Limitations

This repository reflects an early learning project and intentionally focuses on file-management concepts.

Current limitations include:

* No automated test suite
* No chunked uploads
* No resumable uploads
* No background processing for large files
* No malware scanning
* No API documentation (Swagger/OpenAPI)
* No file sharing links
* Limited production hardening

---

## Repository Status

This repository is preserved as a learning project demonstrating:

* Media upload workflows
* Cloudinary integration
* File lifecycle management
* Metadata tracking
* Access control
* Duplicate detection
* Soft deletion strategies
* Secure file handling

The project is not actively maintained and primarily serves as a reference for the backend concepts explored during development.
