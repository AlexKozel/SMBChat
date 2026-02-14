import { OnGatewayConnection, OnGatewayDisconnect } from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import * as Redis from 'ioredis';
import { MatchService } from './match/match.service';
export declare class AppGateway implements OnGatewayConnection, OnGatewayDisconnect {
    private readonly redis;
    private readonly matchService;
    server: Server;
    constructor(redis: Redis.Redis, matchService: MatchService);
    handleConnection(client: Socket): void;
    handleDisconnect(client: Socket): Promise<void>;
    private terminateActiveChat;
    handleJoinQueue(client: Socket, payload: any): Promise<void>;
    handleMessage(client: Socket, payload: any): void;
    handleLeaveQueue(client: Socket): Promise<void>;
    handleVerifyCaptcha(client: Socket): Promise<void>;
    handleBlockUser(client: Socket, payload: any): Promise<void>;
    handleGetProToken(client: Socket): Promise<void>;
    handleSignal(client: Socket, payload: any): void;
    handleRequestImages(client: Socket, payload: any): void;
    handleAllowImages(client: Socket, payload: any): void;
}
