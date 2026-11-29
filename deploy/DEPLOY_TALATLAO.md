# ຄູ່ມື Deploy TalatLao (ຕະຫຼາດລາວ) ເທິງ Server VPS

- **Server IP**: `157.85.104.120` (ReadyIDC VPS Linux)
- **Domain**: `talatlao.leetrading.cc`
- **Database**: ແບ່ງໃຊ້ຮ່ວມກັບ `rental-uat-db` (MySQL 9.0 ເທິງພອດ 3307) — **ປະຢັດ RAM ~700MB!**
- **Ports**:
  - Frontend Web (Nuxt 3): `127.0.0.1:6000`
  - Backend API (Express): `127.0.0.1:6001`
  - RAM Limit: 384 MB ຕໍ່ Container (ລວມໃຊ້ RAM ພຽງ ~350MB).

---

## ຂັ້ນຕອນທີ 1: ສ້າງຖານຂໍ້ມູນ `talatlao` ແລະ user ຂອງມັນເອງ ໃນ MySQL ເດີມ (Rental DB)

ເຂົ້າ SSH ໄປທີ່ Server:
```bash
ssh root@157.85.104.120
```

ສ້າງຖານຂໍ້ມູນ ແລະ user `talatlao` ທີ່ໃຊ້ໄດ້ສະເພາະຖານຂໍ້ມູນນີ້ (ບໍ່ໃຊ້ root ຂອງ rental).
ຄຳສັ່ງຈະຖາມລະຫັດ root ເອງ, ຢ່າພິມລະຫັດລົງໃນຄຳສັ່ງ:
```bash
TALAT_DB_PASS=$(openssl rand -hex 24); echo "ເກັບລະຫັດນີ້ໄວ້ໃສ່ .env: $TALAT_DB_PASS"
docker exec -it rental-uat-db mysql -uroot -p -e "
  CREATE DATABASE IF NOT EXISTS talatlao CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  CREATE USER IF NOT EXISTS 'talatlao'@'%' IDENTIFIED BY '$TALAT_DB_PASS';
  GRANT ALL PRIVILEGES ON talatlao.* TO 'talatlao'@'%';
  FLUSH PRIVILEGES;"
```

---

## ຂັ້ນຕອນທີ 2: ຕັ້ງຄ່າ Cloudflare DNS (Subdomain)

1. ເຂົ້າ [Cloudflare Dashboard](https://dash.cloudflare.com/) > ເລືອກ Domain **`leetrading.cc`** > **DNS** > **Records**.
2. ກົດ **Add record**:
   - **Type**: `A`
   - **Name**: `talatlao` (ຈະກາຍເປັນ `talatlao.leetrading.cc`)
   - **IPv4 address**: `157.85.104.120`
   - **Proxy status**: `Proxied` (ເມກສີສົ້ມ)
   - ກົດ **Save**.

---

## ຂັ້ນຕອນທີ 3: ດຶງ Code ມາໄວ້ Server ແລະ Build Run

ເທິງ Server VPS:
```bash
# 1. ດຶງ Code ຈາກ GitHub
cd ~
git clone https://github.com/amnongxaychuevang/talat-lao.git talatlao
cd talatlao

# 2. ຕັ້ງຄ່າລັບ (ບໍ່ຢູ່ໃນ git): ໃສ່ DATABASE_URL (user talatlao), JWT_SECRET, ADMIN_PASSWORD...
cp deploy/talatlao.env.example .env
nano .env
chmod 600 .env
# ຖ້າຂາດຄ່າໃດ, docker compose ຈະບໍ່ຍອມເປີດ ແລະ ບອກວ່າຂາດຫຍັງ

# 3. Build ແລະ ເປີດ Containers
docker compose -f docker-compose.shared.yml up -d --build

# 4. ກວດສອບສະຖານະ (ຕ້ອງຂຶ້ນ Up ທັງ 2 ໂຕ)
docker compose -f docker-compose.shared.yml ps
docker compose -f docker-compose.shared.yml logs backend | grep "[migrate]"
```

### ຖານຂໍ້ມູນ: migration ເທົ່ານັ້ນ (ບໍ່ມີ db push ແລ້ວ)

ທຸກຄັ້ງທີ່ backend ເປີດ, `prisma/migrate-safe.ts` ຈະອັບເດດໂຄງສ້າງຖານຂໍ້ມູນຜ່ານ migration:

- **ຖານຂໍ້ມູນໃໝ່ (ຫວ່າງ)**: ສ້າງທັງໝົດຈາກ migration.
- **ຖານຂໍ້ມູນເກົ່າທີ່ສ້າງດ້ວຍ db push (ກ່ອນ 28/11/2026)**: ແປງ **ຄັ້ງດຽວ** ເປັນ baseline. ຖ້າການແປງຈະເຮັດໃຫ້ຂໍ້ມູນໃດເສຍ,
  ມັນຈະ **ຢຸດ ແລະ ບໍ່ປ່ຽນຫຍັງເລີຍ**: backend ຈະບໍ່ເປີດ, ໃຫ້ເບິ່ງ log ແລ້ວແຈ້ງນັກພັດທະນາ.
- ຫຼັງຈາກນັ້ນ: ໃຊ້ `prisma migrate deploy` ປົກກະຕິ.

**ກ່ອນອັບເດດຄັ້ງທີ່ມີການແປງນີ້ ໃຫ້ backup ກ່ອນສະເໝີ:**
```bash
docker exec rental-uat-db mysqldump -uroot -p --single-transaction talatlao > ~/talatlao-before-migrate.sql
```

ການອັບເດດນີ້ຍັງໃຫ້ທຸກຮ້ານທີ່ເປີດຢູ່ **ທົດລອງໃຊ້ຟຣີ 90 ວັນ ນັບແຕ່ມື້ອັບເດດ** (package ຮ້ານ).

### ລະຫັດລັບເກົ່າທີ່ເຄີຍຢູ່ໃນ git: ຕ້ອງປ່ຽນ

ກ່ອນໜ້ານີ້ລະຫັດ root ຂອງ `rental-uat-db`, `JWT_SECRET` ແລະ ລະຫັດ admin ຂຽນໄວ້ໃນ git (ຍັງຢູ່ໃນປະຫວັດ git).
ໃຜເຫັນ repo ກໍຮູ້. ຕ້ອງປ່ຽນທັງໝົດ:
1. ລະຫັດ root ຂອງ `rental-uat-db` (ລະວັງ: ລະບົບ rental ໃຊ້ນຳ, ຕ້ອງແກ້ .env ຂອງ rental ພ້ອມກັນ)
2. `JWT_SECRET` ໃໝ່ໃນ .env (ທຸກຄົນຈະຖືກ logout ຄັ້ງດຽວ)
3. ລະຫັດ admin: ເຂົ້າລະບົບ → ປ່ຽນລະຫັດຜ່ານ (ADMIN_PASSWORD ໃນ .env ໃຊ້ສະເພາະຕອນສ້າງ admin ຄັ້ງທຳອິດ)

---

## ຂັ້ນຕອນທີ 4: ຕັ້ງຄ່າ Nginx Reverse Proxy & SSL

ເທິງ Server VPS:
```bash
# 1. Copy ໄຟລ໌ config ໄປໄວ້ nginx
sudo cp deploy/nginx-talatlao.conf /etc/nginx/sites-available/talatlao.conf
sudo ln -s /etc/nginx/sites-available/talatlao.conf /etc/nginx/sites-enabled/

# 2. ທົດສອບ config ແລະ reload
sudo nginx -t && sudo systemctl reload nginx
```


---

## ຂັ້ນຕອນທີ 5: Backup ທຸກຄືນ (ເຂົ້າລະຫັດ + ເກັບນອກ server)

Backup ມີ **ສະລິບໂອນເງິນ ແລະ ຮູບບັດປະຈຳຕົວເຈົ້າຂອງຮ້ານ (KYC)** ສະນັ້ນຕ້ອງເຂົ້າລະຫັດສະເໝີ.

1. ໃນ `.env` ໃສ່ `BACKUP_PASSPHRASE=` (ສ້າງດ້ວຍ `openssl rand -base64 32`) ແລະ **ເກັບໄວ້ໃນ password manager**.
   ຖ້າເສຍລະຫັດນີ້ ຈະເປີດ backup ບໍ່ໄດ້ອີກເລີຍ.
2. ເກັບສຳເນົານອກ server (ຖ້າ server ເສຍ, backup ທີ່ຢູ່ໃນ server ກໍເສຍນຳ):
   ```bash
   sudo apt install -y rclone
   rclone config            # ເພີ່ມ remote ຊື່ gdrive (Google Drive) ຕາມຂັ້ນຕອນໃນໜ້າຈໍ
   ```
   ແລ້ວໃສ່ `RCLONE_REMOTE=gdrive:talatlao-backups` ໃນ `.env`.
   ຖ້າບໍ່ໄດ້ໃສ່ `BACKUP_PASSPHRASE`, ສະຄຣິບຈະ **ບໍ່ຍອມ** ສົ່ງອອກນອກ server.
3. ທົດລອງແລ່ນເທື່ອທຳອິດ ແລ້ວຕັ້ງ cron:
   ```bash
   mkdir -p backups && sh deploy/backup.sh
   crontab -e
   # ທຸກຄືນ 03:15: backup
   15 3 * * * cd /root/talatlao && sh deploy/backup.sh >> backups/backup.log 2>&1
   # ທຸກວັນທີ 1 ເວລາ 04:30: ທົດລອງກູ້ backup ລ່າສຸດໃສ່ MySQL ຊົ່ວຄາວ (ບໍ່ແຕະຂໍ້ມູນຈິງ)
   30 4 1 * * cd /root/talatlao && sh deploy/verify-backup.sh >> backups/verify.log 2>&1
   # ທຸກ 5 ນາທີ: ເຝົ້າລະວັງ API
   */5 * * * * cd /root/talatlao && sh deploy/healthcheck.sh >> backups/health.log 2>&1
   ```

ກູ້ຄືນ (ແທນທີ່ຂໍ້ມູນປັດຈຸບັນທັງໝົດ, ຈະຖາມໃຫ້ພິມ YES ກ່ອນ):
```bash
sh deploy/restore.sh backups/db-2026-12-01_0315.sql.gz.enc backups/storage-2026-12-01_0315.tgz.enc
```
ຖ້າເອົາມາຈາກ Google Drive: `rclone copy gdrive:talatlao-backups/<ຊື່ໄຟລ໌> backups/` ກ່ອນ.

## ຂັ້ນຕອນທີ 6: ແຈ້ງເຕືອນເມື່ອລະບົບມີບັນຫາ

- **ຈາກພາຍນອກ (ສຳຄັນທີ່ສຸດ):** ສະໝັກ [UptimeRobot](https://uptimerobot.com) (ຟຣີ) → New monitor → ປະເພດ
  **Keyword**, URL `https://talatlao.leetrading.cc/api/health`, keyword `"status":"ok"`, ທຸກ 5 ນາທີ.
  ຕັ້ງໃຫ້ແຈ້ງເຕືອນທາງອີເມວ ຫຼື ແອັບໃນມືຖື. ວິທີນີ້ຮູ້ໄດ້ເຖິງວ່າທັງ server ຈະດັບ.
- **ຢູ່ໃນ server:** `deploy/healthcheck.sh` (cron ຂ້າງເທິງ). ຖ້າ API ບໍ່ຕອບ 3 ຄັ້ງຕິດກັນ ຈະ restart ໃຫ້ເອງ.
  ມັນຈະເຕືອນເມື່ອ: ວຽກເບື້ອງຫຼັງລົ້ມ, disk ໃກ້ເຕັມ (ຕ່ຳກວ່າ 10%), ຫຼື ບໍ່ມີ backup ສຳເລັດເກີນ 1 ມື້.
  ຖ້າຢາກໃຫ້ເຕືອນເຂົ້າ Telegram, ໃສ່ `TELEGRAM_BOT_TOKEN` ແລະ `TELEGRAM_CHAT_ID` ໃນ `.env`.
- ຂໍ້ຜິດພາດຂອງລະບົບຍັງສົ່ງເຂົ້າ **ຜູ້ໃຊ້ → ບັນທຶກຂໍ້ຜິດພາດ** ຄືເກົ່າ (ແລະ ອີເມວ ຖ້າຕັ້ງ `ALERT_EMAIL`).

`/api/health` ຕອບ: `ok` = ປົກກະຕິ, `degraded` = ໃຊ້ໄດ້ ແຕ່ວຽກເບື້ອງຫຼັງລົ້ມ ຫຼື disk ໃກ້ເຕັມ, HTTP 503 = ຖານຂໍ້ມູນລົ້ມ.

## ເມື່ອຍ້າຍໄປ server ຂອງຕົນເອງ (ໃຊ້ຈິງ)

ໃຊ້ `docker-compose.yml` (ມີ MySQL ຂອງຕົນເອງ). ຊື່ container ແລະ volume ຄືກັບຕອນທົດລອງ ສະນັ້ນຍ້າຍງ່າຍ:

1. ເທິງ VPS ເກົ່າ: `sh deploy/backup.sh` (ໄດ້ `db-*.enc` ແລະ `storage-*.enc`).
2. ເທິງ server ໃໝ່: clone code, ສ້າງ `.env` ຈາກ `deploy/talatlao.env.example`
   ໃຊ້ `DB_MODE=compose`, ໃສ່ `DB_PASSWORD`, `DB_ROOT_PASSWORD`, ແລະ **ໃຊ້ `JWT_SECRET`, `DATA_ENCRYPTION_KEY`,
   `BACKUP_PASSPHRASE` ອັນດຽວກັບເກົ່າ** (ຖ້າ `DATA_ENCRYPTION_KEY` ປ່ຽນ, 2FA ຂອງທຸກຄົນຈະໃຊ້ບໍ່ໄດ້).
3. `docker compose up -d --build` → copy ໄຟລ໌ backup ມາ → `sh deploy/restore.sh <db> <storage>`.
4. ຊີ້ DNS ໄປ IP ໃໝ່, ຕັ້ງ nginx + certbot, ຕັ້ງ cron ຂອງຂັ້ນຕອນທີ 5.
5. ກວດ: ເຂົ້າລະບົບ, ເປີດຮູບສິນຄ້າ, ເປີດສະລິບ ແລະ ຮູບ KYC ຈາກຫຼັງຮ້ານ.

## ສິ່ງທີ່ຍັງບໍ່ໄດ້ເຮັດໂດຍເຈດຕະນາ (ແລະ ຄວນເຮັດເມື່ອໃດ)

| ສິ່ງ | ເປັນຫຍັງຍັງບໍ່ເຮັດ | ເຮັດເມື່ອ |
|---|---|---|
| Redis | ກິນ RAM, VPS ທົດລອງໃຊ້ຮ່ວມກັບລະບົບອື່ນ. API ແລ່ນ 1 container ຢູ່ແລ້ວ ຈຶ່ງບໍ່ຈຳເປັນ | ເມື່ອຕ້ອງແລ່ນ API ຫຼາຍກວ່າ 1 container (rate-limit, ປະຫວັດແຊັດ AI) |
| BullMQ (queue) | ຕ້ອງໃຊ້ Redis. ດຽວນີ້ວຽກເບື້ອງຫຼັງບໍ່ແລ່ນຊ້ຳແລ້ວ (ຈອງສິດໃນຖານຂໍ້ມູນ) ແລະ ອີເມວລອງສົ່ງໃໝ່ເອງແລ້ວ | ເມື່ອມີວຽກໜັກ ຫຼື ຫຼາຍ (ອີເມວຫຼາຍພັນສະບັບ/ມື້) |
| Meilisearch | ກິນ RAM ~300MB+. ການຄົ້ນຫາປັດຈຸບັນ (LIKE) ຫາພາສາລາວໄດ້ຖືກຕ້ອງ ເພາະພາສາລາວບໍ່ມີຍະຫວ່າງລະຫວ່າງຄຳ | ເມື່ອມີສິນຄ້າຫຼາຍພັນລາຍການ ຫຼື ຕ້ອງການໃຫ້ພິມຜິດກໍຍັງຫາເຈີ |
| Prometheus/Grafana | ໜັກເກີນໄປສຳລັບ VPS ນ້ອຍ. ໃຊ້ UptimeRobot + healthcheck ແທນ | ເມື່ອມີ server ຂອງຕົນເອງ ແລະ ມີຜູ້ໃຊ້ຫຼາຍ |

---

## 🎉 ສຳເລັດ!
ຕອນນີ້ທ່ານສາມາດເປີດເບິ່ງຜ່ານມືຖື ຫຼື ຄອມໄດ້ທີ່:
👉 **https://talatlao.leetrading.cc**
