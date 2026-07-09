#!/bin/bash
rm -f test.db
sqlite3 test.db << 'SQL'
.bail on

CREATE TABLE views_analytics(link_page_id TEXT, device TEXT, os TEXT, browser TEXT, country TEXT, city TEXT, referrer TEXT, profile_id TEXT, cms_id TEXT);
CREATE TABLE cms_analytics(cms_id TEXT PRIMARY KEY, profile_id TEXT, views_device_breakdown TEXT, views_os_breakdown TEXT, views_browser_breakdown TEXT, views_country_breakdown TEXT, views_city_breakdown TEXT, views_referrer_breakdown TEXT, visits_device_breakdown TEXT, visits_os_breakdown TEXT, visits_browser_breakdown TEXT, visits_country_breakdown TEXT, visits_city_breakdown TEXT, visits_referrer_breakdown TEXT, last_aggregated_at INTEGER);

-- cms_sql
        WITH cms_views AS (
            SELECT 
                cms_id,
                json_group_object(device, c) as device_breakdown,
                json_group_object(os, c) as os_breakdown,
                json_group_object(browser, c) as browser_breakdown,
                json_group_object(country, c) as country_breakdown,
                json_group_object(city, c) as city_breakdown,
                json_group_object(referrer, c) as referrer_breakdown
            FROM (
                SELECT 
                    cms_id, 
                    COALESCE(device, 'Unknown') as device, 
                    COALESCE(os, 'Unknown') as os, 
                    COALESCE(browser, 'Unknown') as browser, 
                    COALESCE(country, 'Unknown') as country, 
                    COALESCE(city, 'Unknown') as city, 
                    COALESCE(referrer, 'Unknown') as referrer, 
                    count(*) as c 
                FROM views_analytics 
                WHERE profile_id = 'test' AND cms_id IS NOT NULL
                GROUP BY cms_id, device, os, browser, country, city, referrer
            ) GROUP BY cms_id
        )
        UPDATE cms_analytics 
        SET 
            views_device_breakdown = COALESCE((SELECT device_breakdown FROM cms_views cv WHERE cv.cms_id = cms_analytics.cms_id), '{}'),
            views_os_breakdown = COALESCE((SELECT os_breakdown FROM cms_views cv WHERE cv.cms_id = cms_analytics.cms_id), '{}'),
            views_browser_breakdown = COALESCE((SELECT browser_breakdown FROM cms_views cv WHERE cv.cms_id = cms_analytics.cms_id), '{}'),
            views_country_breakdown = COALESCE((SELECT country_breakdown FROM cms_views cv WHERE cv.cms_id = cms_analytics.cms_id), '{}'),
            views_city_breakdown = COALESCE((SELECT city_breakdown FROM cms_views cv WHERE cv.cms_id = cms_analytics.cms_id), '{}'),
            views_referrer_breakdown = COALESCE((SELECT referrer_breakdown FROM cms_views cv WHERE cv.cms_id = cms_analytics.cms_id), '{}'),
            last_aggregated_at = 1
        WHERE profile_id = 'test';

SQL
