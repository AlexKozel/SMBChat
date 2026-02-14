export declare enum UserGender {
    MALE = "MALE",
    FEMALE = "FEMALE"
}
export declare enum AgeGroup {
    UNDER_18 = "UNDER_18",
    AGE_18_25 = "AGE_18_25",
    AGE_26_35 = "AGE_26_35",
    OVER_35 = "OVER_35"
}
export declare class AnonymousUser {
    id: string;
    session_token: string;
    pro_token: string;
    is_pro: boolean;
    pro_expires_at: Date;
    gender: UserGender;
    age_group: AgeGroup;
    ip_hash: string;
    geo_country: string;
    created_at: Date;
    chat_count: number;
}
