CREATE TABLE `request_windows` (
	`bucket` text PRIMARY KEY NOT NULL,
	`expires` integer NOT NULL,
	`hits` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `window_expiry` ON `request_windows` (`expires`);