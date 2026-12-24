select
    f.product_id,
    d.month_number,
    sum(f.quantity)    as units,
    sum(f.revenue)     as revenue,
    sum(f.profit)      as profit
from {{ ref('fct_sales') }} f
join {{ ref('dim_date') }} d on f.date_key = d.date_key
group by f.product_id, d.month_number
