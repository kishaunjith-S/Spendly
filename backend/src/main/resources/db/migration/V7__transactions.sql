-- Income, expenses and transfers (Phase 1 money rules). The amount is always positive here;
-- the sign lives on each account entry.
create table transactions (
    id              uuid           primary key, -- created on the phone, so a retry can't make a second copy
    user_id         uuid           not null references users (id) on delete cascade,
    type            varchar(10)    not null check (type in ('expense', 'income', 'transfer')),
    amount          numeric(19, 2) not null check (amount > 0),
    category_id     uuid,
    occurred_at     timestamptz    not null,
    local_date      date           not null, -- the person's own date when it happened; reports use this
    time_zone       varchar(64)    not null,
    merchant        varchar(60),
    description     varchar(100),
    payment_method  varchar(12)
                    check (payment_method in ('upi', 'cash', 'debit_card', 'credit_card', 'neft', 'imps', 'rtgs', 'other')),
    notes           varchar(500),
    version         bigint         not null default 0,
    deleted_at      timestamptz,
    created_at      timestamptz    not null,
    updated_at      timestamptz    not null,
    unique (user_id, id),
    -- Both parts of the key, so a transaction can never use someone else's category.
    foreign key (user_id, category_id) references categories (user_id, id),
    check ((type = 'transfer') = (category_id is null))
);

create index transactions_by_day on transactions (user_id, local_date desc, occurred_at desc) where deleted_at is null;

-- What each transaction does to each account. Balances are summed from these, never stored.
create table account_entries (
    id              uuid           primary key,
    user_id         uuid           not null,
    transaction_id  uuid           not null,
    account_id      uuid           not null,
    amount          numeric(19, 2) not null check (amount <> 0),
    local_date      date           not null, -- copied from the transaction, so a balance needs no join
    unique (transaction_id, account_id),
    -- Both include the owner, so the database itself refuses a link to another person's account.
    foreign key (user_id, transaction_id) references transactions (user_id, id) on delete cascade,
    foreign key (user_id, account_id) references accounts (user_id, id) on delete cascade
);

create index account_entries_by_account on account_entries (account_id, local_date);
