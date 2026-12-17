-- Media keys become { key, width, height } objects. Sizes start at 0 and are backfilled from
-- the stored files on startup (see backfillImageSizes).
UPDATE posts SET images = (
  SELECT json_group_array(json_object('key', value, 'width', 0, 'height', 0) ORDER BY key)
  FROM json_each(posts.images)
);
