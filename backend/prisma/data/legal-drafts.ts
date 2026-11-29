// First drafts of the marketplace's policy pages. The seed saves them UNPUBLISHED and only when the page does
// not exist yet, so an edited page is never overwritten. The platform admin reads, adjusts and publishes them
// in /admin/settings/pages. They are drafts, not legal advice: have them checked before relying on them.

export interface LegalDraft {
  slug: string;
  title: string;
  titleEn: string;
  body: string;
  bodyEn: string;
}

export const LEGAL_DRAFTS: LegalDraft[] = [
  {
    slug: 'terms',
    title: 'ຂໍ້ກຳນົດການໃຊ້ງານ',
    titleEn: 'Terms of use',
    body: `1. ກ່ຽວກັບ ຕະຫຼາດລາວ
ຕະຫຼາດລາວ ເປັນຕະຫຼາດອອນລາຍທີ່ໃຫ້ຮ້ານຄ້າຫຼາຍຮ້ານເປີດຂາຍສິນຄ້າ. ການຊື້-ຂາຍແຕ່ລະບິນ ແມ່ນລະຫວ່າງລູກຄ້າ ແລະ ຮ້ານຄ້ານັ້ນໂດຍກົງ. ຕະຫຼາດລາວ ເປັນຜູ້ໃຫ້ບໍລິການລະບົບ, ບໍ່ແມ່ນຜູ້ຂາຍສິນຄ້າ.

2. ບັນຊີຜູ້ໃຊ້
- ຂໍ້ມູນທີ່ໃຊ້ສະໝັກຕ້ອງເປັນຄວາມຈິງ ແລະ ເປັນປັດຈຸບັນ.
- ທ່ານຮັບຜິດຊອບການຮັກສາລະຫັດຜ່ານຂອງທ່ານ. ແນະນຳໃຫ້ເປີດການຢືນຢັນ 2 ຂັ້ນຕອນ.
- ທ່ານລຶບບັນຊີຂອງທ່ານໄດ້ທຸກເວລາ ຢູ່ໜ້າ "ບັນຊີຂອງຂ້ອຍ".

3. ລາຄາ, ສະຕັອກ ແລະ ການສັ່ງຊື້
- ລາຄາ ແລະ ສະຕັອກ ຮ້ານເປັນຜູ້ກຳນົດ. ບິນຈະສົມບູນເມື່ອຮ້ານຢືນຢັນ.
- ຖ້າສັ່ງສິນຄ້າຈາກຫຼາຍຮ້ານ, ລະບົບຈະແຍກເປັນ 1 ບິນຕໍ່ 1 ຮ້ານ. ແຕ່ລະບິນຈ່າຍເງິນ ແລະ ຄ່າສົ່ງແຍກກັນ.

4. ການຈ່າຍເງິນ
- ລູກຄ້າໂອນເງິນເຂົ້າບັນຊີຂອງຮ້ານໂດຍກົງ ຫຼື ຈ່າຍເງິນປາຍທາງ (ຖ້າຮ້ານເປີດໃຫ້). ຕະຫຼາດລາວ ບໍ່ໄດ້ຮັບ ຫຼື ຖືເງິນຄ່າສິນຄ້າ.
- ກະລຸນາໂອນເຂົ້າບັນຊີທີ່ສະແດງໃນບິນເທົ່ານັ້ນ ແລະ ອັບໂຫຼດສະລິບໃນລະບົບ.

5. ການຍົກເລີກ, ຄືນສິນຄ້າ ແລະ ຂໍ້ຮ້ອງຮຽນ
- ເບິ່ງ "ການຄືນສິນຄ້າ ແລະ ຄືນເງິນ". ຖ້າມີບັນຫາກັບບິນ, ເປີດຂໍ້ຮ້ອງຮຽນໃນລະບົບ. ຖ້າຕົກລົງກັບຮ້ານບໍ່ໄດ້, ທີມງານ ຕະຫຼາດລາວ ຈະຊ່ວຍພິຈາລະນາ.

6. ສິ່ງທີ່ຫ້າມ
- ຂາຍ ຫຼື ຊື້ສິນຄ້າຜິດກົດໝາຍຂອງ ສປປ ລາວ, ສິນຄ້າປອມ ຫຼື ລະເມີດລິຂະສິດ.
- ໃຊ້ລະບົບເພື່ອຫຼອກລວງ, ສົ່ງສະລິບປອມ, ສ້າງບິນ ຫຼື ຣີວິວປອມ.
ບັນຊີ ຫຼື ສິນຄ້າທີ່ລະເມີດ ອາດຖືກລະງັບ ຫຼື ຖືກລຶບອອກ.

7. ການປ່ຽນແປງຂໍ້ກຳນົດ
ເຮົາອາດປັບປຸງຂໍ້ກຳນົດນີ້. ຖ້າມີການປ່ຽນແປງສຳຄັນ ຈະແຈ້ງໃຫ້ຮູ້ໃນເວັບໄຊ.

8. ຕິດຕໍ່
ເບິ່ງໜ້າ "ຕິດຕໍ່ເຮົາ".`,
    bodyEn: `1. About TalatLao
TalatLao is an online marketplace where many shops sell. Each bill is between the customer and that shop directly. TalatLao provides the platform and is not the seller.

2. Accounts
- Sign-up details must be true and up to date.
- You are responsible for keeping your password safe. We recommend turning on two-step sign-in.
- You can delete your account at any time under "My account".

3. Prices, stock and orders
- Shops set their prices and stock. A bill is final once the shop confirms it.
- An order from several shops becomes one bill per shop; each bill is paid and shipped separately.

4. Payment
- Customers transfer to the shop's own account, or pay on delivery where the shop offers it. TalatLao never receives or holds payment for goods.
- Only transfer to the account shown on your bill, and upload the slip in the system.

5. Cancellations, returns and complaints
- See "Returns and refunds". If something is wrong with a bill, open a complaint in the system; if you and the shop cannot agree, the TalatLao team will review it.

6. Not allowed
- Selling or buying goods that are illegal in the Lao PDR, counterfeit or infringing.
- Using the system to deceive: fake slips, fake orders or fake reviews.
Accounts or products that break these rules may be suspended or removed.

7. Changes
We may update these terms. Important changes will be announced on the site.

8. Contact
See "Contact us".`,
  },
  {
    slug: 'privacy',
    title: 'ນະໂຍບາຍຄວາມເປັນສ່ວນຕົວ',
    titleEn: 'Privacy policy',
    body: `1. ຂໍ້ມູນທີ່ເຮົາເກັບ
- ບັນຊີ: ຊື່ຜູ້ໃຊ້, ຊື່, ເບີໂທ, ອີເມວ (ຖ້າໃສ່), ລະຫັດຜ່ານ (ເກັບແບບເຂົ້າລະຫັດ, ບໍ່ມີໃຜອ່ານໄດ້).
- ການສັ່ງຊື້: ທີ່ຢູ່ຈັດສົ່ງ, ລາຍການສິນຄ້າ, ສະລິບການໂອນ.
- ຄວາມປອດໄພ: ປະຫວັດການເຂົ້າລະບົບ (ເວລາ, ອຸປະກອນ, IP) ເພື່ອກວດຫາການເຂົ້າໃຊ້ທີ່ຜິດປົກກະຕິ.
- ເຈົ້າຂອງຮ້ານ: ຮູບບັດປະຈຳຕົວ ຫຼື ໜັງສືຜ່ານແດນ ເພື່ອຢືນຢັນຕົວຕົນກ່ອນເປີດຮ້ານ.

2. ເຮົາໃຊ້ຂໍ້ມູນເຮັດຫຍັງ
- ເພື່ອສ້າງ ແລະ ຈັດສົ່ງບິນ, ແຈ້ງສະຖານະບິນ, ແລະ ໃຫ້ການຊ່ວຍເຫຼືອ.
- ເພື່ອປ້ອງກັນການສໍ້ໂກງ ແລະ ຮັກສາຄວາມປອດໄພຂອງບັນຊີ.
ເຮົາບໍ່ຂາຍຂໍ້ມູນຂອງທ່ານໃຫ້ໃຜ.

3. ໃຜເຫັນຂໍ້ມູນຂອງທ່ານ
- ຮ້ານທີ່ທ່ານສັ່ງຊື້ ເຫັນຊື່, ເບີໂທ ແລະ ທີ່ຢູ່ຈັດສົ່ງຂອງບິນນັ້ນ ເພື່ອສົ່ງສິນຄ້າ. ຮ້ານອື່ນບໍ່ເຫັນ.
- ບໍລິສັດຂົນສົ່ງ ໄດ້ຮັບຂໍ້ມູນທີ່ຈຳເປັນໃນການສົ່ງເຄື່ອງ.
- ຮູບບັດປະຈຳຕົວຂອງເຈົ້າຂອງຮ້ານ ເຫັນໄດ້ສະເພາະທີມງານກວດສອບ ຕະຫຼາດລາວ.

4. ການເກັບຮັກສາ
ຂໍ້ມູນເກັບໃນເຊີເວີທີ່ມີການສຳຮອງຂໍ້ມູນແບບເຂົ້າລະຫັດ. ບິນທີ່ສ້າງແລ້ວ ຮ້ານຕ້ອງເກັບໄວ້ເປັນຫຼັກຖານການຂາຍ.

5. ສິດຂອງທ່ານ
- ເບິ່ງ ແລະ ແກ້ໄຂຂໍ້ມູນຂອງທ່ານໄດ້ໃນໜ້າ "ບັນຊີຂອງຂ້ອຍ".
- ລຶບບັນຊີໄດ້ທຸກເວລາ: ຊື່, ເບີໂທ, ອີເມວ, ທີ່ຢູ່ທີ່ບັນທຶກໄວ້ ແລະ ລາຍການທີ່ມັກ ຈະຖືກລຶບ. ບິນທີ່ຜ່ານມາຍັງຢູ່ກັບຮ້ານ ແຕ່ບໍ່ເຊື່ອມກັບບັນຊີຂອງທ່ານອີກ.

6. Cookie
ເຮົາໃຊ້ cookie ທີ່ຈຳເປັນເພື່ອໃຫ້ທ່ານເຂົ້າລະບົບຄ້າງໄວ້ ແລະ ຈື່ພາສາທີ່ເລືອກ.

7. ຕິດຕໍ່
ຖ້າມີຄຳຖາມກ່ຽວກັບຂໍ້ມູນຂອງທ່ານ, ເບິ່ງໜ້າ "ຕິດຕໍ່ເຮົາ".`,
    bodyEn: `1. What we collect
- Account: username, name, phone, e-mail (if given), password (stored hashed; nobody can read it).
- Orders: delivery address, items, transfer slips.
- Security: sign-in history (time, device, IP) to spot unusual access.
- Shop owners: a photo of an ID card or passport to verify identity before the shop opens.

2. How we use it
- To create and deliver bills, send status updates and give support.
- To prevent fraud and keep accounts safe.
We never sell your data.

3. Who sees your data
- The shop you order from sees the name, phone and delivery address of that bill, to ship it. Other shops do not.
- Couriers receive what they need to deliver.
- Shop owners' ID photos are seen only by the TalatLao review team.

4. Storage
Data is kept on servers with encrypted backups. Shops must keep past bills as records of their sales.

5. Your rights
- See and edit your details under "My account".
- Delete your account at any time: your name, phone, e-mail, saved addresses and wishlist are removed. Past bills stay with the shops but are no longer linked to you.

6. Cookies
We use only the cookies needed to keep you signed in and remember your language.

7. Contact
Questions about your data: see "Contact us".`,
  },
  {
    slug: 'returns',
    title: 'ການຄືນສິນຄ້າ ແລະ ຄືນເງິນ',
    titleEn: 'Returns and refunds',
    body: `ແຕ່ລະຮ້ານກຳນົດເງື່ອນໄຂການຄືນສິນຄ້າຂອງຕົນເອງ. ຢ່າງໜ້ອຍ ລູກຄ້າມີສິດດັ່ງນີ້:

1. ໄດ້ຮັບສິນຄ້າບໍ່ຖືກຕ້ອງ ຫຼື ເສຍຫາຍ
- ແຈ້ງຮ້ານພາຍໃນ 7 ວັນ ຫຼັງໄດ້ຮັບເຄື່ອງ, ພ້ອມຮູບ ຫຼື ວິດີໂອຕອນແກະກ່ອງ.
- ຮ້ານຈະປ່ຽນສິນຄ້າໃໝ່ ຫຼື ຄືນເງິນ.

2. ຍົກເລີກບິນ
- ກ່ອນຮ້ານສົ່ງເຄື່ອງ: ຍົກເລີກໄດ້ໃນໜ້າບິນ. ຖ້າໂອນເງິນແລ້ວ, ຮ້ານຄືນເງິນເຂົ້າບັນຊີທີ່ທ່ານແຈ້ງ.
- ຫຼັງສົ່ງເຄື່ອງແລ້ວ: ໃຫ້ເປີດຂໍ້ຮ້ອງຮຽນໃນລະບົບ.

3. ການຄືນເງິນ
- ເງິນຄ່າສິນຄ້າຢູ່ກັບຮ້ານ, ຮ້ານຈຶ່ງເປັນຜູ້ຄືນເງິນໃຫ້ລູກຄ້າໂດຍກົງ.
- ຖ້າຮ້ານບໍ່ຕອບພາຍໃນ 3 ວັນ, ກົດ "ສົ່ງໃຫ້ທີມງານ" ໃນຂໍ້ຮ້ອງຮຽນ ແລ້ວທີມງານ ຕະຫຼາດລາວ ຈະຊ່ວຍປະສານ.

4. ສິນຄ້າທີ່ຄືນບໍ່ໄດ້
ສິນຄ້າທີ່ໃຊ້ແລ້ວ, ອາຫານ, ເຄື່ອງສຳອາງທີ່ເປີດແລ້ວ ແລະ ສິນຄ້າສັ່ງເຮັດພິເສດ, ຍົກເວັ້ນມີຂໍ້ບົກຜ່ອງມາຈາກຮ້ານ.`,
    bodyEn: `Each shop sets its own return terms. At the least, customers can count on the following:

1. Wrong or damaged goods
- Tell the shop within 7 days of delivery, with photos or an unboxing video.
- The shop replaces the item or refunds it.

2. Cancelling a bill
- Before the shop ships: cancel on the bill page. If you already paid, the shop refunds to the account you give.
- After shipping: open a complaint in the system.

3. Refunds
- The payment is with the shop, so the shop refunds the customer directly.
- If the shop does not answer within 3 days, press "Send to the team" on the complaint and the TalatLao team will step in.

4. Not returnable
Used goods, food, opened cosmetics and made-to-order items, unless the shop is at fault.`,
  },
  {
    slug: 'sellers',
    title: 'ເງື່ອນໄຂສຳລັບຮ້ານຄ້າ',
    titleEn: 'Terms for sellers',
    body: `1. ການເປີດຮ້ານ
- ເຈົ້າຂອງຮ້ານຕ້ອງຢືນຢັນຕົວຕົນ (ບັດປະຈຳຕົວ ຫຼື ໜັງສືຜ່ານແດນ) ກ່ອນທີມງານເປີດຮ້ານໃຫ້.
- ຮ້ານໃໝ່ທົດລອງໃຊ້ຟຣີ 3 ເດືອນ, ຫຼັງຈາກນັ້ນຕໍ່ package (1, 3, 6 ຫຼື 12 ເດືອນ). ຕະຫຼາດລາວ ບໍ່ເກັບຄ່ານາຍໜ້າຈາກຍອດຂາຍ.
- ເມື່ອ package ໝົດ: ຮ້ານຈະຖືກເຊື່ອງຈາກໜ້າຮ້ານ ແລະ ຮັບບິນໃໝ່ບໍ່ໄດ້, ແຕ່ຍັງເຂົ້າຫຼັງບ້ານເພື່ອຕໍ່ອາຍຸ ແລະ ຈັດການບິນເກົ່າໄດ້.

2. ສິນຄ້າ ແລະ ລາຄາ
- ຂໍ້ມູນ, ຮູບ, ລາຄາ ແລະ ສະຕັອກ ຕ້ອງຖືກຕ້ອງ ແລະ ເປັນປັດຈຸບັນ.
- ຫ້າມຂາຍສິນຄ້າຜິດກົດໝາຍ, ສິນຄ້າປອມ ຫຼື ລະເມີດລິຂະສິດ. ສິນຄ້າທີ່ຖືກລາຍງານ ແລະ ກວດແລ້ວວ່າຜິດ ຈະຖືກປິດ ແລະ ລົງຂາຍຄືນບໍ່ໄດ້.

3. ເງິນ ແລະ ບິນ
- ລູກຄ້າຈ່າຍເງິນເຂົ້າບັນຊີຂອງຮ້ານໂດຍກົງ. ຮ້ານຕ້ອງກວດສະລິບ ແລະ ຢືນຢັນບິນໃຫ້ໄວ.
- ຮ້ານເປັນຜູ້ຮັບຜິດຊອບການຄືນເງິນ ແລະ ການປ່ຽນສິນຄ້າໃຫ້ລູກຄ້າ.
- ຮ້ານຮັບຜິດຊອບພາສີອາກອນຈາກການຂາຍຂອງຕົນເອງ.

4. ລູກຄ້າ ແລະ ຂໍ້ຮ້ອງຮຽນ
- ຕອບແຊັດ ແລະ ຂໍ້ຮ້ອງຮຽນພາຍໃນ 3 ວັນ. ໃນກໍລະນີທີ່ຕົກລົງກັນບໍ່ໄດ້, ທີມງານ ຕະຫຼາດລາວ ເປັນຜູ້ຕັດສິນ.
- ໃຊ້ຂໍ້ມູນລູກຄ້າເພື່ອຈັດສົ່ງບິນເທົ່ານັ້ນ, ຫ້າມນຳໄປໃຊ້ເລື່ອງອື່ນ ຫຼື ແບ່ງປັນໃຫ້ຜູ້ອື່ນ.

5. ການລະງັບຮ້ານ
ຮ້ານທີ່ຫຼອກລວງລູກຄ້າ, ບໍ່ສົ່ງເຄື່ອງ, ຫຼື ມີຂໍ້ຮ້ອງຮຽນຮ້າຍແຮງຊ້ຳໆ ອາດຖືກລະງັບ.`,
    bodyEn: `1. Opening a shop
- The owner verifies their identity (ID card or passport) before the team opens the shop.
- New shops get a 3-month free trial, then renew a package (1, 3, 6 or 12 months). TalatLao takes no commission on sales.
- When the package ends, the shop is hidden from the shop front and takes no new bills, but its back office stays open to renew and handle earlier bills.

2. Products and prices
- Details, photos, prices and stock must be accurate and up to date.
- No illegal, counterfeit or infringing goods. A reported product confirmed as such is taken down and cannot be listed again.

3. Money and bills
- Customers pay into the shop's own account. Check slips and confirm bills promptly.
- The shop handles refunds and replacements for its customers.
- The shop is responsible for the taxes on its own sales.

4. Customers and complaints
- Answer chats and complaints within 3 days. If no agreement is reached, the TalatLao team decides.
- Use customer details only to deliver their bills; never for anything else or shared with others.

5. Suspension
Shops that deceive customers, do not ship, or have repeated serious complaints may be suspended.`,
  },
];
