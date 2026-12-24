# 2026-12-24: a push send has a total deadline (BACKLOG 3.86)

`guardedSend` (`lib/push/endpoint.ts`) now abandons a send after 20 s in all, beside web-push's 10 s idle timeout. Each send has its own agent, destroyed at the deadline, so the socket closes and the reply stops buffering. The deadline also rejects by itself: once an answer has started, web-push settles only on `end`, so closing the socket alone left the send hanging (seen against a real HTTPS server with a throwaway certificate; CI covers it with a never-settling send).

**Not covered:** the reply's size is bounded only by the time.

**Verified:** see the PR's Verified line. No screen changed.
