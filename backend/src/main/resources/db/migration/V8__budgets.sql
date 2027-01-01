-- Budgets (Phase 8a). Each row starts a budget, or stops one (no amount), from a month onwards.
-- A month's budget is the latest row at or before it, so later changes never rewrite the past.
-- No category means the overall monthly budget.
create table budgets (
    id           uuid           primary key,
    user_id      uuid           not null references users (id) on delete cascade,
    category_id  uuid,
    start_month  date           not null check (extract(day from start_month) = 1),
    amount       numeric(19, 2) check (amount is null or amount > 0),
    created_at   timestamptz    not null,
    -- The database itself refuses someone else's category.
    foreign key (user_id, category_id) references categories (user_id, id) on delete cascade,
    unique nulls not distinct (user_id, category_id, start_month)
);
