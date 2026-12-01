ALTER TABLE `gto_editable_metric` ADD COLUMN `verdict` text
	CONSTRAINT "verdict_check" CHECK (`verdict` IN ('ЗОЛОТО', 'СЕРЕБРО', 'БРОНЗА', 'УЧАСТНИК'));
