-- What money is spent on or earned from. Each person has their own copy, so they can rename
-- or archive any of them without affecting anyone else.
create table categories (
    id           uuid         primary key,
    user_id      uuid         not null references users (id) on delete cascade,
    kind         varchar(10)  not null check (kind in ('expense', 'income')),
    name         varchar(30)  not null,
    icon         varchar(30)  not null,
    colour       varchar(10)  not null check (colour in ('blue', 'green', 'amber', 'coral', 'violet', 'teal')),
    position     int          not null,
    -- The two "Other" categories: never archived, so quick add always has somewhere to go.
    fallback     boolean      not null default false,
    archived_at  timestamptz,
    version      bigint       not null default 0,
    created_at   timestamptz  not null,
    updated_at   timestamptz  not null,
    -- Lets transactions reference a category together with its owner.
    unique (user_id, id)
);

create unique index categories_open_name on categories (user_id, kind, lower(name)) where archived_at is null;

-- The one list of default categories (Phase 1 design, section 4), used at registration and below.
create function copy_default_categories(p_user uuid) returns void language sql as $$
    insert into categories (id, user_id, kind, name, icon, colour, position, fallback, created_at, updated_at)
    select gen_random_uuid(), p_user, d.kind, d.name, d.icon,
           (array['blue', 'green', 'amber', 'coral', 'violet', 'teal'])[((d.position - 1) % 6) + 1],
           d.position, d.name = 'Other', now(), now()
    from (values
        ('expense', 'Food', 'food', 1), ('expense', 'Groceries', 'groceries', 2),
        ('expense', 'Transport', 'transport', 3), ('expense', 'Fuel', 'fuel', 4),
        ('expense', 'Shopping', 'shopping', 5), ('expense', 'Entertainment', 'entertainment', 6),
        ('expense', 'Health', 'health', 7), ('expense', 'Education', 'education', 8),
        ('expense', 'Rent', 'home', 9), ('expense', 'Bills', 'bills', 10),
        ('expense', 'Travel', 'travel', 11), ('expense', 'Subscriptions', 'subscriptions', 12),
        ('expense', 'Personal Care', 'personal-care', 13), ('expense', 'Investments', 'investments', 14),
        ('expense', 'Other', 'more', 15),
        ('income', 'Salary', 'salary', 1), ('income', 'Freelancing', 'freelancing', 2),
        ('income', 'Business', 'business', 3), ('income', 'Interest', 'interest', 4),
        ('income', 'Investments', 'investments', 5), ('income', 'Gifts', 'gifts', 6),
        ('income', 'Other', 'more', 7)
    ) as d (kind, name, icon, position);
$$;

-- People who registered before categories existed get the defaults now.
select copy_default_categories(id) from users;
