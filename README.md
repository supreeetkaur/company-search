# Company search

A search page over 600 made-up Indian companies that finds the right one even when the name is typed wrong. Built as a take-home project for FileSure. It is not an official FileSure page.

**Live page:** https://supreeetkaur.github.io/company-search/

## What it does

- Finds a company by current name, old name or company number, in full or in part.
- Copes with spelling mistakes, missing or extra spaces, capitals, word order, and Pvt / Private, Ltd / Limited, India / (India).
- Lets you type the state in the box, such as `manthan logistics kerala`.
- Starts with just the heading, search box and examples in the middle of the page. When you type or click an example they move up, and the filters and companies appear below, 25 at a time. Emptying the box brings them back to the middle.
- A link with a search or filter in it opens straight at the results.
- Filters by state and status, with a count beside each choice. Emptying the search box or clicking an example clears the filters too.
- Says how the list is sorted, in one line above it.
- Puts companies with the exact same name together and shows what differs in bold.
- Lets you tick 2 or 3 companies and see them side by side, with every difference marked.
- Keeps the search and filters in the web address, such as `?q=manthan&state=Kerala`, so copying the address shares them.
- Warns when a company's old name is now another company's name.
- Has three numbered dots that explain searching, filtering and telling same-name companies apart.
- When nothing fits exactly, asks "Did you mean Vasundhra Chemicals?" and shows those results. If it left a word out, it says which one.
- When nothing is close, says so and gives examples to click. It never shows random companies to fill the page.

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

They check the 20 agreed searches (answers looked up in the CSV, not produced by the search), every first word with every trade against the CSV, every company's full name and number, 10,781 one-letter typos, the "Did you mean" messages, the old-name warning, every city in the list, and a broken CSV.

## How the parts connect

```
companies.csv  ->  search.js (the rules)  ->  app.js (draws the page)  ->  index.html + style.css
                        ^
                     test.js checks the same rules the page uses
```

Everything runs in the visitor's browser. There is no server, database or framework. `assets/` holds the logo and the Geist font (SIL Open Font License 1.1), so the page doesn't load anything from other websites.

## How a search works

1. **Tidy** the text: capitals, punctuation, extra spaces.
2. **Company number?** Match all or part of it. If it is slightly wrong, say no company has it and show the closest.
3. **Set aside** a state name, big cities, and small words like Pvt, Ltd and India. Small words only break ties. The list has no cities, so the page says when it left one out.
4. **Every remaining word must match the same name**, exactly, in part, with 1 or 2 wrong letters, or typed without vowels (`chmcls`).
5. **Rank**: exact, then partial, then typo. Current name before old name. Then Active first, then newest. Companies with the exact same name stay together. With only a filter picked, the list is A to Z.
6. **Nothing found?** Show other states if the typed state has none. Then leave out words that are in no name, but only if the company's main name is still there. The page always says what it changed. A state picked in the filter is always respected.

## Decisions

| Chose | Instead of | Why |
|---|---|---|
| Search in the browser | A server and database | 600 rows is 60 KB. It is instant, free to host and has little to break. |
| Every word must match first | Showing the nearest thing straight away | Picking the wrong company is worse than being told there is no match. |
| Then "Did you mean", said openly | Leaving people at "no match" | People half-remember names. We help, but never hide that it is a guess. |
| Leave a word out only if the main name is known | Always dropping unknown words | Otherwise "Tata Steel" would list every steel company. |
| Compare consonants for big typos | Allowing 3 wrong letters | Tried on 18,356 English words: 7 wrong guesses instead of 94. Three wrong letters also turned "Mahindra" into "Sahyadriya". |
| Written rules | AI search | You can explain why each result is there, and test it. |
| Old-name warning treats "Pvt Ltd" and "Private Limited" as the same | Matching the exact text | They are the same name written two ways. Exact text would miss 23 of the 53 cases. "Limited" alone is a different company, so it gets no warning. |
| Search kept in the web address | A "Share" button with its own short links | Nothing to store, and it also survives a reload. Typing doesn't fill up the Back button. Ticked companies are not in the link. |
| Keep ticked companies when the search changes | Clearing them | People compare companies from different searches. The bar at the bottom always shows how many are picked, and nothing is saved after the page is closed. |
| The browser's own pop-up and dialog | Writing our own | Escape, tapping outside and keyboard focus are already handled. |
| The page moves with one CSS rule | An animation library or rebuilding the page | The search box is never replaced, so typing isn't interrupted. It takes 0.3 seconds, and is skipped for people who turned motion off. |
| Start without a list | Showing all 600 companies first | The first thing to do is search, so nothing competes with the box. |
| Emptying the box also clears the filters | Keeping them | An old state would quietly hide companies from the next search. |
| Same-name companies in one group | A plain ranked list | 308 of the 600 share their exact name with another company. |

## AI chats

This was built with Claude Code. The chat is in `ai-chats`: `company-search-chat.md` is the easy one to read, and `company-search-chat-full.md` also has every command and result.

It is unedited, except that my email address, a list of the files on my Desktop and some folder names are replaced with "[removed: private]". Pictures are marked but not included, and Claude's private thinking and the app's own setup text are left out.

I also planned some prompts and ideas in a separate Claude chat. It has personal things in it, so it isn't included.

## Known limits

- It loads the whole list, which is right for 600 companies and wrong for millions. A full register needs a search server.
- Three mistakes in one word are found only about 3 times in 10. In fewer than 1 in 100 such searches, only a different company is shown. One or two mistakes in the first word were always found.
- One search finds one company name. "manthan, girnar" finds nothing.
- A status typed in the box, such as "manthan active", is not used as a filter. The page says it left the word out.
- A real name can look like a typo. "Nalco" asks "Did you mean Falconry?"
- The city list is short and spelled exactly. "Chenai" is treated as an unknown word. Agra is left out because it is one letter from "Agro".
- Names must be typed in English letters.
- With three companies compared on a phone, the company number runs over three lines.
- The old-name warning is in the results, not in the comparison. Ticked companies are not in the shared link and are cleared by a reload.
- Tested in Chrome and in Safari's engine on a Mac. Not tested in Firefox, on a real phone or with a screen reader.
- The CSV reader does not accept commas inside a company name. It stops with an error instead of showing wrong data.
