with days as (
    select {{ dbt.dateadd('day', 'cast(generated_number as integer) - 1', "cast('2024-01-01' as date)") }} as date_day
    from ({{ dbt_utils.generate_series(366) }}) as numbers
)

select
    cast(year(date_day) * 10000 + month(date_day) * 100 + day(date_day) as integer) as date_key,
    cast(date_day as date)                  as date_actual,
    year(date_day)                          as year_number,
    quarter(date_day)                       as quarter_number,
    month(date_day)                         as month_number,
    left(monthname(date_day), 3)            as month_name,
    dayofweek(date_day)                     as day_of_week,  -- 0 is Sunday
    left(dayname(date_day), 3)              as day_name,
    dayofweek(date_day) in (0, 6)           as is_weekend
from days
