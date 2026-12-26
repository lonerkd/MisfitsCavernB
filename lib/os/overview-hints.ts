// The Overview's two empty-state hints, by pack: a pack without the production layer (a song, a book, a post) has no Breakdown to
// push a budget from, and what it writes is not a screenplay. Film's words are unchanged.
export const noBudgetHint = (withProduction: boolean) => withProduction
  ? 'No budget lines yet. Prep › Breakdown can build one from the script (“Push to budget”), or add lines in Office › Money.'
  : 'No budget lines yet. Add lines in Office › Money.';

export const noScriptHint = (withProduction: boolean) => withProduction
  ? 'Start the screenplay in ScriptOS and its scenes appear under Story › Scenes automatically.'
  : 'Start writing in ScriptOS and it appears under Story automatically.';
