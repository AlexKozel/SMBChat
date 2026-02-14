import { Injectable, Inject } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as Redis from 'ioredis';
import { AnonymousUser } from '../entities/anonymous-user.entity';
import { ChatSession, ChatStatus } from '../entities/chat-session.entity';
import { Block } from '../entities/block.entity';

@Injectable()
export class MatchService {
    constructor(
        @InjectRepository(AnonymousUser)
        private userRepository: Repository<AnonymousUser>,
        @InjectRepository(ChatSession)
        private sessionRepository: Repository<ChatSession>,
        @InjectRepository(Block)
        private blockRepository: Repository<Block>,
        @Inject('REDIS_CLIENT') private readonly redis: Redis.Redis,
    ) { }

    async blockUser(blockerId: string, blockedId: string) {
        const block = this.blockRepository.create({
            blocker_id: blockerId,
            blocked_id: blockedId,
        });
        return this.blockRepository.save(block);
    }

    private async areBlocked(userA: string, userB: string): Promise<boolean> {
        const count = await this.blockRepository.count({
            where: [
                { blocker_id: userA, blocked_id: userB },
                { blocker_id: userB, blocked_id: userA },
            ],
        });
        return count > 0;
    }

    async addToQueue(
        userId: string,
        gender: string,
        ageGroup: string,
        targetGender: string,
        targetAge: string,
        ip: string,
        isActive: (id: string) => boolean,
    ) {
        const country = this.getCountryByIp(ip);

        const partner = await this.findPartner(
            userId,
            gender,
            ageGroup,
            targetGender,
            targetAge,
            country,
            isActive,
        );

        if (partner) {
            console.log(`Match found! ${userId} with ${partner}`);
            return this.createSession(userId, partner);
        } else {
            const myQueueKey = `queue:${country}:${gender}:${ageGroup}`;
            const myGlobalKey = `queue:global:${gender}:${ageGroup}`;

            await this.redis.rpush(myQueueKey, userId);
            await this.redis.rpush(myGlobalKey, userId);

            // Track keys for removal
            await this.redis.sadd(`user_queues:${userId}`, myQueueKey, myGlobalKey);

            await this.redis.expire(myQueueKey, 300);
            await this.redis.expire(myGlobalKey, 300);
            await this.redis.expire(`user_queues:${userId}`, 300);

            console.log(`User ${userId} waiting in queue ${myQueueKey}`);
            return null;
        }
    }

    private getCountryByIp(ip?: string): string {
        if (ip === '127.0.0.1' || !ip) return 'US';
        return 'US'; // Default for MVP
    }

    async findPartner(
        userId: string,
        myGender: string,
        myAge: string,
        targetGender: string,
        targetAge: string,
        country: string,
        isActive: (id: string) => boolean,
    ) {
        // Step 1: Exact Match
        const partner = await this.searchQueues(country, targetGender, targetAge, userId, isActive);
        if (partner) return partner;

        // Step 2: Global Match
        const globalPartner = await this.searchQueues('global', targetGender, targetAge, userId, isActive);
        if (globalPartner) return globalPartner;

        // Step 3: Relaxed Age
        if (targetAge !== 'ANY') {
            const relaxedAgePartner = await this.searchQueues(country, targetGender, 'ANY', userId, isActive);
            if (relaxedAgePartner) return relaxedAgePartner;
        }

        return null;
    }

    private async searchQueues(
        scope: string,
        gender: string,
        age: string,
        myId: string,
        isActive: (id: string) => boolean,
    ) {
        const genders = gender === 'ANY' ? ['MALE', 'FEMALE'] : [gender];
        const ages =
            age === 'ANY' ? ['UNDER_18', 'AGE_18_25', 'AGE_26_35', 'OVER_35'] : [age];

        for (const g of genders) {
            for (const a of ages) {
                const key = `queue:${scope}:${g}:${a}`;

                let partnerId = null;
                const deadIds = [];

                while (true) {
                    partnerId = await this.redis.lpop(key);
                    if (!partnerId) break;

                    // 1. Skip self (if somehow ended up in queue)
                    if (partnerId === myId) continue;

                    // 2. Check if blocked
                    if (await this.areBlocked(myId, partnerId)) {
                        await this.redis.rpush(key, partnerId); // Push blocked back to end
                        continue;
                    }

                    // 3. Check if active socket
                    if (!isActive(partnerId)) {
                        deadIds.push(partnerId);
                        continue;
                    }

                    break; // Found a valid partner
                }

                if (partnerId) return partnerId;
            }
        }

        return null;
    }

    async createSession(userA: string, userB: string) {
        const session = this.sessionRepository.create({
            user_a_id: userA,
            user_b_id: userB,
            status: ChatStatus.ACTIVE,
        });

        // Store partner mapping in Redis for quick access on disconnect
        await this.redis.set(`current_partner:${userA}`, userB, 'EX', 3600);
        await this.redis.set(`current_partner:${userB}`, userA, 'EX', 3600);

        return this.sessionRepository.save(session);
    }

    async getPartner(userId: string): Promise<string | null> {
        return this.redis.get(`current_partner:${userId}`);
    }

    async clearPartner(userId: string) {
        const partnerId = await this.getPartner(userId);
        if (partnerId) {
            await this.redis.del(`current_partner:${userId}`);
            await this.redis.del(`current_partner:${partnerId}`);
        }
    }

    async removeFromQueue(userId: string) {
        // Scan common queues to remove user. In prod, we'd store user's current queue keys.
        // For MVP, we'll brute force common ones or just rely on LREM if we know the keys.
        // Since we don't know the keys here, we'd need to search or store them in Redis.
        // Simple fix: Store user's active keys in Redis when they join.
        const keys = await this.redis.smembers(`user_queues:${userId}`);
        for (const key of keys) {
            await this.redis.lrem(key, 0, userId);
        }
        await this.redis.del(`user_queues:${userId}`);
    }
}
