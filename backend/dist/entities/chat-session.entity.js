"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ChatSession = exports.ImagePermission = exports.ChatStatus = void 0;
const typeorm_1 = require("typeorm");
var ChatStatus;
(function (ChatStatus) {
    ChatStatus["ACTIVE"] = "ACTIVE";
    ChatStatus["ENDED"] = "ENDED";
})(ChatStatus || (exports.ChatStatus = ChatStatus = {}));
var ImagePermission;
(function (ImagePermission) {
    ImagePermission["NONE"] = "NONE";
    ImagePermission["REQUESTED_A"] = "REQUESTED_A";
    ImagePermission["REQUESTED_B"] = "REQUESTED_B";
    ImagePermission["GRANTED"] = "GRANTED";
})(ImagePermission || (exports.ImagePermission = ImagePermission = {}));
let ChatSession = class ChatSession {
    id;
    user_a_id;
    user_b_id;
    p2p_channel_id;
    start_time;
    end_time;
    status;
    image_permission;
};
exports.ChatSession = ChatSession;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid'),
    __metadata("design:type", String)
], ChatSession.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.Column)(),
    __metadata("design:type", String)
], ChatSession.prototype, "user_a_id", void 0);
__decorate([
    (0, typeorm_1.Column)(),
    __metadata("design:type", String)
], ChatSession.prototype, "user_b_id", void 0);
__decorate([
    (0, typeorm_1.Column)({ nullable: true }),
    __metadata("design:type", String)
], ChatSession.prototype, "p2p_channel_id", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)(),
    __metadata("design:type", Date)
], ChatSession.prototype, "start_time", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'timestamp', nullable: true }),
    __metadata("design:type", Date)
], ChatSession.prototype, "end_time", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'enum', enum: ChatStatus, default: ChatStatus.ACTIVE }),
    __metadata("design:type", String)
], ChatSession.prototype, "status", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'enum', enum: ImagePermission, default: ImagePermission.NONE }),
    __metadata("design:type", String)
], ChatSession.prototype, "image_permission", void 0);
exports.ChatSession = ChatSession = __decorate([
    (0, typeorm_1.Entity)()
], ChatSession);
//# sourceMappingURL=chat-session.entity.js.map