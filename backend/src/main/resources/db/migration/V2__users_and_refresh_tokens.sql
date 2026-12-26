-- People who use Spendly. Email is citext, so capitals never create a second account.
create table users (
    id                uuid primary key,
    email             citext       not null unique,
    password_hash     text         not null,
    name              varchar(60)  not null,
    time_zone         varchar(64)  not null default 'Asia/Kolkata',
    email_verified_at timestamptz,
    created_at        timestamptz  not null,
    updated_at        timestamptz  not null
);

-- Long-lived login tokens, stored only as hashes. A family is one login on one device:
-- each refresh replaces the token, and reusing a replaced one ends the whole family.
create table refresh_tokens (
    id          uuid primary key,
    user_id     uuid        not null references users (id) on delete cascade,
    family_id   uuid        not null,
    token_hash  varchar(64) not null unique,
    expires_at  timestamptz not null,
    used_at     timestamptz,
    revoked_at  timestamptz,
    created_at  timestamptz not null
);

create index refresh_tokens_family on refresh_tokens (family_id);
create index refresh_tokens_user on refresh_tokens (user_id);
