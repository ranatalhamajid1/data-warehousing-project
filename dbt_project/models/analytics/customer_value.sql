-- Scores run from 1 to 5, and 5 is always the good end: bought most recently, most often, for the most money.
with orders as (
    select customer_id, order_id, order_date, sum(revenue) as revenue, sum(profit) as profit
    from {{ ref('fct_sales') }}
    group by customer_id, order_id, order_date
),

customers as (
    select
        customer_id,
        count(*)           as orders,
        sum(revenue)       as revenue,
        sum(profit)        as profit,
        min(order_date)    as first_order_date,
        max(order_date)    as last_order_date,
        {{ dbt.datediff('max(order_date)', last_day(), 'day') }} as days_since_order
    from orders
    group by customer_id
),

scored as (
    select
        *,
        round(revenue / orders, 2) as average_order,
        -- customer_id settles ties, so every build gives the same scores.
        ntile(5) over (order by days_since_order desc, customer_id)    as recency,
        ntile(5) over (order by orders, revenue, customer_id)          as frequency,
        ntile(5) over (order by revenue, customer_id)                  as money
    from customers
)

select
    s.*,
    c.full_name,
    c.city,
    c.country,
    case
        when recency >= 4 and frequency >= 4 then 'Regulars'
        when recency >= 4 and frequency <= 2 then 'New faces'
        when recency <= 2 and frequency >= 4 then 'Regulars we are losing'
        when recency <= 2 and frequency <= 2 then 'Gone'
        else 'Now and then'
    end                                           as segment,
    rank() over (order by s.revenue desc)         as revenue_rank
from scored s
join {{ ref('dim_customer') }} c on s.customer_id = c.customer_id
