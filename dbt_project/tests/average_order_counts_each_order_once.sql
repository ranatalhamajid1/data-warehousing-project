select customer_id
from {{ ref('customer_value') }}
where abs(average_order * orders - revenue) > 0.01 * orders
