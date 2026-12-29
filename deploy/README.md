# راه‌اندازی مستربایک روی AlmaLinux و aaPanel

این راهنما برای یک نصب تازه روی سرور دارای aaPanel است. اگر سایتی دارید، ابتدا از شرکت میزبان یک snapshot بگیرید و روی زیردامنه‌ای مثل shop.example.com آزمایش کنید. اتصال دامنهٔ اصلی را تا پایان آزمون تغییر ندهید. نسخهٔ فعلی برای دامنهٔ اصلی mrbikebbl.ir متادیتا می‌سازد.

## ۱. آماده‌سازی

- از مدیر سرور IP و دسترسی پنل و ترمینال بگیرید. اگر پنل ندارید، [راهنمای نصب رسمی](https://www.aapanel.com/docs/guide/quickstart.html) را روی سیستم تازه و سازگار دنبال کنید. روی سرور دارای سایت، پنل را دوباره نصب نکنید.
- در DNS یک رکورد A با نام shop و مقدار IP سرور بسازید. برای دامنهٔ اصلی نام @ است. اگر IPv6 ندارید رکورد AAAA اشتباه نگذارید.
- در aaPanel از App Store وب‌سرور Nginx را نصب کنید. از [بخش Docker](https://www.aapanel.com/docs/Function/Docker.html) موتور Docker و Compose را نصب کنید. نیازی به نصب جداگانهٔ PHP، Node یا PostgreSQL نیست.
- پورت‌های ۸۰ و ۴۴۳ وب را در فایروال سرور و شرکت میزبان مجاز کنید. پنل و SSH را به IP مدیریتی محدود کنید. پورت‌های ۳۰۳۲ و ۵۴۳۲ را عمومی نکنید.
- در Terminal پنل با دسترسی مدیر اجرا کنید. هر خط را جدا بزنید و هنگام خطا ادامه ندهید.

```bash
cat /etc/os-release
docker info
docker compose version
dnf install -y git openssl
ss -ltn | grep ':3032 '
```

Compose نسخهٔ ۲٫۲۴٫۴ یا جدیدتر لازم است. دستور آخر باید خالی باشد. اگر پورت در استفاده است سرویس دیگر را متوقف نکنید.

## ۲. دریافت و اجرای نسخه

به‌جای shop.example.com دامنهٔ خودتان را بدون https و بدون اسلش بگذارید. مسیر پروژه باید خارج از ریشهٔ عمومی وب باشد.

```bash
git clone --branch main https://github.com/theywsin/mrbike.git /opt/mrbike
cd /opt/mrbike
bash deploy/setup.sh shop.example.com
bash deploy/start.sh
docker compose ps -a
```

اگر مخزن خصوصی است، در گیت‌هاب برای این سرور کلید Deploy Key فقط‌خواندنی اضافه کنید و از نشانی SSH مخزن استفاده کنید. رمز یا توکن را داخل فرمان ننویسید.

اسکریپت اول یک بار فایل مخفی .env را با کلیدهای اختصاصی می‌سازد. آن را محرمانه و خارج از گیت نگه دارید. دومی برنامه را می‌سازد و مهاجرت دیتابیس را اجرا می‌کند. پاسخ سالم در پایان باید شبیه این باشد.

```json
{"status":"ok","database":"up"}
```

سرویس migrate پس از موفقیت با کد صفر خارج می‌شود. در صورت خطا این دستورات را بررسی کنید و قبل از اشتراک‌گذاری گزارش، اطلاعات حساس را بردارید.

```bash
docker compose logs --tail=60 app migrate db reservations
curl -fsS http://127.0.0.1:3032/api/health
```

## ۳. اتصال دامنه

در [Website → Proxy Project](https://www.aapanel.com/docs/Function/proxy.html) یک پروژهٔ پراکسی در Nginx میزبان بسازید. دامنه همان دامنهٔ مرحلهٔ ۲، مسیر /، مقصد http://127.0.0.1:3032 و Send Host برابر $host باشد. کش پراکسی را خاموش بگذارید. برای دامنه‌ای که قبلاً تعریف شده پراکسی دوم نسازید.

در Config همان سایت، محدودیت حجم را در بلوک server تنظیم کنید. داخل location موجود برای / مقادیر هدرهای زیر را جایگزین کنید. خط تکراری یا location دوم ایجاد نکنید. این تنظیم برای اتصال مستقیم به Nginx میزبان است. برای CDN ابتدا دریافت IP واقعی از پراکسی‌های مورد اعتماد را تنظیم کنید.

```nginx
# server
client_max_body_size 12m;

# location /
proxy_set_header Host $host;
proxy_set_header X-Real-IP $remote_addr;
proxy_set_header X-Forwarded-For $remote_addr;
proxy_set_header X-Forwarded-Proto $scheme;
```

در SSL گزینهٔ Let's Encrypt را برای دامنه فعال کنید. بعد از دریافت گواهی Force HTTPS را روشن کنید. در مرورگر https://shop.example.com/api/health را با دامنهٔ خودتان باز کنید. اگر ۵۰۲ دیدید سلامت محلی و مقصد پراکسی را بررسی کنید. اگر SELinux اتصال را رد کرده، گزارش AVC را با میزبان بررسی کنید و SELinux را خاموش نکنید.

## ۴. اولین مدیر و فروش

```bash
cd /opt/mrbike
bash deploy/admin.sh manager
```

رمز جدید حداقل ۱۲ کاراکتری را دو بار وارد کنید. هنگام تایپ نمایش داده نمی‌شود. وارد مسیر /admin-login شوید و با نام manager و همین رمز وارد شوید. اجرای دوباره برای همین نام، رمز را تغییر می‌دهد و نشست‌های مدیر را باطل می‌کند.

- گیت فقط کد و فایل‌های ثابت را می‌آورد. برای فروشگاه جدید ابتدا در /admin/taxonomy دسته و برند و سپس در /admin/catalog محصول، گالری، قیمت و موجودی بسازید. اگر انتقال فروشگاه قبلی مدنظر است قبل از ورود داده، از مدیر سرور بخواهید بکاپ PostgreSQL و پوشهٔ CATALOG_MEDIA_DIR را با هم در محیط آزمایشی بازیابی کند. کلیدهای رمزگذاری قبلی برای تنظیمات رمزگذاری‌شده لازم‌اند. کاربران و سفارش‌های آزمایشی را مستقیم به تولید نبرید.
- ورود مشتری در نسخهٔ فعلی به MELIPAYAMAK_API_TOKEN و MELIPAYAMAK_PATTERN_ID در .env نیاز دارد. لیمو برای تبلیغات از LIMOSMS_API_KEY و LIMOSMS_SENDER استفاده می‌کند. SMS_DELIVERY_ENABLED=0 ارسال صف را غیرفعال می‌کند و روی کد ورود اثر ندارد. فقط پس از بررسی رضایت و صف، برای ارسال واقعی مقدار آن را 1 کنید. پس از ویرایش .env از داخل پوشه پروژه docker compose up -d app را اجرا کنید. ارسال صف از پنل پیامک قابل انجام است.
- پرداخت واقعی پیش‌فرض خاموش است. در تنظیمات سفارش، زرین‌پال را با مرچنت معتبر تنظیم کنید. نرخ ارسال، مالیات، موجودی، پیامک ورود، آپلود چند عکس، پرداخت و برگشت از درگاه را پیش از اعلام عمومی فروش بررسی کنید.

## ۵. پشتیبان و به‌روزرسانی

هنگام توقف ثبت سفارش و ویرایش‌ها در زمان نگهداری، با دسترسی مدیر اجرا کنید. پشتیبان شامل کلیدها و داده‌های خصوصی است. نسخهٔ رمزگذاری‌شده را خارج از سرور نگه دارید و بازیابی را روی سرور جدا تست کنید.

```bash
cd /opt/mrbike
umask 077
backup=/root/mrbike-$(date +%Y%m%d-%H%M%S)
mkdir "$backup"
cp .env "$backup/"
docker compose exec -T db pg_dump -U mrbike -d mrbike -Fc > "$backup/store.dump"
docker compose exec -T app tar -C /app/catalog-media -czf - . > "$backup/images.tar.gz"
docker compose exec -T db pg_restore -l < "$backup/store.dump" > /dev/null
tar -tzf "$backup/images.tar.gz" > /dev/null
git rev-parse HEAD > "$backup/version"
```

پس از تأیید بکاپ برای به‌روزرسانی اجرا کنید.

```bash
cd /opt/mrbike
git pull --ff-only origin main
bash deploy/start.sh
```

هرگز docker compose down -v اجرا نکنید. این فرمان داده‌های پایدار را پاک می‌کند.
