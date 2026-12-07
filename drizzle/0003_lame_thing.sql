CREATE TABLE `booking_slots` (
	`date` text NOT NULL,
	`slot_min` integer NOT NULL,
	`booking_id` text NOT NULL,
	PRIMARY KEY(`date`, `slot_min`),
	FOREIGN KEY (`booking_id`) REFERENCES `bookings`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `booking_slots_booking_idx` ON `booking_slots` (`booking_id`);--> statement-breakpoint
CREATE TABLE `bookings` (
	`id` text PRIMARY KEY NOT NULL,
	`service` integer NOT NULL,
	`date` text NOT NULL,
	`start_min` integer NOT NULL,
	`dur_min` integer NOT NULL,
	`name` text NOT NULL,
	`phone` text NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'Pendiente' NOT NULL,
	`lookup_code` text NOT NULL,
	`is_demo` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `bookings_date_start_idx` ON `bookings` (`date`,`start_min`);--> statement-breakpoint
CREATE INDEX `bookings_status_date_idx` ON `bookings` (`status`,`date`);--> statement-breakpoint
CREATE UNIQUE INDEX `bookings_active_phone_uq` ON `bookings` (`phone`) WHERE "bookings"."status" in ('Pendiente','Confirmada');