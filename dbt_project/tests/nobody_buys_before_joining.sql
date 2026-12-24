select customer_id from {{ ref('dim_customer') }} where first_order_date < registration_date
