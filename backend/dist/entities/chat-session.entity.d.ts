export declare enum ChatStatus {
    ACTIVE = "ACTIVE",
    ENDED = "ENDED"
}
export declare enum ImagePermission {
    NONE = "NONE",
    REQUESTED_A = "REQUESTED_A",
    REQUESTED_B = "REQUESTED_B",
    GRANTED = "GRANTED"
}
export declare class ChatSession {
    id: string;
    user_a_id: string;
    user_b_id: string;
    p2p_channel_id: string;
    start_time: Date;
    end_time: Date;
    status: ChatStatus;
    image_permission: ImagePermission;
}
