-- =====================================================================
-- EYVORA — demo curation (NON-DESTRUCTIVE)
--
-- The imported catalogue ships with is_featured = 0 for every product, so
-- the storefront hero and the "Featured picks" band render placeholders.
-- This script marks eight existing, try-on-ready frames as featured. It
-- does not change names, images, prices, stock or categories, and it is
-- safe to re-run.
--
-- Ordering matters: /api/products/featured sorts by updated_at DESC, so
-- the timestamps are staggered to keep the hero frame stable.
--
-- Run with:
--   mysql ... eyvora -e "source db/seed-featured-demo.sql"
-- =====================================================================

UPDATE `products`
SET `is_featured` = 1
WHERE `pid` IN (5, 12, 23, 45, 57, 84, 94, 100);

UPDATE `products`
SET `updated_at` = DATE_SUB(NOW(), INTERVAL
    CASE `pid`
        WHEN 5   THEN 0
        WHEN 12  THEN 1
        WHEN 23  THEN 2
        WHEN 45  THEN 3
        WHEN 57  THEN 4
        WHEN 84  THEN 5
        WHEN 94  THEN 6
        ELSE 7
    END MINUTE)
WHERE `pid` IN (5, 12, 23, 45, 57, 84, 94, 100);

-- Verification:
-- SELECT pid, name, updated_at FROM products WHERE is_featured = 1
--   ORDER BY updated_at DESC;
