-- Every total has to add up to what was loaded, to the cent.
with loaded as (select sum(quantity * unit_price) as revenue from {{ source('raw', 'order_items') }}),
totals as (
    select 'fct_sales' as place, sum(revenue) as revenue from {{ ref('fct_sales') }}
    union all select 'daily_revenue', sum(revenue) from {{ ref('daily_revenue') }}
    union all select 'category_months', sum(revenue) from {{ ref('category_months') }}
    union all select 'product_months', sum(revenue) from {{ ref('product_months') }}
    union all select 'product_performance', sum(revenue) from {{ ref('product_performance') }}
    union all select 'customer_value', sum(revenue) from {{ ref('customer_value') }}
)
select totals.* from totals cross join loaded where totals.revenue <> loaded.revenue
