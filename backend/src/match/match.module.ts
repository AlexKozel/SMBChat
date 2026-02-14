import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import * as Redis from 'ioredis';
import { MatchService } from './match.service';
import { AnonymousUser } from '../entities/anonymous-user.entity';
import { ChatSession } from '../entities/chat-session.entity';
import { Block } from '../entities/block.entity';

@Module({
    imports: [
        TypeOrmModule.forFeature([AnonymousUser, ChatSession, Block]),
    ],
    providers: [
        MatchService,
        {
            provide: 'REDIS_CLIENT',
            useFactory: () => {
                return new Redis.default({
                    host: process.env.REDIS_HOST || 'localhost',
                    port: parseInt(process.env.REDIS_PORT || '6379', 10),
                });
            },
        },
    ],
    exports: [MatchService],
})
export class MatchModule { }
