-- AlterTable
ALTER TABLE `products` ADD COLUMN `color_en` VARCHAR(50) NULL;


-- Older products: English colour from the list in domain/colors.ts
UPDATE `products` SET `color_en` = CASE TRIM(`color`)
  WHEN 'ຂາວ' THEN 'White'
  WHEN 'ດຳ' THEN 'Black'
  WHEN 'ເທົາ' THEN 'Grey'
  WHEN 'ເທົາອ່ອນ' THEN 'Light grey'
  WHEN 'ເທົາເຂັ້ມ' THEN 'Dark grey'
  WHEN 'ຟ້າ' THEN 'Blue'
  WHEN 'ຟ້າອ່ອນ' THEN 'Light blue'
  WHEN 'ຟ້າເຂັ້ມ' THEN 'Dark blue'
  WHEN 'ນ້ຳເງິນ' THEN 'Blue'
  WHEN 'ກົມທ່າ' THEN 'Navy'
  WHEN 'ແດງ' THEN 'Red'
  WHEN 'ເລືອດໝູ' THEN 'Maroon'
  WHEN 'ບົວ' THEN 'Pink'
  WHEN 'ຊົມພູ' THEN 'Pink'
  WHEN 'ມ່ວງ' THEN 'Purple'
  WHEN 'ເຫຼືອງ' THEN 'Yellow'
  WHEN 'ສົ້ມ' THEN 'Orange'
  WHEN 'ຂຽວ' THEN 'Green'
  WHEN 'ຂຽວອ່ອນ' THEN 'Light green'
  WHEN 'ຂຽວເຂັ້ມ' THEN 'Dark green'
  WHEN 'ຂຽວທະຫານ' THEN 'Army green'
  WHEN 'ເບຈ' THEN 'Beige'
  WHEN 'ຄີມ' THEN 'Cream'
  WHEN 'ກາກີ' THEN 'Khaki'
  WHEN 'ນ້ຳຕານ' THEN 'Brown'
  WHEN 'ຄຳ' THEN 'Gold'
  WHEN 'ເງິນ' THEN 'Silver'
  WHEN 'ໃສ' THEN 'Clear'
  WHEN 'ລາຍ' THEN 'Patterned'
END
WHERE `color_en` IS NULL AND `color` IS NOT NULL;
