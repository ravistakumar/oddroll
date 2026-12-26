---
name: oddroll
description: Invent strange paper dice and a small game to go with them, with exact odds, as a page to play and print. Use when someone asks for custom dice, a dice game for a family, a classroom or a game night, a probability lesson, dice that beat each other in a loop, a fair way to decide who goes first, or the true odds of a dice game.
license: MIT
---

# oddroll

You describe the dice and the rules in a JSON recipe. The oddroll program counts the exact odds, checks what you claim, and makes a page to play on and to print the paper dice from. Don't work out odds yourself, and don't guess them: people can get wrong answers from you, but not from the program.

## Steps

1. Write the recipe to a file such as `game.json`, following the guide below.
2. Run `node <oddroll folder>/bin/oddroll.mjs make game.json --picture`. The oddroll folder is two levels above this file.
3. If it lists problems, fix the recipe and run it again. It also tells you the true odds, so you can see how far off the game is.
4. With `--picture` it also saves a PNG of every face. Look at it if you can.
5. Give the user the HTML page and tell them the odds that the program printed. For the paper dice: print at 100% on heavy paper, cut, fold and glue. Paper dice are never perfectly fair, so real rolls will differ a little.

## Recipe guide

oddroll turns a small recipe into paper dice to print, a game to play on screen, and the exact odds. You invent the dice and the game. oddroll does all the maths and checks what you claim, so never work out odds yourself and never write any in the text.

THE RECIPE is one JSON object:
- "name": up to 40 characters. "line": one short funny caption, up to 120 characters. "story": one or two sentences, up to 300 characters.
- "dice": 1 to 6 different dice. Each has a "name" (up to 12 characters, one short word is best), a strong "color" like "#5b3fa0", dark enough for white letters and clearly different from the others, exactly 6 "faces", and if needed "count": how many copies there are. At most 6 dice in all, counting copies.
- A face is a whole number from 0 to 99, a word of up to 6 letters, or one of these drawn symbols: star, heart, moon, sun, bolt, ghost, cat, mouse, dog, fish, cheese, sock, bone, leaf, crown, cloud, drop, egg, flower, key, bomb, biscuit, paw, bean, spoon, frog. Faces may repeat. oddroll puts a line under 6 and 9.
- "players": 2 to 4 names, up to 14 characters each. They play in this order.
- "play": how a round goes. Pick ONE:
  - "roll": everyone rolls, no choices. If players have their own dice, write them as { "name": "Cat", "rolls": ["Claws"] }. Otherwise everyone rolls all the dice. "throws": 2 or 3 makes everyone roll that many times and add.
  - "pick": the first player picks one die from the table, then the next picks another, and they keep them. "throws" works here too.
  - "reroll": after rolling, keep some dice and roll the others again, "rerolls": 1 or 2 times. Exactly 2 players.
  - "push": roll all your dice again and again and add up the points, until you stop or a "bust" face comes up and the turn scores nothing. "bust": one face or a list. "max_rolls": 2 to 10. Exactly 2 players.
- "score": "sum" of the faces, only the "highest" or "lowest" face, or "matches", the size of the biggest group of equal faces. Numbers count as themselves. Symbols and words count 0 unless "points" says otherwise: { "star": 5, "ghost": -2 }.
- "bonus", if wanted: a list such as [{ "when": "pair", "points": 5 }, { "show": ["star", "moon"], "points": 10 }]. "when" is one of: pair, three the same, four the same, all same, all different, run.
- "win": { "by": "rounds" (the highest score wins a round) or "points" (scores add up), "rounds": the most rounds to play, 1 to 20, "first_to": stop early at this many, "ties": "again", "nobody" or the name of the player who wins ties }. In "reroll" and "push" games ties can't be "again".
- "claims": what you believe is true. oddroll checks each one: "fair" (exactly equal), "nearly fair" (at most 5 points apart), "loop" (each die beats the next and the last beats the first), { "favors": "Cat" }, { "beats": ["Plum", "Lime"] }, { "chance": ["Cat", "7/12"] }, or "rigged" (one player has almost no hope, on purpose, as a joke: only if that was asked for). A wrong claim is sent back to you with the true odds.
- "goal", instead of faces: leave "faces" out of ALL dice and oddroll searches for numbers that work. "goal": "loop" with 3 to 6 dice makes a loop out of the numbers 0 to 9, great with "pick". "goal": "fair" with 2 to 4 dice makes different dice, one for each player, that win equally often and never tie.

WHAT MAKES IT FUN
- One clear idea that people can explain in a sentence. Few dice. Short games: first to 3, or 3 to 5 rounds.
- Every die and every choice has to be worth it sometimes. In a "push" game 1 or 2 bad faces out of 6 is about right.
- Odd dice are more fun than normal ones: symbols, strange numbers, a die that is mostly bad and sometimes huge.
- Nobody should be hopeless. An unfair game can still be funny if the weak side has a real chance: 1 in 4 or better.
- Play for beans, points or dares. No money and no betting.

## Example

```json
{
  "name": "Let sleeping dogs lie",
  "line": "The biscuits are right next to his nose.",
  "story": "Two hungry cats creep up to the biscuit tin. Take one more, or tiptoe away?",
  "dice": [{ "name": "Biscuits", "color": "#b5541c", "faces": [1, 2, 2, 3, 4, "dog"] }],
  "players": ["Pickle", "Mustard"],
  "play": "push",
  "bust": "dog",
  "max_rolls": 6,
  "score": "sum",
  "win": { "by": "rounds", "rounds": 5, "first_to": 3, "ties": "nobody" },
  "claims": [{ "favors": "Mustard" }]
}
```
