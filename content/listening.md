---
title: "Listening"
hidedate: true
toc: false
---

All data is pulled from Last.fm API, updated each time I push to GithHub.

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