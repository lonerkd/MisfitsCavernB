# Studio: a failed activity read no longer looks like a quiet project

- Studio › Overview › Recent activity showed "Nothing yet" when the read failed, because `getProjectActivities` swallowed the error. It now throws, and the panel (`components/studio/tabs/RecentActivity.tsx`, its only caller) shows an error with Retry. "Nothing yet" shows only after an empty answer; before the first answer there is a skeleton. A failed refresh keeps the rows already read.

Tests: `RecentActivity.test.tsx`, and an aborted read then Retry in `e2e/studio-activity-read.spec.ts`.
