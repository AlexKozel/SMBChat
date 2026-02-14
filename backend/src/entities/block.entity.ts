import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

@Entity()
export class Block {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column()
    blocker_id: string; // socketId or ephemeral userId

    @Column()
    blocked_id: string;

    @CreateDateColumn()
    created_at: Date;
}
