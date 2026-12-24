select
    trim(order_id)       as order_id,
    trim(customer_id)    as customer_id,
    order_date
from {{ source('raw', 'orders') }}
