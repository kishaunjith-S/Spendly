-- 6-digit codes for confirming an email and resetting a password. Stored only as hashes,
-- they last 15 minutes, work once, and stop working after 5 wrong tries.
create table one_time_codes (
    id          uuid primary key,
    user_id     uuid        not null references users (id) on delete cascade,
    purpose     varchar(20) not null check (purpose in ('verify_email', 'reset_password')),
    code_hash   varchar(64) not null,
    expires_at  timestamptz not null,
    attempts    integer     not null default 0,
    used_at     timestamptz,
    created_at  timestamptz not null
);

create index one_time_codes_user on one_time_codes (user_id, purpose);
