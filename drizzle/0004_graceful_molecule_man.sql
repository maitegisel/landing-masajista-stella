CREATE TABLE `services` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`price_cents` integer NOT NULL,
	`duration_minutes` integer NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer
);
--> statement-breakpoint
CREATE INDEX `services_deleted_active_idx` ON `services` (`deleted_at`,`is_active`,`sort_order`);--> statement-breakpoint
ALTER TABLE `bookings` ADD `service_id` text;--> statement-breakpoint
ALTER TABLE `bookings` ADD `service_name` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `bookings` ADD `service_price_cents` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `bookings` ADD `service_min` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
INSERT OR IGNORE INTO `services` (`id`,`name`,`description`,`price_cents`,`duration_minutes`,`is_active`,`sort_order`,`created_at`,`updated_at`) VALUES
('svc-0','Masaje tailandés','',2200,45,1,0,unixepoch()*1000,unixepoch()*1000),
('svc-1','Masajes estéticos','',1500,30,1,1,unixepoch()*1000,unixepoch()*1000),
('svc-2','Drenaje linfático corporal','',3500,60,1,2,unixepoch()*1000,unixepoch()*1000),
('svc-3','Masajes holísticos','',6500,90,1,3,unixepoch()*1000,unixepoch()*1000),
('svc-4','Masajes descontracturantes y sedativos','',3000,45,1,4,unixepoch()*1000,unixepoch()*1000),
('svc-5','Reflexología podal','',2500,30,1,5,unixepoch()*1000,unixepoch()*1000);
--> statement-breakpoint
UPDATE `bookings` SET `service_id` = 'svc-' || `service`,
 `service_name` = CASE `service` WHEN 0 THEN 'Masaje tailandés' WHEN 1 THEN 'Masajes estéticos' WHEN 2 THEN 'Drenaje linfático corporal' WHEN 3 THEN 'Masajes holísticos' WHEN 4 THEN 'Masajes descontracturantes y sedativos' ELSE 'Reflexología podal' END,
 `service_price_cents` = CASE `service` WHEN 0 THEN 2200 WHEN 1 THEN 1500 WHEN 2 THEN 3500 WHEN 3 THEN 6500 WHEN 4 THEN 3000 ELSE 2500 END,
 `service_min` = CASE `service` WHEN 0 THEN 45 WHEN 1 THEN 30 WHEN 2 THEN 60 WHEN 3 THEN 90 WHEN 4 THEN 45 ELSE 30 END
WHERE `service_name` = '';
