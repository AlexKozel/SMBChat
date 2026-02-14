import {
    SubscribeMessage,
    WebSocketGateway,
    WebSocketServer,
    OnGatewayConnection,
    OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Inject, UsePipes, ValidationPipe } from '@nestjs/common';
import * as Redis from 'ioredis';
import * as jwt from 'jsonwebtoken';
import { MatchService } from './match/match.service';

@WebSocketGateway({
    cors: {
        origin: '*',
    },
})
export class AppGateway implements OnGatewayConnection, OnGatewayDisconnect {
    @WebSocketServer()
    server: Server;

    constructor(
        @Inject('REDIS_CLIENT') private readonly redis: Redis.Redis,
        private readonly matchService: MatchService,
    ) { }

    handleConnection(client: Socket) {
        const deviceId = client.handshake.query.deviceId as string;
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

    async handleDisconnect(client: Socket) {
        console.log(`Client disconnected: ${client.id}`);
        await this.terminateActiveChat(client);
        this.matchService.removeFromQueue(client.id);
    }

    private async terminateActiveChat(client: Socket) {
        const partnerId = await this.matchService.getPartner(client.id);
        if (partnerId) {
            this.server.to(partnerId).emit('partner_disconnected', { message: 'Partner left the chat.' });
            await this.matchService.clearPartner(client.id);
        }
    }

    @SubscribeMessage('join_queue')
    async handleJoinQueue(client: Socket, payload: any) {
        const {
            gender = 'ANY',
            ageGroup = 'ANY',
            targetGender = 'ANY',
            targetAge = 'ANY',
            proToken
        } = payload || {};

        let isPro = false;
        if (proToken) {
            try {
                const decoded: any = jwt.verify(proToken, process.env.JWT_SECRET || 'secret');
                isPro = !!decoded.isPro;
            } catch (e) { }
        }

        const ip = client.handshake.address;

        // Phase 2: CAPTCHA Logic
        const chatCountKey = `chats:${client.id}`;
        const chatCount = await this.redis.get(chatCountKey);

        // Pro users bypass CAPTCHA
        if (chatCount && parseInt(chatCount) >= 5 && !isPro) {
            const isVerified = await this.redis.get(`captcha_verified:${client.id}`);
            if (!isVerified) {
                client.emit('captcha_required', { message: 'Verification needed' });
                return;
            }
        }

        const session = await this.matchService.addToQueue(
            client.id,
            gender,
            ageGroup,
            targetGender,
            targetAge,
            ip,
            (id) => !!this.server.sockets.sockets.get(id)
        );

        if (session) {
            // Increment chat count for both
            await this.redis.incr(`chats:${session.user_a_id}`);
            await this.redis.incr(`chats:${session.user_b_id}`);

            // Notify both users
            this.server.to(session.user_a_id).emit('match_found', {
                sessionId: session.id,
                partnerId: session.user_b_id,
                isPartnerPro: false // Simplified for now
            });
            this.server.to(session.user_b_id).emit('match_found', {
                sessionId: session.id,
                partnerId: session.user_a_id,
                isPartnerPro: isPro
            });
        } else {
            client.emit('queue_status', { message: 'Waiting for partner...' });
        }
    }

    @SubscribeMessage('send_message')
    handleMessage(client: Socket, payload: any) {
        const { partnerId, text } = payload;
        this.server.to(partnerId).emit('message', { senderId: client.id, text });
    }

    @SubscribeMessage('leave_queue')
    async handleLeaveQueue(client: Socket) {
        await this.terminateActiveChat(client);
        await this.matchService.removeFromQueue(client.id);
        client.emit('queue_status', { message: 'Left queue' });
    }

    @SubscribeMessage('verify_captcha')
    async handleVerifyCaptcha(client: Socket) {
        await this.redis.set(`captcha_verified:${client.id}`, '1', 'EX', 3600);
        client.emit('captcha_verified', { message: 'Success' });
    }

    @SubscribeMessage('block_user')
    async handleBlockUser(client: Socket, payload: any) {
        const { blockedId } = payload;
        if (blockedId) {
            await this.matchService.blockUser(client.id, blockedId);
            client.emit('user_blocked', { message: 'User blocked' });
        }
    }

    @SubscribeMessage('get_pro_token')
    async handleGetProToken(client: Socket) {
        const token = jwt.sign({ clientId: client.id, isPro: true }, process.env.JWT_SECRET || 'secret', { expiresIn: '24h' });
        client.emit('pro_token_granted', { token });
    }

    @SubscribeMessage('signal')
    handleSignal(client: Socket, payload: any) {
        const { partnerId, signal } = payload;
        this.server.to(partnerId).emit('signal', { senderId: client.id, signal });
    }

    @SubscribeMessage('request_images')
    handleRequestImages(client: Socket, payload: any) {
        const { partnerId } = payload;
        this.server.to(partnerId).emit('images_requested', { requesterId: client.id });
    }

    @SubscribeMessage('allow_images')
    handleAllowImages(client: Socket, payload: any) {
        const { partnerId } = payload;
        this.server.to(partnerId).emit('images_allowed', { allowerId: client.id });
    }
}
