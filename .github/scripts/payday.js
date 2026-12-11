/* بيبعت إشعار يوم الصرف من بيان وزارة المالية (paydate.json) */
const fs = require('fs');
const path = require('path');

const MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
const paydate = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'paydate.json'), 'utf8'));

const parts = Object.fromEntries(
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false
  }).formatToParts(new Date()).filter(p => p.type !== 'literal').map(p => [p.type, p.value])
);
const today = { day: Number(parts.day), month: Number(parts.month), year: Number(parts.year), hour: Number(parts.hour) };
const force = process.env.FORCE_SEND === '1';

console.log('Cairo now:', today, 'paydate:', paydate, 'force:', force);

if (!force) {
  if (today.day !== paydate.startDay || today.month !== paydate.month || today.year !== paydate.year) {
    console.log('مش يوم الصرف النهاردة — مفيش إرسال.');
    process.exit(0);
  }
  if (today.hour !== 9) {
    console.log('مش الساعة ٩ بتوقيت القاهرة — هستنى الدورة الجاية.');
    process.exit(0);
  }
}

const mon = MONTHS[(paydate.month || 1) - 1];
const text = 'الصرف يبدأ النهاردة ' + paydate.startDay + ' ' + mon + (paydate.days ? ' على ' + paydate.days + ' أيام' : '') + '.';
const title = 'مرتب ' + mon + ' ' + paydate.year;

const testId = process.env.TEST_EXTERNAL_ID;
if (force && !testId) {
  console.error('رفضت الإرسال: وضع التجربة لازم يستهدف اشتراك واحد (TEST_EXTERNAL_ID) — مش كل المشتركين.');
  process.exit(1);
}

const body = {
  app_id: process.env.ONESIGNAL_APP_ID,
  ...(force
    ? { include_aliases: { external_id: [testId] }, target_channel: 'push' }
    : { included_segments: ['Subscribed Users'] }),
  headings: { en: title, ar: title },
  contents: { en: text, ar: text },
  url: 'https://dawai-eg-app.github.io/mostahqat/',
  chrome_web_icon: 'https://dawai-eg-app.github.io/mostahqat/icon-192.png',
  ttl: 86400
};

(async () => {
  const res = await fetch('https://api.onesignal.com/notifications', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Key ' + process.env.ONESIGNAL_REST_KEY },
    body: JSON.stringify(body)
  });
  const out = await res.text();
  console.log('HTTP', res.status, out);
  if (!res.ok) process.exit(1);
})();
