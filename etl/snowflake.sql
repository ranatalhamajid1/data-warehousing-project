-- Run once in Snowflake, before `python etl/load.py snowflake`.
use role sysadmin;

create warehouse if not exists retail_wh warehouse_size = 'x-small' auto_suspend = 60 auto_resume = true initially_suspended = true;
create database if not exists retail_dw;
create schema if not exists retail_dw.raw;
create schema if not exists retail_dw.staging;
create schema if not exists retail_dw.marts;
create schema if not exists retail_dw.analytics;

use role securityadmin;

-- Loads the files and builds the models. Has no rights outside retail_dw.
create role if not exists retail_etl;
grant usage on warehouse retail_wh to role retail_etl;
grant usage on database retail_dw to role retail_etl;
grant all on all schemas in database retail_dw to role retail_etl;

-- Reads the finished tables. No raw or staging data, so no email addresses, and nothing can be changed.
create role if not exists retail_reader;
grant usage on warehouse retail_wh to role retail_reader;
grant usage on database retail_dw to role retail_reader;
grant usage on schema retail_dw.marts to role retail_reader;
grant usage on schema retail_dw.analytics to role retail_reader;
grant select on future tables in schema retail_dw.marts to role retail_reader;
grant select on future tables in schema retail_dw.analytics to role retail_reader;

grant role retail_etl to role sysadmin;
grant role retail_reader to role sysadmin;
-- Then give each role to the user that needs it:
--   grant role retail_etl to user <you>;
