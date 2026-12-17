ALTER TABLE `posts` ADD `share_token` text;--> statement-breakpoint
CREATE UNIQUE INDEX `posts_share_token_unique` ON `posts` (`share_token`);