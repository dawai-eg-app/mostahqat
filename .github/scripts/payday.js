/* إشعار يوم الصرف — Web Push مباشر (VAPID) + اشتراكات مشفّرة عبر ntfy */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..', '..');
const SUBS = path.join(ROOT, 'subs.json');
const paydate = JSON.parse(fs.readFileSync(path.join(ROOT, 'paydate.json'), 'utf8'));

const MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];

function cairoNow() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false
  }).formatToParts(new Date()).filter(x => x.type !== 'literal').map(x => [x.type, x.value]));
  return { day: Number(p.day), month: Number(p.month), year: Number(p.year), hour: Number(p.hour) };
}

/* ---- فك تشفير الاشتراك: RSA-OAEP(SHA-256) لمفتاح AES + AES-256-GCM للبيانات ---- */
function decrypt(blobB64u) {
  const raw = Buffer.from(blobB64u.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
  const ek = raw.subarray(0, 256);
  const iv = raw.subarray(256, 268);
  const ct = raw.subarray(268);
  const jwk = JSON.parse(process.env.RSA_PRIVATE_JWK);
  const key = crypto.createPrivateKey({ key: jwk, format: 'jwk' });
  const aesKey = crypto.privateDecrypt({ key, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, ek);
  const d = crypto.createDecipheriv('aes-256-gcm', aesKey, iv);
  d.setAuthTag(ct.subarray(ct.length - 16));
  const out = Buffer.concat([d.update(ct.subarray(0, ct.length - 16)), d.final()]);
  return JSON.parse(out.toString('utf8'));
}

async function pullNew() {
  const topic = process.env.NTFY_TOPIC;
  if (!topic) return [];
  const res = await fetch('https://ntfy.sh/' + topic + '/json?poll=1&since=all', { headers: { 'User-Agent': 'mostahqat-payday' } });
  if (!res.ok) { console.log('ntfy HTTP', res.status); return []; }
  const text = await res.text();
  const out = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    let m;
    try { m = JSON.parse(line); } catch (e) { continue; }
    if (m.event !== 'message' || !m.message) continue;
    let p;
    try { p = decrypt(m.message); } catch (e) { console.log('رسالة مش قابلة للفك — اتجوهلت'); continue; }
    if (p && p.type === 'sub' && p.e && p.k && p.k.p256dh && p.k.auth) out.push({ blob: m.message, payload: p });
    else console.log('رسالة تشخيص:', p && p.type, (p && (p.n || '')) + ' ' + (p && (p.m || '')), p && p.d);
  }
  return out;
}

function loadSubs() {
  try { return JSON.parse(fs.readFileSync(SUBS, 'utf8')); } catch (e) { return []; }
}

(async () => {
  const now = cairoNow();
  const force = process.env.FORCE_SEND === '1';
  const testDevice = process.env.TEST_DEVICE || '';

  /* ١) التقاط أي اشتراك جديد من ntfy وتخزينه مشفّر في الريبو */
  const stored = loadSubs();
  const known = new Set(stored.map(s => s.blob));
  const fresh = (await pullNew()).filter(s => !known.has(s.blob));
  if (fresh.length) {
    for (const s of fresh) {
      stored.push({ blob: s.blob, added: new Date().toISOString(), device: s.payload.d || '' });
      console.log('اشتراك جديد من:', s.payload.d || 'غير معروف');
    }
    fs.writeFileSync(SUBS, JSON.stringify(stored, null, 2));
    console.log('اتخزن', fresh.length, 'اشتراك — الإجمالي', stored.length);
  }

  /* ٢) هل النهاردة يوم الصرف؟ */
  if (!force) {
    if (now.day !== paydate.startDay || now.month !== paydate.month || now.year !== paydate.year) {
      console.log('مش يوم الصرف النهاردة — مفيش إرسال.');
      return;
    }
    if (now.hour !== 9) { console.log('مش الساعة ٩ بتوقيت القاهرة — هستنى الدورة الجاية.'); return; }
  }

  if (!stored.length) { console.log('مفيش أي مشترك — مفيش إرسال.'); return; }

  /* ٣) الإرسال */
  const webpush = require('web-push');
  webpush.setVapidDetails('https://dawai-eg-app.github.io/mostahqat/',
    process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);

  const mon = MONTHS[(paydate.month || 1) - 1];
  const title = 'مرتب ' + mon + ' ' + paydate.year;
  const body = force
    ? 'تجربة: كده هيوصلك تنبيه يوم الصرف.'
    : 'الصرف يبدأ النهاردة ' + paydate.startDay + ' ' + mon + (paydate.days ? ' على ' + paydate.days + ' أيام' : '') + '.';
  const payload = JSON.stringify({ title, body, url: 'https://dawai-eg-app.github.io/mostahqat/', tag: 'payday' });

  let ok = 0, fail = 0, gone = [];
  for (const s of stored) {
    let p;
    try { p = decrypt(s.blob); } catch (e) { console.log('اشتراك مش قابل للفك — اتشال'); gone.push(s.blob); continue; }
    if (force && testDevice && p.d !== testDevice) continue;
    const sub = { endpoint: p.e, keys: { p256dh: p.k.p256dh, auth: p.k.auth } };
    try {
      const r = await webpush.sendNotification(sub, payload, { TTL: 86400 });
      console.log('تم الإرسال', p.d || '', r.statusCode);
      ok++;
    } catch (err) {
      console.log('فشل', p.d || '', err.statusCode || '', err.body || err.message);
      if (err.statusCode === 404 || err.statusCode === 410) gone.push(s.blob);
      fail++;
    }
  }
  if (gone.length) {
    const left = stored.filter(s => !gone.includes(s.blob));
    fs.writeFileSync(SUBS, JSON.stringify(left, null, 2));
    console.log('اتشال', gone.length, 'اشتراك منتهي');
  }
  console.log('النتيجة: نجح', ok, 'فشل', fail);
  if (!ok && fail) process.exit(1);
})();
