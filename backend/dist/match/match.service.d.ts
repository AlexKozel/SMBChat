import { Repository } from 'typeorm';
import * as Redis from 'ioredis';
import { AnonymousUser } from '../entities/anonymous-user.entity';
import { ChatSession } from '../entities/chat-session.entity';
import { Block } from '../entities/block.entity';
export declare class MatchService {
    private userRepository;
    private sessionRepository;
    private blockRepository;
    private readonly redis;
    constructor(userRepository: Repository<AnonymousUser>, sessionRepository: Repository<ChatSession>, blockRepository: Repository<Block>, redis: Redis.Redis);
    blockUser(blockerId: string, blockedId: string): Promise<Block>;
    private areBlocked;
    addToQueue(userId: string, gender: string, ageGroup: string, targetGender: string, targetAge: string, ip: string, isActive: (id: string) => boolean): Promise<ChatSession | null>;
    private getCountryByIp;
    findPartner(userId: string, myGender: string, myAge: string, targetGender: string, targetAge: string, country: string, isActive: (id: string) => boolean): Promise<string | null>;
    private searchQueues;
    createSession(userA: string, userB: string): Promise<ChatSession>;
    getPartner(userId: string): Promise<string | null>;
    clearPartner(userId: string): Promise<void>;
    removeFromQueue(userId: string): Promise<void>;
}
