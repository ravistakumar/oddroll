# Contributing

New example games and symbols are the most welcome contributions. So are photos of dice that somebody really cut, folded and rolled.

- No dependencies. You need Node.js 20 or newer and nothing else.
- `src/core/engine.js` counts the odds with whole numbers, and finds the best play. `playOut` at the end of the file plays real games for the page and the tests. Keep the two apart, because they check each other.
- `src/core/report.js` compares the odds with what a recipe claims, and turns rules and odds into sentences. `src/core/recipe.js` reads what an AI wrote and explains mistakes. `src/core/search.js` finds dice for a goal.
- `src/core/faces.js` draws the symbols and letters, `src/core/net.js` is the cut-out and how it folds.
- `src/core/prompt.js` is what every AI reads. If you add a rule, explain it there.
- `src/web` is the page, and `src/web/view.js` is the table with the tumbling dice. `npm run build` joins everything into `oddroll.html` and refreshes `skills/oddroll/SKILL.md`. Commit both.
- `npm test` runs all the checks. A new rule needs a test against an answer that doesn't come from oddroll.

If you think some odds are wrong, please open an issue with the recipe.
