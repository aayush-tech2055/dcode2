"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.io = void 0;
const express_1 = __importDefault(require("express"));
const http_1 = require("http");
const socket_io_1 = require("socket.io");
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const morgan_1 = __importDefault(require("morgan"));
const compression_1 = __importDefault(require("compression"));
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const dotenv_1 = __importDefault(require("dotenv"));
const mongoose_1 = __importDefault(require("mongoose"));
const database_1 = require("@/config/database");
const auth_1 = require("@/config/auth");
const errorHandler_1 = require("@/middleware/errorHandler");
const notFound_1 = require("@/middleware/notFound");
const auth_2 = __importDefault(require("@/routes/auth"));
const users_1 = __importDefault(require("@/routes/users"));
const mentorships_1 = __importDefault(require("@/routes/mentorships"));
const chat_1 = __importDefault(require("@/routes/chat"));
const gamification_1 = __importDefault(require("@/routes/gamification"));
dotenv_1.default.config();
const app = (0, express_1.default)();
const server = (0, http_1.createServer)(app);
const io = new socket_io_1.Server(server, {
    cors: {
        origin: process.env.CLIENT_URL || "http://localhost:3000",
        methods: ["GET", "POST"]
    }
});
exports.io = io;
const PORT = process.env.PORT || 3001;
const limiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    max: 100,
    message: 'Too many requests from this IP, please try again later.'
});
app.use((0, helmet_1.default)());
app.use((0, compression_1.default)());
app.use(limiter);
app.use((0, morgan_1.default)('combined'));
app.use((0, cors_1.default)({
    origin: process.env.CLIENT_URL || "http://localhost:3000",
    credentials: true
}));
app.use(express_1.default.json({ limit: '10mb' }));
app.use(express_1.default.urlencoded({ extended: true, limit: '10mb' }));
(0, auth_1.configureAuth)(app);
app.use('/api/auth', auth_2.default);
app.use('/api/users', users_1.default);
app.use('/api/mentorships', mentorships_1.default);
app.use('/api/chat', chat_1.default);
app.use('/api/gamification', gamification_1.default);
app.get('/api/health', (req, res) => {
    res.status(200).json({
        status: 'OK',
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
    });
});
io.on('connection', (socket) => {
    console.log(`User connected: ${socket.id}`);
    socket.on('join-user-room', (userId) => {
        socket.join(`user:${userId}`);
        console.log(`User ${userId} joined their room`);
    });
    socket.on('join-mentorship', (mentorshipId) => {
        socket.join(`mentorship:${mentorshipId}`);
        console.log(`Socket ${socket.id} joined mentorship room: ${mentorshipId}`);
    });
    socket.on('send-message', (data) => {
        const { mentorshipId, message, senderId, timestamp } = data;
        socket.to(`mentorship:${mentorshipId}`).emit('new-message', {
            mentorshipId,
            message,
            senderId,
            timestamp
        });
    });
    socket.on('typing', (data) => {
        const { mentorshipId, userId, isTyping } = data;
        socket.to(`mentorship:${mentorshipId}`).emit('user-typing', {
            userId,
            isTyping
        });
    });
    socket.on('disconnect', () => {
        console.log(`User disconnected: ${socket.id}`);
    });
});
app.use(notFound_1.notFound);
app.use(errorHandler_1.errorHandler);
async function startServer() {
    try {
        await (0, database_1.connectDatabase)();
        console.log('✅ Database connected successfully');
        server.listen(PORT, () => {
            console.log(`🚀 Server running on port ${PORT}`);
            console.log(`📱 Socket.IO server ready`);
            console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
        });
    }
    catch (error) {
        console.error('❌ Failed to start server:', error);
        process.exit(1);
    }
}
process.on('SIGTERM', () => {
    console.log('SIGTERM received, shutting down gracefully');
    server.close(() => {
        console.log('Process terminated');
        mongoose_1.default.connection.close();
    });
});
process.on('SIGINT', () => {
    console.log('SIGINT received, shutting down gracefully');
    server.close(() => {
        console.log('Process terminated');
        mongoose_1.default.connection.close();
    });
});
startServer();
//# sourceMappingURL=server.js.map