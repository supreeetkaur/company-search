# Checklist

A box is ticked only after it was checked. "How it was checked" says how. Updated after every step.

Last updated: 28 December 2026, after step 2 and the "xxxxx" fix.

## What FileSure asked for

- [ ] Live link that opens without signing in. *Waiting for Supreet's OK to publish.*
- [ ] Public GitHub repo. *Saved in local git only. Nothing is pushed.*
- [x] Clear README. *Its commands were run. Read it once more before publishing.*
- [ ] Full, unedited AI chats as Markdown in `ai-chats`. *Folder is empty. To be exported at the end, then read by Supreet for anything private.*
- [ ] Video of about 5 minutes. *Supreet records it.*
- [ ] Submitted before Wednesday 30 December 2026, 11:59 pm India time.
- [x] Finds companies by misspelt name, old name and number. *Tests, and the real page.*
- [x] Tells near-twins apart. *Same names are grouped, differences are in bold. Tests, and the real page.*
- [x] Copes with empty, wrong and very long searches. *Tests, and the real page.*
- [x] Works on phone and laptop. *Checked at 320, 375, 768 and 1280 px in Chrome only, not on a real phone.*
- [ ] Looks ready for filesure.in. *Step 3.*

## What Supreet asked for

### First brief
- [x] Search by current name, old name or number, full or partial. *Tests.*
- [x] Spelling, spaces, capitals, word order, Pvt / Private, Ltd / Limited, India. *Tests.*
- [x] Best match first, and "Formerly ..." when it matched an old name. *Tests, and the real page.*
- [x] Filter by state and status, together with the search. *Tests, and the real page.*
- [x] Each result shows number, state, status, year, capital and old name. *Real page.*
- [x] Empty search shows examples to click. *Real page.*
- [x] No match suggests close names and offers to clear filters. *Real page.*
- [x] Usable with only a keyboard. *Checked in the first build. Check again in step 8.*
- [x] All 20 agreed searches pass. *`node test.js searches`*
- [ ] Safari, Firefox, a real phone and a screen reader. *Not tested.*

### Step 1: save and explain
- [x] Local git commit to go back to. *Commit `6c80755`.*
- [x] Walkthrough of the files and one search.
- [x] Interview question 1. *Answered. It led to "Did you mean".*
- [ ] Interview questions 2 and 3. *Moved to after step 8.*

### "Did you mean" (Supreet's idea)
The AI had chosen a plain "no match" to be safe. Supreet disagreed: people shouldn't be left stuck, and we should help openly, like Google and YouTube do.
- [x] "Did you mean Vasundhra Chemicals?" with results below. *Tests, and the real page.*
- [x] Bigger typos such as "vsundhra chmcls". *Tests. 32 of the 37 main words are found with their vowels missing.*
- [x] Says which word it couldn't find. *Tests, and the real page.*
- [x] A few possible names are shown as options to click. *Tests, and the real page.*
- [x] Exact matches come first and never show a message. *Tested on all 600 names and every first word with every trade.*
- [x] Nothing close shows no companies. *Tests: google, asdfgh, tata steel, and every letter repeated, such as xxxxx, aaaa and zzzzzzzz.*
- [x] City list, with "This list has states, not cities" (suggested by Claude in a separate chat, where Supreet was planning the prompts). *Tested for every city, and no city is a word in a company name.*
- [x] A typed state with none shows other states and says so. *Tests, and the real page.*
- [x] A state picked in the filter is respected, with a button to clear it (Supreet's rule). *Tests, and the real page.*

### Two fixes
- [x] A broken CSV says what is wrong and doesn't blame the internet. *Tested with an extra comma, a missing file, the wrong file and no internet.*
- [x] Status filter reads the statuses from the CSV. *Tested by adding a new status, "Dormant".*

### Still to do
- [x] Step 2: this checklist
- [ ] Step 3: FileSure look: their logo, purple, Geist font, plus-sign background near the top only, big search box with a Search button, "Try" buttons, white table, counts in the filters. Plan first.
- [ ] Step 4: clear for first-time visitors: say it is 600 made-up companies, numbered dots with "Why it matters"
- [ ] Step 5: compare 2 or 3 companies side by side
- [ ] Step 6: warning when an old name is now another company's name
- [ ] Step 7: a link that remembers the search and filters
- [ ] Step 8: test everything again, before and after screenshots

### Always
- [x] Nothing published or pushed without Supreet's OK
- [x] Any search bug is shown to Supreet before it is fixed

## Mistakes the AI made

| Mistake | Found by | Fix |
|---|---|---|
| "Sun Healthcare" matched Va**sun**dhra Healthcare | AI, testing real company names | Matching inside a word needs 4 letters |
| "Kaveriya Agro" returned other Kaveriya companies | AI, checking every name against the CSV | Half-typed guesses no longer apply to joined words |
| "manthan logistics gujarat" ignored Gujarat | AI, testing | The state is kept once it is recognised |
| 78 of 10,781 typos were missed | AI, typo test | Compares both the spelling and the sound |
| A typo test said "All passed" when nothing had run | AI, reading its own output | An empty test run now fails |
| Spelling was corrected without saying so | AI, checking the page | Now "Did you mean" |
| Company number ran off a small phone screen | AI, checking at 320 px | It wraps |
| People were left at "no match" with no reason | **Supreet**, testing with "Google" | Examples to click now. The full explanation is step 4 |
| One extra word, like "mumbai", hid the right company. The AI listed this as a limit instead of solving it | **Supreet** said it wasn't good enough | "Did you mean" and the city list |
| A broken CSV blamed the visitor's internet | AI, in the step 1 walkthrough | Each problem has its own message |
| Statuses were typed by hand in the code | AI, in the step 1 walkthrough | Read from the CSV |
| "manthan nalco" said "Manthan" when it had found Manthan Agro | AI, trying searches | The message uses the words that really matched |
| Picking a filter without typing, or searching a number, crashed the page. The new messages caused it, and the search tests still passed | AI, in the real page | Fixed, with a new test |
| "xxxxx" showed all 600 companies, because double letters count as one and "x" is close to everything. It was there from the first version | AI, trying odd searches in the real page | The sound of a word must be long enough to guess from. Shown to Supreet first, then fixed |
| 3 of the new tests expected the wrong thing | AI, running them | Tests corrected, the search was right |
| The "?" dropped onto its own line on a phone | AI, in a screenshot | It stays with the name |

## Wrong guesses found while planning "Did you mean"

| Typed | Wrong guess | What we did |
|---|---|---|
| Chennai | Chemicals or Chandika | Found by the AI. The city list, suggested by Claude in a separate chat, solves it |
| Mahindra | Sahyadriya | Only happened when 3 wrong letters were allowed, so we rejected that rule |
| Chandigarh | Chandika | Same rejected rule. It is also in the city list |
| Nalco | Falconry | **Still happens**, shown as "Did you mean Falconry?" |
| Agra | Agro | Left off the city list on purpose, because Agro is in many names |
