plans
Table name
Columns
Add column
id
TEXT
name
TEXT
display_name
TEXT
price_cents
INTEGER
stripe_price_id
TEXT
features
TEXT
created_at
INTEGER
DEFAULTstrftime('%s','now')
paddle_product_id
TEXT
paddle_price_id_monthly
TEXT
paddle_price_id_yearly
TEXT
Constraints
Add constraint
CONSTRAINT
plans_pk
PRIMARY KEY
(id, name, display_name, price_cents, stripe_price_id, features, created_at, paddle_product_id, paddle_price_id_monthly, paddle_price_id_yearly)
Indexes
Add index
Auto-indexes

basic basic Basic 1000 null null 1785275005 null null null
business business Business 10000 null "{""max_links"":-1,""max_domains"":5,""analytics_days"":365,""categories"":""all"",""remove_branding"":true,""team_members"":5,""white_label"":true,""api_access"":true,""dedicated_support"":true}" 1760447155 pro_01khrejffhys07zbf35avjqhvz pri_01khreqvwcpfpxx2tr6r985fv3 pri_01khresrnrrc0ze83jez5mcmk2
free free Free 0 null "{""max_links"":10,""max_domains"":0,""analytics_days"":7,""categories"":[""links"",""tools"",""portfolio""],""remove_branding"":false}" 1760447135 null null null
pro pro Pro 2000 null "{""max_links"":-1,""max_domains"":1,""analytics_days"":30,""categories"":""all"",""remove_branding"":true,""support"":""priority""}" 1760447148 pro_01khre4e6nyn7dajwd85khyebs pri_01khre76q3bfd2r1z2gpzma137 pri_01khredews50wk3m4w1zffqa4k

subscriptions
Table name
Columns
Add column
id
TEXT
user_id
TEXT
plan_id
TEXT
stripe_subscription_id
TEXT
stripe_user_id
TEXT
status
TEXT
DEFAULT'active'
current_period_start
INTEGER
current_period_end
INTEGER
cancel_at_period_end
INTEGER
DEFAULT0
created_at
INTEGER
DEFAULTstrftime('%s','now')
updated_at
INTEGER
DEFAULTstrftime('%s','now')
profile_id
TEXT
provider
TEXT
DEFAULT'stripe'
external_customer_id
TEXT
external_subscription_id
TEXT
paddle_customer_id
TEXT
paddle_subscription_id
TEXT
paddle_transaction_id
TEXT
Constraints
Add constraint
CONSTRAINT
fk_subscriptions_plan_id_plans_id_fk
FOREIGN KEY
(plan_id)
REFERENCES
plans
(id)
CONSTRAINT
fk_subscriptions_user_id_users_new_id_fk
FOREIGN KEY
(user_id)
REFERENCES
users_new
(id)
CONSTRAINT
subscriptions_pk
PRIMARY KEY
(id, user_id, plan_id, stripe_subscription_id, stripe_user_id, status, current_period_start, current_period_end, cancel_at_period_end, created_at, updated_at, profile_id, provider, external_customer_id, external_subscription_id, paddle_customer_id, paddle_subscription_id, paddle_transaction_id)
Indexes
Add index
INDEX
idx_subscriptions_profile_id
…
(profile_id)
Auto-indexes

53e20557-8609-453c-b159-b286b6520acd user_01K6AGP0C6DAYY7ZVKX7C1GXZQ pro sub_1SIYbrSAtcmYjwuSTTgIeSgr cus_TF2hUPW4S2FMPJ trialing 1760549734 1761154534 0 1760549850 1760549850 null stripe cus_TF2hUPW4S2FMPJ sub_1SIYbrSAtcmYjwuSTTgIeSgr null null null
551f03fe-e17e-48c1-995d-0767fb8b3c52 user_01K6AGP0C6DAYY7ZVKX7C1GXZQ pro sub_1SIZB5SAtcmYjwuSnmKNbYBj cus_TF3HORXXMPFEPF trialing 1760551919 1761156719 0 1760551932 1760551932 null stripe cus_TF3HORXXMPFEPF sub_1SIZB5SAtcmYjwuSnmKNbYBj null null null
sub-paddle-01khryezf6413ntp59dfv1r1y3 user_01KFH2C50X8CV7MHKWXDYN1X68 pro null null canceled null null 0 1771439551 1772647159 69084818-5ef9-45ae-9d9b-9f727e36b80c paddle ctm_01khrx93mg4hb7we46qmtn8nt4 sub_01khryezf6413ntp59dfv1r1y3 ctm_01khrx93mg4hb7we46qmtn8nt4 sub_01khryezf6413ntp59dfv1r1y3 txn_01khrx4q240vvjfr8cwyrvt1t0
