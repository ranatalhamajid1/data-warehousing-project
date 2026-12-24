"""Questions with their queries already written. Every one of them runs in the tests."""

QUESTIONS = [
    ("Which products earned the most?", """
select product_name, category, revenue, profit, margin_pct
from analytics.product_performance
order by profit desc
limit 10"""),
    ("Which products sell well but earn little?", """
select product_name, category, revenue_rank, profit_rank, margin_pct
from analytics.product_performance
where revenue_rank <= 50
order by profit_rank - revenue_rank desc
limit 10"""),
    ("What was the best day of the year?", """
select order_date, day_name, orders, revenue
from analytics.daily_revenue
order by revenue desc
limit 5"""),
    ("Do weekends sell more?", """
select day_name, round(avg(revenue)) as average_revenue, round(avg(orders)) as average_orders
from analytics.daily_revenue
group by day_name, day_of_week
order by day_of_week"""),
    ("Where are we dearer than the competitor?", """
select product_name, competitor_name, retail_price, competitor_price, price_gap_pct
from marts.dim_product
where price_position = 'Dearer'
order by price_gap_pct desc"""),
    ("Which country spends the most per order?", """
select country, count(*) as customers, sum(orders) as orders,
       round(sum(revenue) / sum(orders), 2) as average_order
from analytics.customer_value
group by country
order by average_order desc"""),
    ("What does each kind of customer bring in?", """
select segment, count(*) as customers, sum(revenue) as revenue,
       round(100 * sum(revenue) / sum(sum(revenue)) over (), 1) as share_pct
from analytics.customer_value
group by segment
order by revenue desc"""),
    ("What changed most between October and December?", """
with months as (
    select category,
           sum(case when month_number = 10 then revenue end) as october,
           sum(case when month_number = 12 then revenue end) as december
    from analytics.category_months
    group by category
)
select category, october, december, round(december / october, 2) as times_bigger
from months
order by times_bigger desc"""),
]
