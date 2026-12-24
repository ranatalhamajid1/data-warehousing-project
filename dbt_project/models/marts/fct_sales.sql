-- One row per line on an order.
{{ config(cluster_by=['order_date', 'category']) if target.type == 'snowflake' }}

select
    {{ dbt_utils.generate_surrogate_key(['i.order_item_id']) }} as sales_key,
    c.customer_key,
    p.product_key,
    d.date_key,
    i.order_item_id,
    i.order_id,
    o.customer_id,
    i.product_id,
    o.order_date,
    p.category,
    i.quantity,
    i.unit_price,
    i.revenue,
    p.base_cost * i.quantity                      as cost,
    i.revenue - p.base_cost * i.quantity          as profit,
    (p.retail_price - i.unit_price) * i.quantity  as discount
from {{ ref('stg_order_items') }} i
left join {{ ref('stg_orders') }} o on i.order_id = o.order_id
left join {{ ref('dim_customer') }} c on o.customer_id = c.customer_id
left join {{ ref('dim_product') }} p on i.product_id = p.product_id
left join {{ ref('dim_date') }} d on o.order_date = d.date_actual
