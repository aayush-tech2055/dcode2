"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.errorHandler = void 0;
const errorHandler = (error, req, res, next) => {
    let status = error.status || error.statusCode || 500;
    let message = error.message || 'Internal Server Error';
    if (error.name === 'ValidationError') {
        status = 400;
        message = Object.values(error.errors)
            .map((err) => err.message)
            .join(', ');
    }
    if (error.code === 11000) {
        status = 400;
        const field = Object.keys(error.keyValue)[0];
        message = `${field} already exists`;
    }
    if (error.name === 'JsonWebTokenError') {
        status = 401;
        message = 'Invalid token';
    }
    if (error.name === 'TokenExpiredError') {
        status = 401;
        message = 'Token expired';
    }
    if (process.env.NODE_ENV === 'development') {
        console.error('Error:', error);
    }
    res.status(status).json({
        success: false,
        error: {
            message,
            ...(process.env.NODE_ENV === 'development' && { stack: error.stack })
        }
    });
};
exports.errorHandler = errorHandler;
//# sourceMappingURL=errorHandler.js.map