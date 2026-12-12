CREATE TABLE `match_team_results` (
	`matchId` integer NOT NULL,
	`teamId` integer NOT NULL,
	`outcome` text NOT NULL,
	`mvpUserId` integer,
	`submittedBy` integer NOT NULL,
	`submittedAt` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL,
	CONSTRAINT `fk_match_team_results_matchId_matches_id_fk` FOREIGN KEY (`matchId`) REFERENCES `matches`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_match_team_results_teamId_teams_id_fk` FOREIGN KEY (`teamId`) REFERENCES `teams`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_match_team_results_mvpUserId_users_id_fk` FOREIGN KEY (`mvpUserId`) REFERENCES `users`(`id`) ON DELETE SET NULL,
	CONSTRAINT `fk_match_team_results_submittedBy_users_id_fk` FOREIGN KEY (`submittedBy`) REFERENCES `users`(`id`) ON DELETE CASCADE,
	CONSTRAINT `match_team_results_match_team_unique` UNIQUE(`matchId`,`teamId`)
);
--> statement-breakpoint
INSERT INTO `match_team_results` (`matchId`, `teamId`, `outcome`, `mvpUserId`, `submittedBy`)
SELECT
	m.`id`,
	m.`challengerId`,
	CASE
		WHEN m.`challengerScore` > m.`opponentScore` THEN 'Win'
		WHEN m.`challengerScore` < m.`opponentScore` THEN 'Loss'
		ELSE 'Draw'
	END,
	NULL,
	(
		SELECT tm.`userId`
		FROM `team_members` tm
		WHERE tm.`teamId` = m.`challengerId`
		ORDER BY CASE tm.`role` WHEN 'Captain' THEN 0 WHEN 'CoCaptain' THEN 1 ELSE 2 END
		LIMIT 1
	)
FROM `matches` m
WHERE m.`status` = 'Completed'
	AND (SELECT tm.`userId` FROM `team_members` tm WHERE tm.`teamId` = m.`challengerId` ORDER BY CASE tm.`role` WHEN 'Captain' THEN 0 WHEN 'CoCaptain' THEN 1 ELSE 2 END LIMIT 1) IS NOT NULL
UNION ALL
SELECT
	m.`id`,
	m.`opponentId`,
	CASE
		WHEN m.`opponentScore` > m.`challengerScore` THEN 'Win'
		WHEN m.`opponentScore` < m.`challengerScore` THEN 'Loss'
		ELSE 'Draw'
	END,
	NULL,
	(
		SELECT tm.`userId`
		FROM `team_members` tm
		WHERE tm.`teamId` = m.`opponentId`
		ORDER BY CASE tm.`role` WHEN 'Captain' THEN 0 WHEN 'CoCaptain' THEN 1 ELSE 2 END
		LIMIT 1
	)
FROM `matches` m
WHERE m.`status` = 'Completed'
	AND (SELECT tm.`userId` FROM `team_members` tm WHERE tm.`teamId` = m.`opponentId` ORDER BY CASE tm.`role` WHEN 'Captain' THEN 0 WHEN 'CoCaptain' THEN 1 ELSE 2 END LIMIT 1) IS NOT NULL;
--> statement-breakpoint
DROP VIEW `team_records`;--> statement-breakpoint
CREATE VIEW `team_records` AS 
  SELECT
    t.id AS teamId,
    COALESCE(SUM(r.outcome = 'Win'), 0) AS wins,
    COALESCE(SUM(r.outcome = 'Loss'), 0) AS losses,
    COALESCE(SUM(r.outcome = 'Draw'), 0) AS draws
  FROM teams t
  LEFT JOIN match_team_results r ON r.teamId = t.id
  GROUP BY t.id;;