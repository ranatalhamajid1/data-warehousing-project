select
    trim(product_id)      as product_id,
    trim(product_name)    as product_name,
    trim(category)        as category,
    retail_price,
    base_cost,
    case
        when retail_price < 25  then 'Under $25'
        when retail_price < 100 then '$25 to $99'
        when retail_price < 500 then '$100 to $499'
        else '$500 and up'
    end                   as price_band
from {{ source('raw', 'products') }}
