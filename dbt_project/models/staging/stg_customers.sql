select
    trim(customer_id)                             as customer_id,
    trim(first_name) || ' ' || trim(last_name)    as full_name,
    trim(gender)                                  as gender,
    lower(trim(email))                            as email,
    trim(city)                                    as city,
    trim(country)                                 as country,
    registration_date
from {{ source('raw', 'customers') }}
