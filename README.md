# Company search

A search page over 600 made-up Indian companies that finds the right one even when the name is typed wrong. Built as a take-home project for FileSure. It is not an official FileSure page.

## What it does

- Finds a company by current name, old name or company number, in full or in part.
- Copes with spelling mistakes, missing or extra spaces, capitals, word order, and Pvt / Private, Ltd / Limited, India / (India).
- Lets you type the state in the box, such as `manthan logistics kerala`.
- Filters by state and status.
- Puts companies with the exact same name together and shows what differs in bold.
- Says clearly when nothing matches, and what to try next.

## Run it

There is nothing to install.

```bash
python3 -m http.server 4173
```

Then open http://localhost:4173. Opening `index.html` directly won't work, because browsers block a page from reading the CSV that way.

## Test it

Needs Node 22.7 or newer.

```bash
node test.js
```

The three parts don't depend on each other, so they can run at the same time: `node test.js searches`, `node test.js names`, `node test.js typos`. The typo part is the slow one and can be split further, from `node test.js typos 1/4` to `4/4`.

They check the 20 agreed searches (answers looked up in the CSV, not produced by the search), every first word with every trade against the CSV, every company's full name and number, and 10,781 one-letter typos.

## How the parts connect

```
companies.csv  ->  search.js (the rules)  ->  app.js (draws the page)  ->  index.html + style.css
                        ^
                     test.js checks the same rules the page uses
```

Everything runs in the visitor's browser. There is no server, database or framework.

## How a search works

1. **Tidy** the text: capitals, punctuation, extra spaces.
2. **Company number?** Match all or part of it. If it is slightly wrong, say no company has it and show the closest.
3. **Set aside** a state name, and small words like Pvt, Ltd and India. Small words only break ties.
4. **Every remaining word must match the same name**, exactly, in part, or with 1 or 2 wrong letters.
5. **Rank**: exact, then partial, then typo. Current name before old name. Then Active first, then newest.

## Decisions

| Chose | Instead of | Why |
|---|---|---|
| Search in the browser | A server and database | 600 rows is 60 KB. It is instant, free to host and has little to break. |
| Every word must match | Showing the nearest thing | Picking the wrong company is worse than being told there is no match. |
| Written rules | AI search | You can explain why each result is there, and test it. |
| Same-name companies in one group | A plain ranked list | 308 of the 600 share their exact name with another company. |

## Known limits

- It loads the whole list, which is right for 600 companies and wrong for millions. A full register needs a search server.
- Badly misspelt words (3 or more wrong letters) are not matched.
- Cities are not in the data, so `manthan logistics mumbai` finds no match and suggests Manthan Logistics.
- Names must be typed in English letters.
- The CSV reader does not accept commas inside a company name. It stops with an error instead of showing wrong data.
