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

## Listening history (since March 2017) {#listening-history}

{{< listening-history >}}

## Top tracks this month

{{< lastfm method="user.gettoptracks" period="1month" limit="10" >}}

## Top albums this month

{{< lastfm method="user.gettopalbums" period="1month" limit="10" >}}
