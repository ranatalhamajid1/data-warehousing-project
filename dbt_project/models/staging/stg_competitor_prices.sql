select
    trim(product_name)       as product_name,
    trim(competitor_name)    as competitor_name,
    competitor_price,
    checked_on
from {{ source('raw', 'competitor_prices') }}
