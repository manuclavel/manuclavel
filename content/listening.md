---
title: "Listening"
hidedate: true
toc: false
---

<p><small>All data pulled from <strong><a href="https://www.last.fm/api">Last.fm</a></strong> API</small></p>

## Profile

<table>
<tbody>
{{< lastfm-profile >}}
</tbody>
</table>

## Top tracks this month

<table>
<tbody>
{{< lastfm method="user.gettoptracks" period="1month" limit="10" >}}
</tbody>
</table>

## Top artists this month

<table>
<tbody>
{{< lastfm method="user.gettopartists" period="1month" limit="10" >}}
</tbody>
</table>
