# ຄູ່ມື Deploy — Super E-commerce

ຮ້ານແລ່ນດ້ວຍ Docker 3 ຕົວ (MySQL, API, ໜ້າເວັບ) ຢູ່ຫຼັງ nginx ຂອງ server ທີ່ໃຫ້ HTTPS.

```
ອິນເຕີເນັດ ──HTTPS──▶ nginx (server)
                        ├─ /api/, /uploads/ ─▶ 127.0.0.1:4000  backend  ─▶ db (MySQL 8.4)
                        └─ /                ─▶ 127.0.0.1:3000  frontend
```

ທຸກ port ຟັງສະເພາະ `127.0.0.1` — ຈາກພາຍນອກເຂົ້າໄດ້ຜ່ານ nginx ເທົ່ານັ້ນ.

## ຕ້ອງມີກ່ອນ

- VPS Linux (Ubuntu 22.04+), RAM 2 GB ຂຶ້ນໄປ
- Docker + Docker Compose v2, nginx, certbot
- Domain ທີ່ຊີ້ (A record) ມາ IP ຂອງ server ແລ້ວ

## ຕິດຕັ້ງຄັ້ງທຳອິດ

```bash
# 1. ເອົາໂຄດມາໄວ້ server
sudo mkdir -p /opt/super-ecommerce && sudo chown $USER /opt/super-ecommerce
git clone <repo> /opt/super-ecommerce && cd /opt/super-ecommerce

# 2. ຕັ້ງຄ່າ — ໃສ່ທຸກຄ່າໃນ .env (ລະຫັດຜ່ານໃຊ້ openssl rand ສ້າງ)
cp .env.example .env
nano .env

# 3. Build ແລະ ເປີດ (ຄັ້ງທຳອິດໃຊ້ເວລາຫຼາຍນາທີ)
docker compose up -d --build
docker compose ps            # ທຸກຕົວຕ້ອງເປັນ running / healthy
curl -s http://127.0.0.1:4000/api/health

# 3b. ກວດ .env (ບໍ່ພິມຄ່າລັບອອກມາ): ✖ = ຕ້ອງແກ້ກ່ອນເປີດ, ⚠ = ຟີເຈີທີ່ຍັງປິດຢູ່
docker compose run --rm -v "$PWD/.env:/tmp/.env:ro" backend node dist/prisma/check-env.js /tmp/.env

# 4. nginx + HTTPS — ແກ້ shop.example.com ໃນໄຟລ໌ກ່ອນ
sudo cp deploy/nginx.conf /etc/nginx/sites-available/super-ecommerce
sudo ln -s /etc/nginx/sites-available/super-ecommerce /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d shop.example.com
```

ເມື່ອ backend ເລີ່ມ, ມັນຈະເຮັດເອງທຸກຄັ້ງ (ເຮັດຊ້ຳກໍບໍ່ເປັນຫຍັງ):
`prisma/migrate-safe.ts` → `prisma migrate deploy` (ອັບເດດໂຄງສ້າງຖານຂໍ້ມູນ, ບໍ່ໃຊ້ db push) → ສ້າງ admin ຄົນທຳອິດຈາກ `.env`
(ສະເພາະຕອນຍັງບໍ່ມີ admin) → ຄ່າສົ່ງເລີ່ມຕົ້ນ → ລາຍຊື່ແຂວງ/ເມືອງຂອງລາວ.

## ຫຼັງເປີດຄັ້ງທຳອິດ

ເຂົ້າສູ່ລະບົບເປັນ admin ແລ້ວເປີດ **ການຕັ້ງຄ່າ → ກວດຄວາມພ້ອມ**: ໜ້ານີ້ບອກວ່າຍັງຂາດຫຍັງ
(ສິນຄ້າ, ບັນຊີທະນາຄານ, ເບີ WhatsApp, https, ໂລໂກ້, ໜ້ານະໂຍບາຍ, ອີເມວ, push, Google) ແລະ ມີປຸ່ມໄປຕັ້ງຄ່າ.
ລາຍການ "ຈຳເປັນ" ຕ້ອງເປັນສີຂຽວໝົດກ່ອນເປີດຮ້ານໃຫ້ລູກຄ້າ.

1. ເຂົ້າ `https://<domain>/login` ດ້ວຍ `ADMIN_USERNAME` / `ADMIN_PASSWORD`
2. **ປ່ຽນລະຫັດຜ່ານ admin** (ເມນູບັນຊີ → ປ່ຽນລະຫັດຜ່ານ)
3. ຕັ້ງຄ່າ → **ຊ່ອງທາງຊຳລະເງິນ**: ໃສ່ເລກບັນຊີ ແລະ ຮູບ QR (ເຊັ່ນ BCEL OnePay)
4. ຕັ້ງຄ່າ → **ຄ່າສົ່ງ**: ກວດລາຄາແຕ່ລະຂົນສົ່ງ (ອານຸສິດ, HAL, ມີໄຊ — ເປັນກີບ)
5. ສ້າງບັນຊີພະນັກງານ ແລະ ທີມແພັກ (ຕັ້ງຄ່າ → ພະນັກງານ)
6. ເພີ່ມໝວດໝູ່ ແລະ ສິນຄ້າ, ແລ້ວຮັບສິນຄ້າເຂົ້າເພື່ອໃຫ້ມີສະຕັອກ ແລະ ຕົ້ນທຶນ

## Backup ທຸກຄືນ

> stack ນີ້ (`docker-compose.yml`, MySQL ຂອງຕົນເອງ) ໃຫ້ໃສ່ `DB_MODE=compose` ໃນ `.env`. ການເຂົ້າລະຫັດ, ການເກັບນອກ server,
> ການທົດລອງກູ້ຄືນ ແລະ ການແຈ້ງເຕືອນ: ເບິ່ງ [deploy/DEPLOY_TALATLAO.md](deploy/DEPLOY_TALATLAO.md) ຂັ້ນຕອນທີ 5–6.

`deploy/backup.sh` ເກັບຖານຂໍ້ມູນ (`db-*.sql.gz`) ແລະ ໄຟລ໌ສະລິບ/ຮູບສິນຄ້າ
(`storage-*.tgz`) ໃນ `backups/`, ເກັບໄວ້ 14 ວັນ.

```bash
crontab -e
# ທຸກມື້ 03:15
15 3 * * * cd /opt/super-ecommerce && sh deploy/backup.sh >> backups/backup.log 2>&1
```

**ຄວນ copy ໂຟນເດີ `backups/` ອອກໄປໄວ້ນອກ server ນຳ** (ເຊັ່ນ rclone ໄປ Google Drive) —
ຖ້າ server ເສຍ backup ທີ່ຢູ່ໃນ server ກໍເສຍນຳ.

ກູ້ຄືນ (ແທນທີ່ຂໍ້ມູນປັດຈຸບັນທັງໝົດ):

```bash
sh deploy/restore.sh backups/db-2026-10-29_0315.sql.gz backups/storage-2026-10-29_0315.tgz
```

## ອັບເດດເວີຊັນໃໝ່

```bash
cd /opt/super-ecommerce
sh deploy/backup.sh          # backup ກ່ອນສະເໝີ
git pull
docker compose up -d --build # migration ໃໝ່ແລ່ນເອງຕອນ backend ເລີ່ມ
docker compose logs -f backend
```

## ເມື່ອປ່ຽນໂຄງສ້າງຖານຂໍ້ມູນ (ສຳລັບ developer)

ຢ່າໃຊ້ `prisma db push` ກັບ production ອີກ. ແກ້ `backend/prisma/schema.prisma` ແລ້ວ:

```bash
cd backend
npm run db:migrate:dev -- --name ອະທິບາຍສັ້ນໆ   # ສ້າງໄຟລ໌ migration + ໃຊ້ກັບ dev DB
git add prisma/migrations && git commit
```

Production ຈະແລ່ນ migration ນັ້ນເອງຕອນ deploy ຄັ້ງຕໍ່ໄປ.

## ແຈ້ງເຕືອນເຂົ້າມືຖື ແລະ ອັບເດດສົດ

- **ອັບເດດສົດ** (ບິນປ່ຽນ → ໜ້າຫຼັງບ້ານ ແລະ ໜ້າບິນຂອງລູກຄ້າປ່ຽນເອງ) ໃຊ້ `/api/live` ເຊິ່ງ
  `deploy/nginx.conf` ຕັ້ງໃຫ້ແລ້ວ (`proxy_buffering off`). ແລ່ນ backend **1 ຕົວ** ເທົ່ານັ້ນ.
- **ແຈ້ງເຕືອນເຂົ້າມືຖື (Web Push)** ຕ້ອງມີ HTTPS ແລະ ກະແຈ VAPID ໃນ `.env`. ສ້າງ **ຄັ້ງດຽວ**
  ແລ້ວຢ່າປ່ຽນ (ປ່ຽນແລ້ວມືຖືທີ່ເປີດໄວ້ຈະບໍ່ໄດ້ຮັບອີກ):

```bash
docker compose run --rm backend npx web-push generate-vapid-keys
# ເອົາ Public Key / Private Key ໃສ່ VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY,
# VAPID_SUBJECT=mailto:<ອີເມວເຈົ້າຂອງຮ້ານ> ແລ້ວ:
docker compose up -d backend
```

- iPhone ຮັບແຈ້ງເຕືອນໄດ້ສະເພາະເມື່ອລູກຄ້າ "ເພີ່ມໃສ່ໜ້າຈໍຫຼັກ" ແລ້ວເປີດຈາກໄອຄອນ (iOS 16.4+);
  Android ແລະ ຄອມໃຊ້ໄດ້ທັນທີ.

## ກວດບັນຫາ

| ອາການ | ກວດ |
|---|---|
| ໜ້າເວັບບໍ່ຂຶ້ນ | `docker compose ps`, `docker compose logs frontend` |
| ເຂົ້າລະບົບບໍ່ໄດ້ / API error | `docker compose logs backend`, `curl 127.0.0.1:4000/api/health` |
| ອັບໂຫຼດສະລິບບໍ່ໄດ້ (413) | `client_max_body_size` ໃນ nginx |
| Refresh ໜ້າແລ້ວຫຼຸດອອກຈາກລະບົບ | frontend ຕ້ອງມີ `NUXT_API_BASE_URL_SERVER=http://backend:4000/api` (ມີໃນ `docker-compose.yml` ແລ້ວ) |
| ໜ້າບິນບໍ່ອັບເດດເອງ (ຕ້ອງກົດ F5) | nginx ຕ້ອງມີ `location /api/live` ຈາກ `deploy/nginx.conf` |
| ປຸ່ມ "ເປີດແຈ້ງເຕືອນ" ບໍ່ຂຶ້ນ | ໃສ່ `VAPID_*` ໃນ `.env` ແລ້ວ, ແລະ ເປີດເວັບຜ່ານ HTTPS |
| IP ໃນປະຫວັດການໃຊ້ງານເປັນ 127.0.0.1 | nginx ຕ້ອງສົ່ງ `X-Forwarded-For` (ມີໃນ `deploy/nginx.conf` ແລ້ວ) |

## ຄວາມປອດໄພ

- `.env` ມີລະຫັດຜ່ານທັງໝົດ — `chmod 600 .env`, ຢ່າ commit
- ສະລິບເກັບໃນ volume `storage` ແບບສ່ວນຕົວ, ເປີດເບິ່ງໄດ້ສະເພາະພະນັກງານ ແລະ ເຈົ້າຂອງອໍເດີ
- ຕັ້ງ firewall ໃຫ້ເປີດສະເພາະ 22, 80, 443: `sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full' && sudo ufw enable`
