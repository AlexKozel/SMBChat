"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppGateway = void 0;
const websockets_1 = require("@nestjs/websockets");
const socket_io_1 = require("socket.io");
const common_1 = require("@nestjs/common");
const Redis = __importStar(require("ioredis"));
const jwt = __importStar(require("jsonwebtoken"));
const match_service_1 = require("./match/match.service");
let AppGateway = class AppGateway {
    redis;
    matchService;
    server;
    constructor(redis, matchService) {
        this.redis = redis;
        this.matchService = matchService;
    }
    handleConnection(client) {
        const deviceId = client.handshake.query.deviceId;
        const ip = client.handshake.address;
        console.log(`Client connected: ${client.id} from ${ip}, device: ${deviceId}`);
        if (deviceId) {
            const existingSockets = Array.from(this.server.sockets.sockets.values());
            const duplicate = existingSockets.find(s => s.id !== client.id && s.handshake.query.deviceId === deviceId);
            if (duplicate) {
                console.log(`Rejecting duplicate deviceId ${deviceId}`);
                client.emit('error', { message: 'Already connected from another tab.' });
                client.disconnect();
            }
        }
    }
    async handleDisconnect(client) {
        console.log(`Client disconnected: ${client.id}`);
        await this.terminateActiveChat(client);
        this.matchService.removeFromQueue(client.id);
    }
    async terminateActiveChat(client) {
        const partnerId = await this.matchService.getPartner(client.id);
        if (partnerId) {
            this.server.to(partnerId).emit('partner_disconnected', { message: 'Partner left the chat.' });
            await this.matchService.clearPartner(client.id);
        }
    }
    async handleJoinQueue(client, payload) {
        const { gender = 'ANY', ageGroup = 'ANY', targetGender = 'ANY', targetAge = 'ANY', proToken } = payload || {};
        let isPro = false;
        if (proToken) {
            try {
                const decoded = jwt.verify(proToken, process.env.JWT_SECRET || 'secret');
                isPro = !!decoded.isPro;
            }
            catch (e) { }
        }
        const ip = client.handshake.address;
        const chatCountKey = `chats:${client.id}`;
        const chatCount = await this.redis.get(chatCountKey);
        if (chatCount && parseInt(chatCount) >= 5 && !isPro) {
            const isVerified = await this.redis.get(`captcha_verified:${client.id}`);
            if (!isVerified) {
                client.emit('captcha_required', { message: 'Verification needed' });
                return;
            }
        }
        const session = await this.matchService.addToQueue(client.id, gender, ageGroup, targetGender, targetAge, ip, (id) => !!this.server.sockets.sockets.get(id));
        if (session) {
            await this.redis.incr(`chats:${session.user_a_id}`);
            await this.redis.incr(`chats:${session.user_b_id}`);
            this.server.to(session.user_a_id).emit('match_found', {
                sessionId: session.id,
                partnerId: session.user_b_id,
                isPartnerPro: false
            });
            this.server.to(session.user_b_id).emit('match_found', {
                sessionId: session.id,
                partnerId: session.user_a_id,
                isPartnerPro: isPro
            });
        }
        else {
            client.emit('queue_status', { message: 'Waiting for partner...' });
        }
    }
    handleMessage(client, payload) {
        const { partnerId, text } = payload;
        this.server.to(partnerId).emit('message', { senderId: client.id, text });
    }
    async handleLeaveQueue(client) {
        await this.terminateActiveChat(client);
        await this.matchService.removeFromQueue(client.id);
        client.emit('queue_status', { message: 'Left queue' });
    }
    async handleVerifyCaptcha(client) {
        await this.redis.set(`captcha_verified:${client.id}`, '1', 'EX', 3600);
        client.emit('captcha_verified', { message: 'Success' });
    }
    async handleBlockUser(client, payload) {
        const { blockedId } = payload;
        if (blockedId) {
            await this.matchService.blockUser(client.id, blockedId);
            client.emit('user_blocked', { message: 'User blocked' });
        }
    }
    async handleGetProToken(client) {
        const token = jwt.sign({ clientId: client.id, isPro: true }, process.env.JWT_SECRET || 'secret', { expiresIn: '24h' });
        client.emit('pro_token_granted', { token });
    }
    handleSignal(client, payload) {
        const { partnerId, signal } = payload;
        this.server.to(partnerId).emit('signal', { senderId: client.id, signal });
    }
    handleRequestImages(client, payload) {
        const { partnerId } = payload;
        this.server.to(partnerId).emit('images_requested', { requesterId: client.id });
    }
    handleAllowImages(client, payload) {
        const { partnerId } = payload;
        this.server.to(partnerId).emit('images_allowed', { allowerId: client.id });
    }
};
exports.AppGateway = AppGateway;
__decorate([
    (0, websockets_1.WebSocketServer)(),
    __metadata("design:type", socket_io_1.Server)
], AppGateway.prototype, "server", void 0);
__decorate([
    (0, websockets_1.SubscribeMessage)('join_queue'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [socket_io_1.Socket, Object]),
    __metadata("design:returntype", Promise)
], AppGateway.prototype, "handleJoinQueue", null);
__decorate([
    (0, websockets_1.SubscribeMessage)('send_message'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [socket_io_1.Socket, Object]),
    __metadata("design:returntype", void 0)
], AppGateway.prototype, "handleMessage", null);
__decorate([
    (0, websockets_1.SubscribeMessage)('leave_queue'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [socket_io_1.Socket]),
    __metadata("design:returntype", Promise)
], AppGateway.prototype, "handleLeaveQueue", null);
__decorate([
    (0, websockets_1.SubscribeMessage)('verify_captcha'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [socket_io_1.Socket]),
    __metadata("design:returntype", Promise)
], AppGateway.prototype, "handleVerifyCaptcha", null);
__decorate([
    (0, websockets_1.SubscribeMessage)('block_user'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [socket_io_1.Socket, Object]),
    __metadata("design:returntype", Promise)
], AppGateway.prototype, "handleBlockUser", null);
__decorate([
    (0, websockets_1.SubscribeMessage)('get_pro_token'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [socket_io_1.Socket]),
    __metadata("design:returntype", Promise)
], AppGateway.prototype, "handleGetProToken", null);
__decorate([
    (0, websockets_1.SubscribeMessage)('signal'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [socket_io_1.Socket, Object]),
    __metadata("design:returntype", void 0)
], AppGateway.prototype, "handleSignal", null);
__decorate([
    (0, websockets_1.SubscribeMessage)('request_images'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [socket_io_1.Socket, Object]),
    __metadata("design:returntype", void 0)
], AppGateway.prototype, "handleRequestImages", null);
__decorate([
    (0, websockets_1.SubscribeMessage)('allow_images'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [socket_io_1.Socket, Object]),
    __metadata("design:returntype", void 0)
], AppGateway.prototype, "handleAllowImages", null);
exports.AppGateway = AppGateway = __decorate([
    (0, websockets_1.WebSocketGateway)({
        cors: {
            origin: '*',
        },
    }),
    __param(0, (0, common_1.Inject)('REDIS_CLIENT')),
    __metadata("design:paramtypes", [Redis.Redis, match_service_1.MatchService])
], AppGateway);
//# sourceMappingURL=app.gateway.js.map