# ຄູ່ມື Deploy TalatLao (ຕະຫຼາດລາວ) ເທິງ Server VPS

- **Server IP**: `157.85.104.120` (ReadyIDC VPS Linux)
- **Domain**: `talatlao.leetrading.cc`
- **Database**: ແບ່ງໃຊ້ຮ່ວມກັບ `rental-uat-db` (MySQL 9.0 ເທິງພອດ 3307) — **ປະຢັດ RAM ~700MB!**
- **Ports**:
  - Frontend Web (Nuxt 3): `127.0.0.1:6000`
  - Backend API (Express): `127.0.0.1:6001`
  - RAM Limit: 384 MB ຕໍ່ Container (ລວມໃຊ້ RAM ພຽງ ~350MB).

---

## ຂັ້ນຕອນທີ 1: ສ້າງຖານຂໍ້ມູນ `talatlao` ໃນ MySQL ເດີມ (Rental DB)

ເຂົ້າ SSH ໄປທີ່ Server:
```bash
ssh root@157.85.104.120
```

ແລ່ນຄຳສັ່ງນີ້ເພື່ອສ້າງຖານຂໍ້ມູນໃໝ່ (ໃຊ້ເວລາ 1 ວິນາທີ):
```bash
docker exec -i rental-uat-db mysql -uroot -pRentalUatRoot2026! -e "CREATE DATABASE IF NOT EXISTS talatlao CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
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

# 2. Build ແລະ ເປີດ Containers
docker compose -f docker-compose.shared.yml up -d --build

# 3. ກວດສອບສະຖານະ (ຕ້ອງຂຶ້ນ Up ທັງ 2 ໂຕ)
docker compose -f docker-compose.shared.yml ps
```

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

## 🎉 ສຳເລັດ!
ຕອນນີ້ທ່ານສາມາດເປີດເບິ່ງຜ່ານມືຖື ຫຼື ຄອມໄດ້ທີ່:
👉 **https://talatlao.leetrading.cc**
