# oddroll

**Make strange dice or ask any AI for some, with a game to play and the true odds.**

**[Open oddroll](https://ravistakumar.github.io/oddroll/)** on your phone or computer. Nothing to install, no account.

[![Someone types an idea into oddroll, copies it for their AI, and the AI writes a small recipe. They paste the recipe back, and a dice game appears on a checkered tablecloth, with its true odds. Then the printed sheet slides in.](docs/film.gif)](docs/film.mp4)

<sub>26 seconds, no sound. [Sharper video](docs/film.mp4). The page is real. The chat is a mock-up, and its answer is [one of the examples](examples/dog.json).</sub>

In the first game on the page, you pick any die you like. The cat politely takes another one, and wins 64 games out of 81. Whichever die you pick, one of the others beats it.

Your AI invents dice and a small game. oddroll counts every possible roll, so it knows exactly who wins and how often, and catches your AI when it says "fair" and it isn't. Then you play it on screen, print the dice on heavy paper, cut, fold and glue.

A raccoon that steals Grandma's pies. A dice game about your class trip. A fair way to decide who goes first.

## Make one

1. [Open oddroll](https://ravistakumar.github.io/oddroll/).
2. Press **Make your own dice** and change any face or color. The odds count again on every tap. Then press **Play the cat**. No AI needed.
3. Or say what your game is about and press **ChatGPT**, **Claude** or **Gemini**. That copies your request and opens the chat. Paste it there and send it. The answer looks like code. That is right: copy all of it, come back and press **Paste the answer**. If the odds don't match what your AI promised, press **Copy a fix request for my AI** and paste it into the same chat.
4. Play against the cat. Then press **Print the dice**. The rules come with them.

The whole app is one file, so you can also keep it: open [`oddroll.html`](oddroll.html) here on GitHub, press the download button, and open the saved file. It works offline.

oddroll itself sends nothing anywhere: the only thing that sees your idea is the chatbot you paste it into. Your wish, your last 12 dice games and half-made dice are kept in your own browser, and one button forgets them.

![A polite cat in a bow tie offers four strange dice. You pick one, the cat picks another and wins. The page shows that the dice beat each other in a loop, catches a game that claims to be fair but isn't, and prints dice to cut out](docs/demo.gif)

## How it works

```mermaid
flowchart TD
    A[Your idea] --> B[Your AI writes<br/>a small recipe]
    B --> C[oddroll<br/>counts every possible roll]
    C -->|good| D[Print the dice and play]
    C -->|a problem| E[A message to paste<br/>back to your AI]
    E --> B
```

## Print the dice

Each die is 27 mm (just over an inch) wide, and up to four fit on a sheet. A4 and Letter both work.

- Use heavy paper or thin card. Print at 100%, not "fit to page". A line at the bottom should be 5 cm long.
- Cut the solid lines. Score the dashed lines with an empty pen and fold so that the pictures stay outside. Glue the grey tabs inside. The tab that says "glue last" goes last.
- The rules and the odds are printed too, ready for the box or the fridge.

## Let your AI agent do all of it

You need [Node.js](https://nodejs.org) 20 or newer and a copy of this repository. There is nothing else to install.

**Apps that support MCP** (Claude Desktop, Cursor and many others): add this to the app's MCP settings, with your own path.

```json
{
  "mcpServers": {
    "oddroll": { "command": "node", "args": ["/path/to/oddroll/bin/oddroll.mjs", "mcp"] }
  }
}
```

Then say "make a dice game about our cat for two people". The AI gets back the exact odds and a picture of every face, so it can improve its own game. The page lands in an `oddroll` folder in your home folder.

**Coding agents** (Claude Code, Codex and others that read skills): point the agent at [`skills/oddroll/SKILL.md`](skills/oddroll/SKILL.md).

**Scripts:**

```bash
node bin/oddroll.mjs make examples/dog.json --picture
```

It prints the odds, writes the page and a picture of the faces, and exits with 0 when the game is right and 1 when the recipe needs changes, and says which. `--json` prints the same as data.

## What a recipe looks like

<details>
<summary>See a complete example</summary>

This is a complete game:

```json
{
  "name": "The great cheese robbery",
  "line": "The cat has claws. The mouse has a plan.",
  "dice": [
    { "name": "Claws", "color": "#33384d", "faces": [0, 0, 2, "cat", "cat", "cat"] },
    { "name": "Nibbles", "color": "#c97a00", "faces": [1, 1, 1, "cheese", "cheese", "mouse"] }
  ],
  "players": [{ "name": "Cat", "rolls": ["Claws"] }, { "name": "Mouse", "rolls": ["Nibbles"] }],
  "play": "roll",
  "points": { "cat": 3, "cheese": 2, "mouse": 5 },
  "win": { "by": "rounds", "rounds": 5, "first_to": 3, "ties": "Mouse" },
  "claims": ["fair"]
}
```

It really is fair: each side wins 1 game out of 2. There are four ways to play: everyone rolls, everyone picks a die, reroll the ones you don't like, or push your luck. An AI can also write `"goal": "loop"` and leave the faces out, and oddroll finds numbers that beat each other in a circle. The full format is in the [guide the AI reads](skills/oddroll/SKILL.md), and there are eight games to start from in [`examples`](examples).

</details>

## Good to know

- **Are the odds exact?** Yes, for perfect dice. oddroll counts with whole fractions and doesn't guess from samples. Long fractions are shown rounded. In games with choices, it works out the best play for both sides, and the odds are for two players who both play that way.
- **How can you be sure?** The tests compare it with dice whose odds are known, such as Efron's, Miwin's and Sicherman's, with the published chance of five of a kind, and with a second solver written another way. You can also press **Play 1000 games** and watch the real rolls settle on the exact line.
- **What isn't checked?** Whether the game is fun, and whether the story fits the rules. Follow the printed rules, which oddroll writes itself.
- **Are paper dice fair?** Not perfectly. Glue, tabs and a crooked fold make one side heavier, so your rolls will differ a little from the odds.
- **Which dice can it make?** Cubes with six faces: numbers from 0 to 99, short words and drawn symbols. Up to six dice, for two to four players.
- **Is it for betting?** No. Play for beans, points or dares.

The dice in the first example were invented by Bradley Efron. The strange pair in "The odd twins" is by George Sicherman.

## Licence

[MIT](LICENSE). The games you make are yours.
