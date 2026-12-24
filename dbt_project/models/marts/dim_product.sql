-- "Dearer" and "cheaper" mean by more than 1%, here and everywhere else.
with competitors as (
    select
        product_name,
        avg(competitor_price)    as competitor_price,
        min(competitor_name)     as competitor_name,
        max(checked_on)          as checked_on
    from {{ ref('stg_competitor_prices') }}
    group by product_name
)

select
    {{ dbt_utils.generate_surrogate_key(['p.product_id']) }} as product_key,
    p.product_id,
    p.product_name,
    p.category,
    p.price_band,
    p.retail_price,
    p.base_cost,
    c.competitor_name,
    cast(c.competitor_price as decimal(10, 2)) as competitor_price,
    c.checked_on,
    cast(p.retail_price - c.competitor_price as decimal(10, 2)) as price_gap,
    round(100.0 * (p.retail_price - c.competitor_price) / c.competitor_price, 1) as price_gap_pct,
    case
        when c.competitor_price is null then 'Not compared'
        when p.retail_price > c.competitor_price * 1.01 then 'Dearer'
        when p.retail_price < c.competitor_price * 0.99 then 'Cheaper'
        else 'Same'
    end as price_position
from {{ ref('stg_products') }} p
left join competitors c on p.product_name = c.product_name
