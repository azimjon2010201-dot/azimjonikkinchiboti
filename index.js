/**
 * Telegram Pollinations Image Bot
 * Node.js 18+
 * CommonJS
 */

require("dotenv").config();

const TelegramBot = require("node-telegram-bot-api");
const https = require("https");

// ================= CONFIG =================
const BOT_TOKEN = process.env.BOT_TOKEN;

if (!BOT_TOKEN) {
  console.error("❌ BOT_TOKEN topilmadi .env faylda");
  process.exit(1);
}

// IPv4 majburlash (MUHIM!)
const agent = new https.Agent({
  family: 4 // IPv4 only
});

// Telegram bot init
const bot = new TelegramBot(BOT_TOKEN, {
  polling: {
    interval: 1000,
    autoStart: true,
    params: {
      timeout: 10
    }
  },
  request: {
    agent: agent // IPv4 fix
  }
});

// ================= GLOBAL ERROR HANDLERS =================
process.on("unhandledRejection", (err) => {
  console.error("❌ unhandledRejection:", err);
});

process.on("uncaughtException", (err) => {
  console.error("❌ uncaughtException:", err);
});

// ================= UTILS =================

/**
 * Sleep helper
 */
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Build Pollinations URL
 */
function buildImageUrl(prompt) {
  const encoded = encodeURIComponent(prompt);
  const seed = Math.floor(Math.random() * 100000000);

  return `https://image.pollinations.ai/prompt/${encoded}?width=1024&height=1024&seed=${seed}&nologo=true&enhance=true`;
}

/**
 * Generate image buffer with retry
 */
async function generateImageBuffer(prompt, retries = 3) {
  const url = buildImageUrl(prompt);

  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url);

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const arrayBuffer = await res.arrayBuffer();
      return Buffer.from(arrayBuffer);

    } catch (err) {
      console.error(`⚠️ Retry ${i + 1} xato:`, err.message);

      if (i === retries - 1) throw err;

      await sleep(2000); // retry delay
    }
  }
}

// ================= COOLDOWN =================

const userCooldowns = new Map();
const COOLDOWN_MS = 15000;

/**
 * Check cooldown
 */
function checkCooldown(userId) {
  const now = Date.now();
  const last = userCooldowns.get(userId);

  if (last && now - last < COOLDOWN_MS) {
    return false;
  }

  userCooldowns.set(userId, now);
  return true;
}

// ================= HANDLER =================

async function handlePrompt(msg, prompt) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;

  if (!checkCooldown(userId)) {
    return bot.sendMessage(chatId, "⏳ Iltimos biroz kuting (15 soniya) va yana urinib ko‘ring.");
  }

  try {
    await bot.sendMessage(chatId, "🎨 Rasm tayyorlanmoqda...");

    const buffer = await generateImageBuffer(prompt, 3);

    await bot.sendPhoto(chatId, buffer, {
      caption: `🖼 Prompt: ${prompt}`
    });

  } catch (err) {
    console.error("❌ Rasm yaratishda xato:", err);
    bot.sendMessage(chatId, "❌ Rasm yaratishda xatolik yuz berdi. Keyinroq urinib ko‘ring.");
  }
}

// ================= COMMANDS =================

// /start
bot.onText(/^\/start$/, (msg) => {
  bot.sendMessage(
    msg.chat.id,
    "👋 Salom!\n\nMen sizga matndan rasm yaratib beraman.\n\n✏️ /img <matn> yozing yoki oddiy matn yuboring."
  );
});

// /help
bot.onText(/^\/help$/, (msg) => {
  bot.sendMessage(
    msg.chat.id,
    "📌 Buyruqlar:\n\n" +
      "/start - boshlash\n" +
      "/help - yordam\n" +
      "/img <prompt> - rasm yaratish\n\n" +
      "💡 Oddiy matn yuborsangiz ham rasm chizaman"
  );
});

// /img command
bot.onText(/^\/img (.+)/, (msg, match) => {
  const prompt = match[1];
  handlePrompt(msg, prompt);
});

// Oddiy matnni ham prompt qilish
bot.on("message", (msg) => {
  const text = msg.text;

  if (!text) return;

  if (text.startsWith("/")) return;

  handlePrompt(msg, text);
});

// Polling error log
bot.on("polling_error", (err) => {
  console.error("❌ Polling error:", err.code, err.message);
});