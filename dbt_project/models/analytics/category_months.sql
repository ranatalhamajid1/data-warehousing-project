with months as (
    select
        f.category,
        d.month_number,
        d.month_name,
        count(distinct f.order_id)    as orders,
        sum(f.quantity)               as units,
        sum(f.revenue)                as revenue,
        sum(f.profit)                 as profit
    from {{ ref('fct_sales') }} f
    join {{ ref('dim_date') }} d on f.date_key = d.date_key
    group by f.category, d.month_number, d.month_name
)

select
    *,
    round(100.0 * profit / revenue, 2) as margin_pct,
    round(100.0 * (revenue - lag(revenue) over (partition by category order by month_number))
        / lag(revenue) over (partition by category order by month_number), 1) as growth_pct
from months
