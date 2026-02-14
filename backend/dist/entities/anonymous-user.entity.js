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
exports.AnonymousUser = exports.AgeGroup = exports.UserGender = void 0;
const typeorm_1 = require("typeorm");
var UserGender;
(function (UserGender) {
    UserGender["MALE"] = "MALE";
    UserGender["FEMALE"] = "FEMALE";
})(UserGender || (exports.UserGender = UserGender = {}));
var AgeGroup;
(function (AgeGroup) {
    AgeGroup["UNDER_18"] = "UNDER_18";
    AgeGroup["AGE_18_25"] = "AGE_18_25";
    AgeGroup["AGE_26_35"] = "AGE_26_35";
    AgeGroup["OVER_35"] = "OVER_35";
})(AgeGroup || (exports.AgeGroup = AgeGroup = {}));
let AnonymousUser = class AnonymousUser {
    id;
    session_token;
    pro_token;
    is_pro;
    pro_expires_at;
    gender;
    age_group;
    ip_hash;
    geo_country;
    created_at;
    chat_count;
};
exports.AnonymousUser = AnonymousUser;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid'),
    __metadata("design:type", String)
], AnonymousUser.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.Column)({ nullable: true }),
    __metadata("design:type", String)
], AnonymousUser.prototype, "session_token", void 0);
__decorate([
    (0, typeorm_1.Column)({ nullable: true }),
    __metadata("design:type", String)
], AnonymousUser.prototype, "pro_token", void 0);
__decorate([
    (0, typeorm_1.Column)({ default: false }),
    __metadata("design:type", Boolean)
], AnonymousUser.prototype, "is_pro", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'timestamp', nullable: true }),
    __metadata("design:type", Date)
], AnonymousUser.prototype, "pro_expires_at", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'enum', enum: UserGender, nullable: true }),
    __metadata("design:type", String)
], AnonymousUser.prototype, "gender", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'enum', enum: AgeGroup, nullable: true }),
    __metadata("design:type", String)
], AnonymousUser.prototype, "age_group", void 0);
__decorate([
    (0, typeorm_1.Column)({ nullable: true }),
    __metadata("design:type", String)
], AnonymousUser.prototype, "ip_hash", void 0);
__decorate([
    (0, typeorm_1.Column)({ nullable: true }),
    __metadata("design:type", String)
], AnonymousUser.prototype, "geo_country", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)(),
    __metadata("design:type", Date)
], AnonymousUser.prototype, "created_at", void 0);
__decorate([
    (0, typeorm_1.Column)({ default: 0 }),
    __metadata("design:type", Number)
], AnonymousUser.prototype, "chat_count", void 0);
exports.AnonymousUser = AnonymousUser = __decorate([
    (0, typeorm_1.Entity)()
], AnonymousUser);
//# sourceMappingURL=anonymous-user.entity.js.map