# Interview bank

Ask 12 questions with the question tool, in three rounds of 4 (smaller rounds on a phone). Put
your recommendation first, with the label "(Recommended)", and give 2 to 4 real options. Make
each question specific to what you read in step 1. Later rounds build on earlier answers.

| #   | Topic             | What the answer decides                                                    | Example question                                                                                          |
| --- | ----------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| 1   | Boundary          | What this machine owns, and what another machine or component owns         | "The page machine keeps the selected tool. Does the editor machine read it as an input, or keep its own?" |
| 2   | Regions           | The parts that change independently (parallel regions)                     | "Can the find bar be open while a save runs? If yes, they are two regions."                               |
| 3   | States            | The states of each region, and the first one                               | "Is a failed payment its own state, or the payment form with an error?"                                   |
| 4   | User events       | Gestures, clicks and keys                                                  | "Does an arrow key close the menu, or move the highlight in it?"                                          |
| 5   | Outside events    | API results, other machines, the URL, timers                               | "Does the API answer with saved and failed events, or does the app poll?"                                 |
| 6   | Guards and inputs | What the machine reads but does not own, and the conditions on transitions | "Is 'can refund' fixed for the page, or can it change while the dialog is open?"                          |
| 7   | Actions           | What the app does on each emit or entry action                             | "When the order ships, does the app send the email, or does the server?"                                  |
| 8   | Failure           | Saves, retries, timeouts, a lost connection                                | "After a failed save, does the editor keep the text that the user typed?"                                 |
| 9   | Esc and layers    | What closes what, and in which order                                       | "Esc with the help open above the menu: close the help only, or the two together?"                        |
| 10  | Rendered UI       | Which screen to draw in `ui.html`, and how near to the app                 | "Draw the real editor with a text selection, or one button for each gesture?"                             |
| 11  | Walkthroughs      | The paths that must stay correct; each becomes a tour and a check          | "Which three paths must never break? (The usual path, a failed save, the keyboard path?)"                 |
| 12  | Home              | Where the design lives and who reads it                                    | "Put the design in `docs/machines/`, or beside the spec that it serves?"                                  |

## When a spec exists

The spec usually answers some topics (often 1, 7, 10 and 12). Do not ask them again. Ask the
other topics, and give each tour the requirement ids that it proves (`reqs: ["FR-3"]`).
