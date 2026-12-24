with days as (
    select
        order_date,
        count(distinct order_id)       as orders,
        count(distinct customer_id)    as customers,
        sum(quantity)                  as units,
        sum(revenue)                   as revenue,
        sum(profit)                    as profit
    from {{ ref('fct_sales') }}
    group by order_date
)

select
    days.*,
    d.month_number,
    d.day_name,
    d.day_of_week,
    d.is_weekend,
    round(100.0 * days.profit / days.revenue, 2)    as margin_pct,
    round(avg(days.revenue) over (order by days.order_date rows between 6 preceding and current row), 2) as revenue_7_day_average,
    sum(days.revenue) over (order by days.order_date rows between unbounded preceding and current row) as revenue_so_far
from days
join {{ ref('dim_date') }} d on days.order_date = d.date_actual
