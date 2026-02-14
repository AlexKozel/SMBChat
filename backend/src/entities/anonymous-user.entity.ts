import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

export enum UserGender {
    MALE = 'MALE',
    FEMALE = 'FEMALE',
}

export enum AgeGroup {
    UNDER_18 = 'UNDER_18',
    AGE_18_25 = 'AGE_18_25',
    AGE_26_35 = 'AGE_26_35',
    OVER_35 = 'OVER_35',
}

@Entity()
export class AnonymousUser {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ nullable: true })
    session_token: string;

    @Column({ nullable: true })
    pro_token: string;

    @Column({ default: false })
    is_pro: boolean;

    @Column({ type: 'timestamp', nullable: true })
    pro_expires_at: Date;

    @Column({ type: 'enum', enum: UserGender, nullable: true })
    gender: UserGender;

    @Column({ type: 'enum', enum: AgeGroup, nullable: true })
    age_group: AgeGroup;

    @Column({ nullable: true })
    ip_hash: string;

    @Column({ nullable: true })
    geo_country: string;

    @CreateDateColumn()
    created_at: Date;

    @Column({ default: 0 })
    chat_count: number;
}
