# 2026-12-23: the portfolio says when a read failed (BACKLOG 3.44)

Audit of the portfolio and its public pages: a failed read was drawn as "nothing there" (page "off", "not found", "not shared", an empty directory, "nothing tracked", or skeletons for ever). Each now says so, with a retry or the error page's Try Again. The sitemap and share card carry on without the data. The rest of the audit is listed under 3.44.

**Note:** the client retries a failed GET for about 7 seconds before an error shows; the loading state stays up meanwhile.

**Verified:** see the PR's Verified line.
