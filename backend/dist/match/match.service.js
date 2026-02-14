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
exports.MatchService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const Redis = __importStar(require("ioredis"));
const anonymous_user_entity_1 = require("../entities/anonymous-user.entity");
const chat_session_entity_1 = require("../entities/chat-session.entity");
const block_entity_1 = require("../entities/block.entity");
let MatchService = class MatchService {
    userRepository;
    sessionRepository;
    blockRepository;
    redis;
    constructor(userRepository, sessionRepository, blockRepository, redis) {
        this.userRepository = userRepository;
        this.sessionRepository = sessionRepository;
        this.blockRepository = blockRepository;
        this.redis = redis;
    }
    async blockUser(blockerId, blockedId) {
        const block = this.blockRepository.create({
            blocker_id: blockerId,
            blocked_id: blockedId,
        });
        return this.blockRepository.save(block);
    }
    async areBlocked(userA, userB) {
        const count = await this.blockRepository.count({
            where: [
                { blocker_id: userA, blocked_id: userB },
                { blocker_id: userB, blocked_id: userA },
            ],
        });
        return count > 0;
    }
    async addToQueue(userId, gender, ageGroup, targetGender, targetAge, ip, isActive) {
        const country = this.getCountryByIp(ip);
        const partner = await this.findPartner(userId, gender, ageGroup, targetGender, targetAge, country, isActive);
        if (partner) {
            console.log(`Match found! ${userId} with ${partner}`);
            return this.createSession(userId, partner);
        }
        else {
            const myQueueKey = `queue:${country}:${gender}:${ageGroup}`;
            const myGlobalKey = `queue:global:${gender}:${ageGroup}`;
            await this.redis.rpush(myQueueKey, userId);
            await this.redis.rpush(myGlobalKey, userId);
            await this.redis.sadd(`user_queues:${userId}`, myQueueKey, myGlobalKey);
            await this.redis.expire(myQueueKey, 300);
            await this.redis.expire(myGlobalKey, 300);
            await this.redis.expire(`user_queues:${userId}`, 300);
            console.log(`User ${userId} waiting in queue ${myQueueKey}`);
            return null;
        }
    }
    getCountryByIp(ip) {
        if (ip === '127.0.0.1' || !ip)
            return 'US';
        return 'US';
    }
    async findPartner(userId, myGender, myAge, targetGender, targetAge, country, isActive) {
        const partner = await this.searchQueues(country, targetGender, targetAge, userId, isActive);
        if (partner)
            return partner;
        const globalPartner = await this.searchQueues('global', targetGender, targetAge, userId, isActive);
        if (globalPartner)
            return globalPartner;
        if (targetAge !== 'ANY') {
            const relaxedAgePartner = await this.searchQueues(country, targetGender, 'ANY', userId, isActive);
            if (relaxedAgePartner)
                return relaxedAgePartner;
        }
        return null;
    }
    async searchQueues(scope, gender, age, myId, isActive) {
        const genders = gender === 'ANY' ? ['MALE', 'FEMALE'] : [gender];
        const ages = age === 'ANY' ? ['UNDER_18', 'AGE_18_25', 'AGE_26_35', 'OVER_35'] : [age];
        for (const g of genders) {
            for (const a of ages) {
                const key = `queue:${scope}:${g}:${a}`;
                let partnerId = null;
                const deadIds = [];
                while (true) {
                    partnerId = await this.redis.lpop(key);
                    if (!partnerId)
                        break;
                    if (partnerId === myId)
                        continue;
                    if (await this.areBlocked(myId, partnerId)) {
                        await this.redis.rpush(key, partnerId);
                        continue;
                    }
                    if (!isActive(partnerId)) {
                        deadIds.push(partnerId);
                        continue;
                    }
                    break;
                }
                if (partnerId)
                    return partnerId;
            }
        }
        return null;
    }
    async createSession(userA, userB) {
        const session = this.sessionRepository.create({
            user_a_id: userA,
            user_b_id: userB,
            status: chat_session_entity_1.ChatStatus.ACTIVE,
        });
        await this.redis.set(`current_partner:${userA}`, userB, 'EX', 3600);
        await this.redis.set(`current_partner:${userB}`, userA, 'EX', 3600);
        return this.sessionRepository.save(session);
    }
    async getPartner(userId) {
        return this.redis.get(`current_partner:${userId}`);
    }
    async clearPartner(userId) {
        const partnerId = await this.getPartner(userId);
        if (partnerId) {
            await this.redis.del(`current_partner:${userId}`);
            await this.redis.del(`current_partner:${partnerId}`);
        }
    }
    async removeFromQueue(userId) {
        const keys = await this.redis.smembers(`user_queues:${userId}`);
        for (const key of keys) {
            await this.redis.lrem(key, 0, userId);
        }
        await this.redis.del(`user_queues:${userId}`);
    }
};
exports.MatchService = MatchService;
exports.MatchService = MatchService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(anonymous_user_entity_1.AnonymousUser)),
    __param(1, (0, typeorm_1.InjectRepository)(chat_session_entity_1.ChatSession)),
    __param(2, (0, typeorm_1.InjectRepository)(block_entity_1.Block)),
    __param(3, (0, common_1.Inject)('REDIS_CLIENT')),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository, Redis.Redis])
], MatchService);
//# sourceMappingURL=match.service.js.map