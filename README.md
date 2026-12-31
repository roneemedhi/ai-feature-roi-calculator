# AI Feature ROI Calculator

> Before you build the AI feature, put its cost and expected return on one page.

AI features often get approved on a demo and a hunch. This calculator helps you estimate what a feature may cost to run, what value it needs to create, and whether the investment case holds up before engineering time is committed.

🚀 **Live Interactive Demo:** [Launch App](https://roi.productbyronee.me)  
🌐 **Full Executive Portfolio:** [productbyronee.me](https://productbyronee.me)

If this helps your work, a star helps other builders find it.

![AI Feature ROI Calculator home screen, Should you build that AI feature, with cost and benefit break-even chart](docs/preview-desktop.jpg)

![Phone preview](docs/preview-phone.jpg)

## Who it is for

Product managers, founders and finance partners deciding whether an AI feature is worth building, pricing or continuing.

## What it does

- First-pass ROI and payback estimate from your own usage, cost and benefit assumptions.
- Break-even view, so you can see the adoption or benefit level the case depends on.
- Sensitivity thinking, change one assumption at a time and see which one moves the answer.
- Full model, with sensitivity analysis, 12-month projection and CSV export, enquiry only.
- Inputs stay in your browser, nothing is uploaded, no sign-up.
- Light and dark themes that follow your system preference, no 3D walkthrough, because an accuracy-first calculator is clearer as numbers and a chart than as a spatial orbit, and plain-English explanations when an input is clamped to the 0 to 1,000,000 range. The pre-filled numbers are fictional demo assumptions.

## What to try first

1. Enter the feature's expected usage and running cost.
2. Add the value you expect it to create, in revenue, time saved or cost avoided.
3. Read the estimate as a decision aid, not a forecast. Change one assumption at a time.

## Worked example

Example, illustrative only: a support summary feature handles 10,000 cases a month. Running cost is ₹40,000 a month. If it saves 2 minutes per case and loaded time costs ₹600 an hour, time saved is about 333 hours, worth about ₹2,00,000. On those assumptions the case clears running cost, but if adoption is only 20 percent, value falls to about ₹40,000 and the case is at break-even. Change adoption first, that is the assumption to test.

## Status

Free basic calculator. The full model is listed at ₹499, enquiry only while payments are paused, with no payment link in the app. Enquire via [productbyronee.me](https://productbyronee.me).

## Run locally

Static site, no build step. Serve the folder with any static server, for example `python3 -m http.server 8000`, then visit http://localhost:8000. Tests: `node --test tests/*.test.mjs`.

## Tech stack

HTML, CSS and JavaScript, static site on Cloudflare Pages. No backend, no database.

## Contributing

Issues and pull requests are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) first, keep changes focused, and describe how you tested them. Never commit secrets, API keys or personal information.

## Licence

MIT, see [LICENSE](LICENSE).
