with orders as (
    select
        customer_id,
        min(order_date)    as first_order_date,
        max(order_date)    as last_order_date,
        count(*)           as orders
    from {{ ref('stg_orders') }}
    group by customer_id
)

select
    {{ dbt_utils.generate_surrogate_key(['c.customer_id']) }} as customer_key,
    c.customer_id,
    c.full_name,
    c.gender,
    c.city,
    c.country,
    c.registration_date,
    o.first_order_date,
    o.last_order_date,
    coalesce(o.orders, 0) as orders,
    case
        when o.last_order_date is null then 'Never ordered'
        when o.last_order_date >= {{ dbt.dateadd('day', -90, last_day()) }} then 'Active'
        when o.last_order_date >= {{ dbt.dateadd('day', -180, last_day()) }} then 'Slowing'
        else 'Gone quiet'
    end as activity
from {{ ref('stg_customers') }} c
left join orders o on c.customer_id = o.customer_id
