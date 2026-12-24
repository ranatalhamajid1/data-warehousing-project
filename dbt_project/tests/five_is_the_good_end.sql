-- Version 1 gave its best recency score to the people who had been away longest.
with groups as (
    select recency, avg(days_since_order) as days, lag(avg(days_since_order)) over (order by recency) as days_below
    from {{ ref('customer_value') }}
    group by recency
)
select * from groups where days >= days_below
