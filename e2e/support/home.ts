/**
 * The island's Home link. An unread "What's new" post renames it "Home, 1 new", and the full tier shares one
 * database, so a post published by an earlier spec reaches every account that runs after it.
 */
export const HOME_LINK = /^Home(, \d+ new)?$/;
