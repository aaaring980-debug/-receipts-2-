# Receipt Splitter 🧾🍺

A website that takes a picture of a receipt **from anywhere in the world**, finds the **alcohol charges**, and works out what's left to **claim as an expense**, including a fair share of the tax and gratuity.

**Private by design:** everything runs in your browser. Receipts and pictures are never uploaded, and no AI company (Claude, ChatGPT, etc.) is involved.

## What it does

- **Paste a picture** (Ctrl+V / ⌘+V or the *Paste picture* button), drag it in, choose a file, or paste text. PDFs work too.
- **Reads receipts in 47 languages**: all European languages (including Polish, Greek and Cyrillic), Spanish/Mexican, Portuguese, Turkish, Thai, Hindi, Chinese, Japanese, Korean and Vietnamese. Pick the language under *Receipt language*.
- **Understands receipt formats from around the world**:
  - prices like `1.234,56`, `1 234,56`, `1,23,456.00` (India), and `¥1,200` (no cents)
  - words for subtotal, tax, tip and total in many languages (IVA, MwSt, TVA, PTU, CGST/SGST, GCT, propina, Trinkgeld, napiwek, サービス料…)
  - tax that's **already included** in prices (European VAT, Mexican IVA)
  - **liquor-only taxes** (e.g. "VAT on Liquor" on Indian bills) are charged to the alcohol only
  - shows amounts in the receipt's own currency
- **Recognizes drinks** using a word list of 800+ drink words and brands across Europe, Latin America, the Caribbean, India, Thailand, China, Japan and Korea, plus drink sizes (oz, ml, cl, peg).
- **Optional built-in AI** for drinks the word list doesn't know (craft beer names, local brands). It runs **on your own computer** (see below).
- **Tells you when it's not sure**:
  - ✕ couldn't read it
  - ! double-check (blurry picture, numbers don't add up)
  - **yellow** items need you to choose *Drink* or *Not a drink*
  - **"?"** items aren't in the word list
- **Learns from you**: your corrections are remembered for future receipts.
- **Expense-claim view**: *Alcohol (removed)* vs *Claimable (without alcohol)*, with a **Copy claim summary** button.
- **Multiple receipts tab**: many pictures or multi-page PDFs at once, with a grand total.

## Files

| File | What it does |
|------|--------------|
| `index.html` | The page layout |
| `style.css` | Colours and layout (light and dark mode) |
| `app.js` | The website's behaviour: tabs, receipt cards, AI on/off, grand total |
| `parser.js` | Reads receipt text: prices, subtotal/tax/tip/total in many languages, the math, the quality check |
| `drinks.js` | **The word lists**: drinks, food and soft drinks in many languages. Easy to edit. |
| `ocr.js` | Reads text from pictures (Tesseract.js) and PDFs (pdf.js), in the chosen language |
| `ai.js` | The optional built-in AI (WebLLM running the open-source Qwen 2.5 model in the browser) |
| `tests/parser.test.js` | Automatic checks, including sample receipts from 9 countries |

## The built-in AI: what it is and what it isn't

- It's an **open-source AI model (Qwen 2.5)** that runs **inside your browser on your computer's graphics chip** (using WebGPU and the WebLLM library).
- **Nothing is sent anywhere.** No receipt, item name or picture leaves the computer. The only network use is the one-time download of the model files from Hugging Face (an open-source model library) and the program code from the jsDelivr CDN.
- It's **off by default**. Turn it on in the *Built-in AI* section. The first time it downloads about 1 GB (Standard) or 2 GB (Smarter), then loads from the browser's storage.
- It needs a **recent Chrome or Edge on a computer**. If it can't run, the site says so and works with the word list only.
- It is only asked about items the word list doesn't recognize. If it can't tell, the item turns yellow for you to decide.
- It's still AI, just local, so check it's allowed under your organization's policy before turning it on.

## Put it online with GitHub Pages (free)

1. Create a repository on GitHub and upload all the files above (keep `tests` as a folder).
2. **Settings → Pages**: *Deploy from a branch*, branch `main`, folder `/ (root)`, then **Save**.
3. After a minute or two the site is live at `https://<your-username>.github.io/<repository-name>/`.

When you update files, upload them with **exactly the same names** so they replace the old ones (watch out for downloads renamed like `app (1).js`). Then press **Ctrl+F5** on the site to load the new version.

## Making changes

- **Add drink words or brands** (any language): edit `drinks.js`. Food that contains an alcohol word ("beer battered fish") goes in `FOOD`.
- **Your own corrections** are stored in the browser under *Customize alcohol keywords*. Copy them into `drinks.js` to share them with your whole team.
- **Add a receipt language**: add a line to `LANGUAGES` in `ocr.js` (Tesseract language codes).
- **Add a word for tax, tip or total**: edit `IS_TAX`, `IS_TIP` or `IS_TOTAL` in `parser.js`.
- **Change the AI models offered**: edit `MODELS` in `ai.js` (any WebLLM model ID).

Run the tests after changing `parser.js` or `drinks.js` (needs [Node.js](https://nodejs.org)):

```bash
node tests/parser.test.js
```

GitHub also runs them automatically on every upload (see the **Actions** tab).

## How the math works

```
alcohol subtotal   = sum of ticked items
claimable subtotal = everything else
tax       = subtotal × tax rate              (0 when tax is already included in prices;
                                              liquor-only tax goes entirely to the alcohol)
gratuity  = subtotal × tip rate              (the receipt's tip ÷ its subtotal, so it's shared proportionally)
total     = subtotal + tax + gratuity
```

## How pictures are read

1. **Find the receipts:** bright, colourless areas are receipt paper, so two receipts side by side are read separately.
2. **Clean up:** grey paper, shadows and screen stripes are turned into crisp black-on-white text.
3. **Read several ways** and keep the reading whose items add up to the printed subtotal or total.
4. **Compare readings line by line** to fix misread prices and drink names.
