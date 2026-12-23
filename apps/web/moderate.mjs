import Database from 'better-sqlite3';
import { rmSync } from 'node:fs';
import { join } from 'node:path';

const db = new Database(process.env.DATABASE_URL || 'data/nagi.db', { fileMustExist: true });
db.pragma('foreign_keys = ON');
const [, , action = 'list', id] = process.argv;
if (action === 'list') {
	console.table(
		db
			.prepare(
				`SELECT id, reason, datetime(created_at/1000,'unixepoch') AS received FROM reports ORDER BY created_at`
			)
			.all()
	);
} else {
	const report = db
		.prepare(
			`SELECT r.reason,r.target_id,r.post_id,u.username,u.name,u.bio,u.image,p.caption,p.location,p.images
		FROM reports r JOIN user u ON r.target_id=u.id LEFT JOIN posts p ON p.id=r.post_id WHERE r.id=?`
		)
		.get(id);
	if (!report) throw new Error('Report unavailable');
	const keys = report.post_id
		? JSON.parse(report.images).map((image) => image.key)
		: [report.image];
	const files = keys.filter((key) => /^[a-f0-9]{32}$/.test(key));
	const target = report.target_id;
	if (action === 'show') {
		console.log(JSON.stringify({ ...report, media: files.map((key) => `/media/${key}`) }, null, 2));
	} else if (action === 'dismiss') {
		db.prepare('DELETE FROM reports WHERE id=?').run(id);
	} else if (action === 'remove' && report.post_id) {
		db.prepare('DELETE FROM posts WHERE id=?').run(report.post_id);
		for (const key of files) {
			for (const suffix of ['.webp', '-thumb.webp'])
				rmSync(join(process.env.UPLOADS_DIR || 'data/uploads', key + suffix), { force: true });
		}
	} else if (action === 'suspend') {
		db.transaction(() => {
			db.prepare('UPDATE user SET suspended=1 WHERE id=?').run(target);
			db.prepare('DELETE FROM session WHERE user_id=?').run(target);
			db.prepare('DELETE FROM follows WHERE follower_id=? OR following_id=?').run(target, target);
			db.prepare('DELETE FROM likes WHERE user_id=?').run(target);
			db.prepare('DELETE FROM reports WHERE target_id=?').run(target);
		})();
	} else throw new Error('Use show, dismiss, remove (post only) or suspend with a report ID');
}
