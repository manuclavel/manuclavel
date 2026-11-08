# Keeping site tests out of audience analytics

Use localhost for development. Before browser testing on the live domain, open
https://manuclavel.com/analytics-opt-out/ in the same browser profile. Confirm
that the page says the browser is excluded before continuing. The preference
is browser-specific and must be renewed after clearing cookies, using a fresh
profile, or after its 400-day lifetime expires.

For HTTP checks, use the user agent `ManuclavelSiteTest/1.0` and/or send the
cookie `manuclavel_analytics_optout=1`.

Cloudflare Configuration Rule "Exclude owner and site tests from Web Analytics"
disables RUM when that cookie or user agent is present, and on the opt-out page
itself. This removes audience beacons, not security/request logs. Those logs
still record requests, including test traffic and blocked scans.

The opt-out page is not linked from navigation or listed in the sitemap and
requests no indexing. It changes only the visiting browser's preference.
