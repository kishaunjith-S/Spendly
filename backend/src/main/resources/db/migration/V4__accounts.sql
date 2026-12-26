-- The places money is kept: bank accounts, cash, cards and wallets.
-- Balance = opening_balance + entries from opening_date onwards (Phase 6 adds the entries).
create table accounts (
    id               uuid          primary key,
    user_id          uuid          not null references users (id) on delete cascade,
    name             varchar(40)   not null,
    type             varchar(20)   not null
                     check (type in ('cash', 'savings', 'current', 'credit_card', 'wallet', 'other')),
    currency         varchar(3)    not null default 'INR' check (currency = 'INR'),
    opening_balance  numeric(19, 2) not null,
    opening_date     date          not null,
    default_cash     boolean       not null default false,
    archived_at      timestamptz,
    version          bigint        not null default 0,
    created_at       timestamptz   not null,
    updated_at       timestamptz   not null,
    -- Lets Phase 6 entries reference an account together with its owner, so an entry can
    -- never point at someone else's account.
    unique (user_id, id)
);

-- Names are unique per person among open accounts, ignoring case.
create unique index accounts_open_name on accounts (user_id, lower(name)) where archived_at is null;

-- Each person has exactly one Cash account that quick add can always use.
create unique index accounts_one_default_cash on accounts (user_id) where default_cash;
