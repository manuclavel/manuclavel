---
title: "Listening"
titleSuffix: "♪┏(⌐■_■)┛♪"
hidedate: true
toc: false
---

<p><small>Listening history and top tracks from <strong><a href="https://www.last.fm/api">Last.fm</a></strong> API</small></p>

## Profile

<table>
<tbody>
{{< lastfm-profile >}}
</tbody>
</table>

## Listening history (since March 2017) {#listening-history}

{{< listening-history >}}

## Top tracks this month

{{< lastfm method="user.gettoptracks" period="1month" limit="12" >}}

## Top tracks this year

{{< lastfm method="user.getweeklytrackchart" limit="12" >}}

<script defer src="/js/listening-artwork.js"></script>

{{< spotify-recent >}}
