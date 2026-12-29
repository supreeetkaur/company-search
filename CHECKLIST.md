# Checklist

A box is ticked only after it was checked. "How it was checked" says how. Updated after every step.

Last updated: 29 December 2026, after the centred start page.

## What FileSure asked for

- [x] Live link that opens without signing in: https://supreeetkaur.github.io/company-search/ *Opened in a fresh Chrome with no sign-ins, at laptop and phone size.*
- [x] Public GitHub repo: https://github.com/supreeetkaur/company-search *Opens signed out.*
- [x] Clear README. *Its commands were run. Read it once more before publishing.*
- [ ] Full, unedited AI chats as Markdown in `ai-chats`. *The building chat is added, with an email address, a list of Desktop files and some folder names replaced with "[removed: private]". A separate planning chat has personal things in it and isn't included.*
- [ ] Video of about 5 minutes. *Supreet records it.*
- [ ] Submitted before Wednesday 30 December 2026, 11:59 pm India time.
- [x] Finds companies by misspelt name, old name and number. *Tests, and the real page.*
- [x] Tells near-twins apart. *Same names are grouped, differences are in bold. Tests, and the real page.*
- [x] Copes with empty, wrong and very long searches. *Tests, and the real page.*
- [x] Works on phone and laptop. *Checked from 320 to 1920 px, sideways and at 200% zoom in Chrome, and at 320, 375 and 1280 px in Safari's engine. Not on a real phone.*
- [ ] Looks ready for filesure.in. *Step 3 is built, but the logo is still a blurry stand-in.*

## What Supreet asked for

### First brief
- [x] Search by current name, old name or number, full or partial. *Tests.*
- [x] Spelling, spaces, capitals, word order, Pvt / Private, Ltd / Limited, India. *Tests.*
- [x] Best match first, and "Formerly ..." when it matched an old name. *Tests, and the real page.*
- [x] Filter by state and status, together with the search. *Tests, and the real page.*
- [x] Each result shows number, state, status, year, capital and old name. *Real page.*
- [x] Empty search shows the "Try" buttons and filters, and no companies. *Real page. It showed all 600 until 29 December.*
- [x] No match suggests close names and offers to clear filters. *Real page.*
- [x] Usable with only a keyboard. *Checked again in step 8, with the guide and compare.*
- [x] All 20 agreed searches pass. *`node test.js searches`*
- [x] Safari. *Its engine (WebKit, macOS 26.2) gave the same results as Chrome for 18 searches, and the guide, compare, filters and link worked. Tested with animations off, not in the Safari app itself.*
- [ ] Firefox, a real phone and a screen reader. *Not tested.*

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
- [x] City list, with "This list has states, not cities" (suggested by Claude in Supreet's other chat, where Supreet was planning the prompts). *Tested for every city, and no city is a word in a company name.*
- [x] A typed state with none shows other states and says so. *Tests, and the real page.*
- [x] A state picked in the filter is respected, with a button to clear it (suggested by Claude in Supreet's other chat). *Tests, and the real page.*

### Two fixes
- [x] A broken CSV says what is wrong and doesn't blame the internet. *Tested with an extra comma, a missing file, the wrong file and no internet.*
- [x] Status filter reads the statuses from the CSV. *Tested by adding a new status, "Dormant".*

### Step 3: FileSure look
Mockups were approved by Supreet first, with four changes. Checked in Chrome with 31 searches at each of 320, 375, 768, 1000 and 1280 px.
- [ ] Their sharp logo. *`logo-dark.png` was not in the folder, checked again in step 8. `assets/logo.png` is a small, blurry crop from Supreet's screenshot until the real file is there.*
- [x] Their purple, Geist font and plus-sign background near the top only. *Compared with Supreet's screenshots.*
- [x] Shorter top on a laptop (suggested by Claude in Supreet's other chat). *5 full companies visible at 1280 x 800, up from about 2 in the mockup. After adding space above the heading (suggested by Claude in Supreet's other chat), 10 searches were measured and at least 4 show, even at 1440 x 721.*
- [x] On a phone, Search closes the keyboard and brings up the results (suggested by Claude in Supreet's other chat). *Search button, Enter and "Try" buttons, with a phone-sized Chrome. Not on a real phone.*
- [x] The search box doesn't move while typing (suggested by Claude in Supreet's other chat). *Measured after every letter of 4 searches.*
- [x] Each status has one colour everywhere, and bold shows what differs (suggested by Claude in Supreet's other chat). *Colours measured on more than 800 rows.*
- [x] New heading (suggested by Claude in Supreet's other chat). *Real page.*
- [x] "Company search" beside the logo with a thin line (Supreet's change). *Real page.*
- [x] Counts in the filters follow the search and the other filter. *Compared with counts taken straight from the CSV.*
- [x] Every message and filter, on phone and laptop. *Real page.*

### Step 4: the guide
Checked at 320, 375 and 1440 px in Chrome.
- [x] Three numbered dots: search, filters, same-name companies. *Real page.*
- [x] Each opens a short note with "Why it matters", one at a time. *Real page.*
- [x] Closes with Escape, the close button or a tap outside. *Real page. On a phone the outside tap doesn't press anything else.*
- [x] Dots never cover text or buttons. *Measured on 13 searches, with and without a filter.*
- [x] Dot 3 is hidden when no same-name group is shown. *Real page.*

### Step 5: compare
Checked at 320, 375 and 1440 px in Chrome.
- [x] Tick 2 or 3 companies, with a bar for the count, Compare and Clear. *Real page.*
- [x] Ticking never opens the row. *Real page.*
- [x] A fourth is refused, with the reason. *Real page.*
- [x] Side by side, with "Different" or "Same" on every line. *Values and differences compared with the CSV, including the longest ones.*
- [x] Picks stay when the search or filters change. *Real page.*
- [x] Guide and compare work with only a keyboard. *Tab, Space, Enter and Escape in the real page.*

### Step 6: old-name warning
- [x] One line, "Careful: now another company's name", under the old name. *Real page at 320, 375 and 1440 px, always on one line.*
- [x] Only where the old name really is another company's current name: 53 of 90. *All 600 rows on the page compared with a separate count from the CSV, and a new test.*
- [x] Search results and speed are unchanged. *All tests, and timed against the version before.*

### Step 7: shareable link
- [x] The web address remembers the search and filters. *15 searches and filter mixes opened again from their link on laptop and phone, and the results were identical.*
- [x] Odd links still work: unknown states, broken characters, very long text. *Real page.*
- [x] Reload keeps the search, and typing doesn't fill up the Back button. *Real page.*
- [x] Opening a link on the live website. *The same link checks, run on the live page at laptop and phone size.*

### Step 8: test everything again
- [x] All tests pass on a fresh copy of the project. *41 search tests, 2 name sweeps, 10,781 typos.*
- [x] Empty, wrong and very long searches. *31 searches at 8 screen sizes, no layout problems.*
- [x] Harder mistakes, on all 600 companies. *Always found: a mistake in every word, two in the first word, missing or extra spaces, swapped words, a wrong last digit.*
- [x] Every text is readable against its background, and every control has a name. *Measured in 8 states of the page.*
- [x] Slow internet. *At 50 KB a second the page shows after about 2 seconds and the companies after about 4.*
- [x] Nothing private in the files. *Searched for email addresses, keys and folder names.*
- [x] Before and after screenshots, laptop and phone.
- [ ] One unexplained miss. *In 2 of about 65 automatic phone runs, one tick right after opening another row didn't register. It didn't happen in about 300 recorded taps. Probably the tap landed while the list was still moving. Try it on a real phone.*

### Changes from practising the video (Supreet's ideas)
- [x] No companies until someone types or picks a state or status. *Real typing and clicks in Chrome at 320, 375 and 1280 px, and in Safari's engine at 375 and 1280 px.*
- [x] Emptying the box, with the Clear button or by deleting the text, clears the filters too. *Same checks.*
- [x] A link with only a state or status opens the companies. *Same checks. Since the centred start page, the filters are hidden until there are results, so this is the only way to filter with an empty box.*
- [x] Clicking a "Try" example clears the filters too. "Did you mean" keeps them. *Same checks.*
- [x] One line above the results says how they are sorted. *Compared with the real order in 240 searches. It also says when same names stay together, or that the list is A to Z or active first, because the plain rule isn't true there.*
- [x] The guide still fits. *Dot 1 is there at the start. Dot 2 comes in with the filters, and dot 3 with the first group of same-name companies.*
- [x] Everything from before still works. *All search tests, and the page checks run again on laptop and phone size.*

### Centred start page (Supreet's idea)
- [x] Heading, box and examples start in the middle, and move up in 0.3 seconds when someone types or clicks an example. *Measured in Chrome at 6 screen sizes.*
- [x] Typing during the move loses no letters, and changing your mind halfway turns it round smoothly. *Same checks.*
- [x] On a phone it sits higher, so the keyboard doesn't cover the box. *Worked out from usual keyboard heights. Not on a real phone.*
- [x] Links with a search or filter open straight at the results. *Position recorded from the first moment the page is drawn.*
- [x] No movement for people who turned motion off. *Same checks.*
- [x] Typing before the list has loaded works, and a list that fails to load still shows its message. *List held back and blocked on purpose.*
- [x] Search rules and plus signs unchanged. *Search files not touched. The top was compared with the live page, pixel by pixel.*

### Still to do
- [x] Step 2: this checklist
- [ ] Step 3: FileSure look. *Built. Only the sharp logo is missing, see below.*
- [x] Step 4: clear for first-time visitors, see above
- [x] Step 5: compare 2 or 3 companies side by side, see above
- [x] Step 6: warning when an old name is now another company's name, see above
- [x] Step 7: a link that remembers the search and filters, see above
- [x] Step 8: test everything again, see above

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
| The new warning line pushed one search back to 3 visible companies on a short laptop | AI, measuring after the change | Tighter spacing on short screens |
| Enter on a tick box opened the comparison and the same key press closed it again | AI, keyboard check in the real page | The key press is used only once |
| The compare bar covered the last few pixels of the page on a phone | AI, in the real page | More space at the bottom |
| "Amalgamated" spilled out of its box when comparing 3 companies on a phone | AI, in a screenshot | Smaller text, and no dot beside it there |
| The State list ran off the bottom of a short laptop screen and hid its "Show" button | AI, comparing with Supreet's screenshots | Two columns on a laptop |
| Filter buttons were cut off beside a long count on a phone, and the "Copy" button wrapped onto two lines | AI, in the real page | The count can drop below, and the button says "Copy number" |
| A picked state stayed on after the box was cleared, and hid companies from the next search | **Supreet**, practising for the video | Emptying the box clears the filters |
| In Safari's engine the new start page had a long blank stretch before the footer | AI, checking there after Chrome looked right | The page marks the start page itself, instead of a style rule Safari was slow to notice |
| The start page looked empty at the bottom, and number 2 stood alone there | **Supreet**, looking at the live page | Centred start page with only dot 1 |
| Active was green in some places and grey in others | Claude, in Supreet's other chat | One colour for each status |
| The top was so tall that only about 2 companies showed on a laptop | Claude, in Supreet's other chat | Shorter top |
| The "?" dropped onto its own line on a phone | AI, in a screenshot | It stays with the name |

## Wrong guesses found while planning "Did you mean"

| Typed | Wrong guess | What we did |
|---|---|---|
| Chennai | Chemicals or Chandika | Found by the AI. The city list, suggested by Claude in Supreet's other chat, solves it |
| Mahindra | Sahyadriya | Only happened when 3 wrong letters were allowed, so we rejected that rule |
| Chandigarh | Chandika | Same rejected rule. It is also in the city list |
| Nalco | Falconry | **Still happens**, shown as "Did you mean Falconry?" |
| Agra | Agro | Left off the city list on purpose, because Agro is in many names |
