# تشغيل مساعد FindIt الحقيقي

## 1. المطلوب
- Node.js 18 أو أحدث (عندك Node 22).
- مفتاح Gemini API مجاني من Google AI Studio: https://aistudio.google.com/app/apikey
- لا تضعي المفتاح في HTML أو JavaScript داخل public أو في GitHub.

## 2. افتحي فولدر المشروع الداخلي في VS Code
لازم يظهر فيه package.json.

## 3. في PowerShell Terminal
```powershell
$env:GEMINI_API_KEY = Read-Host "Paste your Gemini API key"
$env:PORT=3002; npm.cmd start
```
أدخلي المفتاح في Terminal فقط. Read-Host هنا لا يخفي الأحرف أثناء الإدخال، لذا تجنبي مشاركة الشاشة وقتها.

## 4. جربي
افتحي http://localhost:3002 ثم افتحي مساعد FindIt من الزر الجانبي.
اكتبي: I lost a black bag, can you help me?
وجربي سؤالًا بالعربية والتركية.

## ملاحظات
- الموديل الافتراضي `gemini-3.1-flash-lite` ومعه موديل بديل `gemini-3.5-flash-lite`، ويمكن تغييرهما بمتغيري البيئة `GEMINI_MODEL` و `GEMINI_FALLBACK_MODEL`.
- لو ظهر AI is not configured أعيدي تشغيل السيرفر في نفس Terminal التي ضبطتي فيها المفتاح.
- لو قال المساعد إنه مشغول: المفتاح المجاني عليه ضغط أحيانًا؛ السيرفر يعيد المحاولة تلقائيًا ثم يجرّب الموديل البديل قبل أن يظهر هذه الرسالة.
- الشات يرسل آخر 8 رسائل وسجلات عامة مختصرة من البلاغات إلى API، ولا يرسل بيانات حسابات العملاء.
- في هذه النسخة حد محلي بسيط 12 رسالة لكل 10 دقائق لكل عنوان اتصال، مناسب للتجربة فقط وليس حماية كافية للنشر العام.
- لا تحتاجين Firebase أو Supabase لتجربة المساعد.
