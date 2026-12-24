{# The last day with an order. "How long ago" is counted from here, not from today:
   the data stops on 31 December 2024, so counting from today would make every customer look lost. #}
{% macro last_day() -%}
    (select max(order_date) from {{ ref('stg_orders') }})
{%- endmacro %}
