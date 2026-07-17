import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { generateBotToken, hashBotToken, tokenPreview } from "../src/lib/bot-token";

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash("ChangeMe123!", 10);

  const founder = await prisma.user.upsert({
    where: { username: "qwingrace" },
    update: {},
    create: {
      username: "qwingrace",
      displayName: "Qwingrace",
      email: "founder@qwindevs.com",
      passwordHash,
      bio: "Founder of Qwin Devs. Where Developers Build. Share. Connect. Grow.",
      role: "SUPER_ADMIN",
      isVerified: true,
      wallet: {
        create: {
          balance: 1_000_000,
          lifetimeIn: 1_000_000
        }
      }
    }
  });

  console.log("Seeded founder account:", founder.username);
  console.log("Login with email founder@qwindevs.com / password ChangeMe123!");
  console.log("Change this password immediately after first deploy.");

  // The official Botmother bot — the platform's own verified assistant, shown
  // with the same animated blue check as any other verified account/bot.
  const existingBotmother = await prisma.bot.findUnique({ where: { username: "botmother" } });
  if (!existingBotmother) {
    const token = generateBotToken();
    const tokenHash = await hashBotToken(token);

    const botmother = await prisma.bot.create({
      data: {
        ownerId: founder.id,
        username: "botmother",
        name: "Botmother",
        description: "The official Qwin Devs bot platform assistant. Ask me for help building your own bot.",
        category: "Utility",
        visibility: "EVERYONE",
        isVerified: true,
        welcomeMessage: "👋 I'm Botmother. Type /help to see what I can do, or head to /bots/new to build your own bot.",
        tokenHash,
        tokenPreview: tokenPreview(token),
        commands: {
          create: [
            {
              trigger: "/help",
              description: "List what Botmother can do",
              response:
                "I can point you to bot creation (/bots/new), your bot dashboard, and Botmother's API docs in the README."
            },
            {
              trigger: "/docs",
              description: "Link to the Bot API docs",
              response: "See the Bot API section of the project README for how to call POST /api/bots/{username}/invoke."
            }
          ]
        }
      }
    });

    console.log("Seeded official verified bot: @botmother");
    console.log("Botmother bot token (save this now, it will not be shown again):", token);
  } else {
    console.log("@botmother bot already exists — skipped.");
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
