import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

export enum ChatStatus {
    ACTIVE = 'ACTIVE',
    ENDED = 'ENDED',
}

export enum ImagePermission {
    NONE = 'NONE',
    REQUESTED_A = 'REQUESTED_A',
    REQUESTED_B = 'REQUESTED_B',
    GRANTED = 'GRANTED',
}

@Entity()
export class ChatSession {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column()
    user_a_id: string;

    @Column()
    user_b_id: string;

    @Column({ nullable: true })
    p2p_channel_id: string;

    @CreateDateColumn()
    start_time: Date;

    @Column({ type: 'timestamp', nullable: true })
    end_time: Date;

    @Column({ type: 'enum', enum: ChatStatus, default: ChatStatus.ACTIVE })
    status: ChatStatus;

    @Column({ type: 'enum', enum: ImagePermission, default: ImagePermission.NONE })
    image_permission: ImagePermission;
}
