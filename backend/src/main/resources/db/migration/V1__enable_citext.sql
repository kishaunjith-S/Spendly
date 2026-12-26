-- citext compares text without caring about capitals, so Meera@Example.com and
-- meera@example.com count as the same email when the users table arrives in Phase 5.
create extension if not exists citext;
