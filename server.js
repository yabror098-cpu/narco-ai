require('dotenv').config();
const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

const CATEGORY_LABELS = {
  narkotik: 'Narkotik savdo',
  qurol: 'Qurolli holat',
  shaxs: 'Shubhali shaxs',
  transport: 'Shubhali transport',
  boshqa: 'Boshqa'
};

app.use(express.json({ limit: '1mb' }));

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.use(express.static(path.join(__dirname)));

function generateTrackCode() {
  return 'NARCO-' + Math.random().toString(36).substring(2, 8).toUpperCase();
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

async function sendTelegramMessage(text) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) {
    throw new Error('Telegram bot sozlanmagan. .env faylini tekshiring.');
  }

  const url = `https://api.telegram.org/bot${token}/sendMessage`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: 'HTML'
    })
  });

  const data = await response.json();
  if (!data.ok) {
    throw new Error(data.description || 'Telegram API xatosi');
  }
  return data;
}

async function sendToWebhook(payload) {
  const webhookUrl = process.env.CUSTOM_WEBHOOK_URL;
  if (!webhookUrl) return;

  try {
    await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
  } catch (err) {
    console.error('Webhook xatosi:', err.message);
  }
}

app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'narco-ai' });
});

app.post('/api/anonymous-tip', async (req, res) => {
  try {
    const { category, description, location, latitude, longitude, locationAccuracy, locationAdjusted } = req.body;

    if (!category || !description?.trim()) {
      return res.status(400).json({
        success: false,
        error: 'Kategoriya va tavsif majburiy.'
      });
    }

    const hasAddress = Boolean(location?.trim());
    const hasGps = latitude != null && longitude != null && !Number.isNaN(Number(latitude)) && !Number.isNaN(Number(longitude));

    if (!hasAddress && !hasGps) {
      return res.status(400).json({
        success: false,
        error: 'Kamida bitta lokatsiya kerak: manzil yoki jonli GPS.'
      });
    }

    const trackCode = generateTrackCode();
    const categoryLabel = CATEGORY_LABELS[category] || category;
    const time = new Date().toLocaleString('uz-UZ', { timeZone: 'Asia/Tashkent' });

    const lines = [
      '🚨 <b>ANONIM MUROJAT — Narco AI</b>',
      '',
      `<b>Kuzatuv kodi:</b> ${trackCode}`,
      `<b>Kategoriya:</b> ${escapeHtml(categoryLabel)}`,
      `<b>Vaqt:</b> ${time}`
    ];

    if (hasAddress) {
      lines.push(`<b>Manzil:</b> ${escapeHtml(location.trim())}`);
    }

    if (hasGps) {
      const lat = Number(latitude).toFixed(6);
      const lng = Number(longitude).toFixed(6);
      const googleMapUrl = `https://www.google.com/maps?q=${lat},${lng}`;
      const yandexMapUrl = `https://yandex.com/maps/?pt=${lng},${lat}&z=17&l=map`;
      lines.push(`<b>Jonli GPS:</b> ${lat}, ${lng}`);
      if (locationAdjusted) {
        lines.push('<b>Joy:</b> foydalanuvchi xaritada qo\'lda belgilagan');
      } else if (locationAccuracy != null && !Number.isNaN(Number(locationAccuracy))) {
        lines.push(`<b>GPS aniqlik:</b> ±${Math.round(Number(locationAccuracy))} m`);
      }
      lines.push(`<b>Google Maps:</b> <a href="${googleMapUrl}">ochish</a>`);
      lines.push(`<b>Yandex Maps:</b> <a href="${yandexMapUrl}">ochish</a>`);
    }

    lines.push('', '<b>Tavsif:</b>', escapeHtml(description.trim()));

    await sendTelegramMessage(lines.join('\n'));

    await sendToWebhook({
      trackCode,
      category,
      categoryLabel,
      description: description.trim(),
      location: hasAddress ? location.trim() : null,
      latitude: hasGps ? Number(latitude) : null,
      longitude: hasGps ? Number(longitude) : null,
      locationAccuracy: hasGps && locationAccuracy != null ? Number(locationAccuracy) : null,
      locationAdjusted: Boolean(locationAdjusted),
      time
    });

    res.json({ success: true, trackCode });
  } catch (err) {
    console.error('Xabar yuborish xatosi:', err.message);
    res.status(500).json({
      success: false,
      error: 'Xabar yuborilmadi. Telegram sozlamalarini tekshiring.'
    });
  }
});

app.listen(PORT, '0.0.0.0', () => {
  const hasTelegram = process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID;
  console.log(`Narco AI: http://localhost:${PORT}`);
  if (!hasTelegram) {
    console.warn('⚠️  TELEGRAM_BOT_TOKEN va TELEGRAM_CHAT_ID .env da belgilanmagan!');
  }
});
