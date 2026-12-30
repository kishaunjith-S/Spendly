-- People who registered before accounts existed get the Cash account that registration now
-- creates: ₹0, from today in their own time zone.
insert into accounts (id, user_id, name, type, currency, opening_balance, opening_date, default_cash,
                      version, created_at, updated_at)
select gen_random_uuid(), u.id, 'Cash', 'cash', 'INR', 0.00, (now() at time zone u.time_zone)::date, true,
       0, now(), now()
from users u
where not exists (select 1 from accounts a where a.user_id = u.id and a.default_cash);
