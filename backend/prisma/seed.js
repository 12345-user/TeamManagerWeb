"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
async function main() {
    const adminUsers = [
        { id: 10001, name: "admin-1", password: "Admin@10001", color: "#111111" },
        { id: 10002, name: "admin-2", password: "Admin@10002", color: "#222222" }
    ];
    for (const user of adminUsers) {
        const hash = await bcryptjs_1.default.hash(user.password, 10);
        await prisma.user.upsert({
            where: { id: user.id },
            update: {
                name: user.name,
                password: hash,
                role: client_1.Role.ADMIN,
                color: user.color
            },
            create: {
                id: user.id,
                name: user.name,
                password: hash,
                role: client_1.Role.ADMIN,
                color: user.color
            }
        });
    }
}
main()
    .then(async () => {
    await prisma.$disconnect();
})
    .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
});
