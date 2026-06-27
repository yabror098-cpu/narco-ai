/**
 * Guruh Chat ID olish uchun yordamchi skript.
 * Ishlatish: npm run chat-id
 */
require('dotenv').config();

const token = process.env.TELEGRAM_BOT_TOKEN;
if (!token) {
  console.error('TELEGRAM_BOT_TOKEN .env faylida belgilanmagan!');
  process.exit(1);
}

async function api(method, body) {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined
  });
  return res.json();
}

async function main() {
  // Webhook faol bo'lsa getUpdates ishlamaydi
  await api('deleteWebhook', { drop_pending_updates: false });

  const data = await api('getUpdates', { limit: 100 });

  if (!data.ok) {
    console.error('Xato:', data.description);
    process.exit(1);
  }

  const chats = new Map();
  for (const u of data.result || []) {
    const chat = u.message?.chat || u.my_chat_member?.chat || u.chat_member?.chat;
    if (chat) chats.set(chat.id, chat);
  }

  if (chats.size === 0) {
    console.log('Chat topilmadi.');
    console.log('1) Botni "Hakaton ai" guruhiga qo\'shing');
    console.log('2) Guruhda xabar yozing (masalan: test)');
    console.log('3) Qayta: npm run chat-id');
    return;
  }

  console.log('\nTopilgan chatlar:\n');
  for (const [id, chat] of chats) {
    const name = chat.title || chat.first_name || 'Noma\'lum';
    console.log(`  Chat ID: ${id}`);
    console.log(`  Nom: ${name}`);
    console.log(`  Turi: ${chat.type}`);
    console.log('  ---');
  }
  console.log('\nTELEGRAM_CHAT_ID= ni .env fayliga yozing (guruh ID odatda -100... bilan boshlanadi)');
}

main().catch(err => console.error(err.message));
