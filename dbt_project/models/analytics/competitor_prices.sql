select
    p.category,
    count(*)                                                             as products,
    sum(case when p.price_position = 'Dearer' then 1 else 0 end)         as dearer,
    sum(case when p.price_position = 'Same' then 1 else 0 end)           as same,
    sum(case when p.price_position = 'Cheaper' then 1 else 0 end)        as cheaper,
    -- 100 means a basket with one of each costs the same in both shops.
    round(100.0 * sum(p.retail_price) / sum(p.competitor_price), 1)      as price_index,
    sum(s.revenue)                                                       as revenue
from {{ ref('dim_product') }} p
left join {{ ref('product_performance') }} s on p.product_id = s.product_id
where p.competitor_price is not null
group by p.category
