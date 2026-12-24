with sold as (
    select
        product_id,
        count(distinct order_id)       as orders,
        count(distinct customer_id)    as customers,
        sum(quantity)                  as units,
        sum(revenue)                   as revenue,
        sum(profit)                    as profit,
        sum(discount)                  as discount
    from {{ ref('fct_sales') }}
    group by product_id
)

select
    p.product_id,
    p.product_name,
    p.category,
    p.price_band,
    p.retail_price,
    p.base_cost,
    p.price_position,
    sold.orders,
    sold.customers,
    sold.units,
    sold.revenue,
    sold.profit,
    sold.discount,
    round(100.0 * sold.profit / sold.revenue, 2)      as margin_pct,
    rank() over (order by sold.revenue desc)          as revenue_rank,
    rank() over (order by sold.profit desc)           as profit_rank
from sold
join {{ ref('dim_product') }} p on sold.product_id = p.product_id
