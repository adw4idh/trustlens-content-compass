# Trustlens Content Compass

TrustLens — AI-Driven Content Trustworthiness and Bias Assessment

Build a modern, responsive web application called TrustLens, an AI-powered platform that helps users assess the trustworthiness and potential bias of online content.

1. Design and Theme

Create a professional SaaS-style interface inspired by modern AI analytics dashboards.

App name: TrustLens

Tagline: “See Beyond the Headlines.”

Theme: Clean white and light grey background with deep navy blue, indigo, and subtle cyan accents.

Use rounded cards, soft shadows, subtle gradients, and clean typography.

Use Lucide icons.

Make the website responsive for laptops, tablets, and mobile devices.

Avoid excessive animations and unnecessary decorative elements.

Keep the interface simple enough for a college project demonstration.

2. Main Navigation

Create a left sidebar with:

TrustLens logo and name

Dashboard

Analyze Content

Analysis History

About the Project

Settings

At the bottom, display “AI-Powered Content Analysis”.

3. Dashboard Page

At the top, show:

Welcome to TrustLens
“Analyze online content to understand its trustworthiness, sentiment, and potential bias.”

Add a prominent content analysis card with three input options:

Text — paste news or article text.

URL — enter an article link.

Image — upload a screenshot of an article.

For text input, provide a large textarea with the placeholder:
“Paste the news article or content you want to analyze…”

For URL input, provide a URL input field.

For image input, provide an image upload area with drag-and-drop styling.

Include a primary button:
Analyze Content

Add a note below the button:
“Analysis results depend on the available content and verification sources.”

4. Analysis Results Page

After the user clicks “Analyze Content”, display a visually clear results dashboard.

A. Overall Trust Score

Create a large circular score indicator displaying a score out of 100.

Example demonstration result: 78/100.

Display a label such as:
“Moderate to High Trust”

Use these example score ranges:

80–100: Higher Trust

60–79: Moderate Trust

40–59: Low Confidence

0–39: Very Low Trust

Clearly label these as demonstration scoring rules until a real scoring model is connected.

B. Sentiment Analysis

Display a card showing:

Positive

Negative

Neutral

Use a horizontal bar or simple chart to visualize the sentiment distribution.

C. Bias Detection

Create a bias analysis card showing:

Potential bias level

Detected language patterns

Short explanation of why the content may appear biased

Do not claim that the system can definitively determine a person's intentions.

D. Claim Verification

Show important claims extracted from the content in a list.

Each claim should have a status:

Supported

Contradicted

Unverified

For each claim, display a short explanation and a reference-source link when available.

If no real verification service is connected, show “Demo result — verification not connected” rather than presenting invented findings as verified facts.

E. Source Reliability

Display:

Article source or domain

Source reliability indicator

Explanation of the available evidence

If the source cannot be checked, show “Source reliability unavailable”.

F. Explainable AI

Add a section titled “Why this result?”

Explain the factors that contributed to the result in simple language, such as:

Language patterns

Sentiment indicators

Potentially biased wording

Claim verification results

Source information availability

Only show factors actually produced by the connected analysis system. For demo data, label the explanation as illustrative.

G. Related Trusted Sources

Show a list of related articles from trusted sources, including:

Article title

Publisher

Short summary

Similarity or relevance indicator

Open Article link

Do not generate fake article URLs. Use real retrieved sources when a backend is connected. Otherwise, clearly mark the section as sample data.

5. Analysis History

Create a history page with a table containing:

Article title or input type

Date analyzed

Trust score

Analysis status

View Results action

Use local storage only for demo history, and explain that it is stored in the current browser.

Include a clear-history option with a confirmation dialog.

6. About the Project

Add a page describing TrustLens as an academic project that aims to assess online content using AI and NLP techniques.

Include these proposed components:

RoBERTa-based contextual text analysis

Sentiment analysis

Bias detection

Claim extraction and verification

Source reliability assessment

Trust score generation

Explainable AI

Retrieval and ranking of related trusted sources

Mention that the platform is intended to support users in evaluating information, not replace independent judgment or authoritative fact-checking.

7. Functional Requirements

Text, URL, and image input tabs must work.

The textarea must accept user input.

Image upload must display a preview.

The Analyze Content button must validate input and show a loading state.

Display a results page after analysis.

Include a button to return to the dashboard.

Add a button to analyze another article.

Add a print or download report option.

Make navigation functional.

Add empty states, error messages, and loading indicators.

Use reusable React components and clean TypeScript code.

8. Technology

Use:

React

TypeScript

Tailwind CSS

shadcn/ui components

Lucide React icons

Recharts for charts where useful

Build the frontend first. Keep the analysis logic separate from the UI so a Python FastAPI backend can be connected later.

For now, use clearly labeled demonstration data for the analysis results. Do not pretend that RoBERTa, fact-checking, or source verification is running until the actual backend is connected.

9. Final Experience

The finished application should look like a polished AI research project suitable for a BTech Computer Science final-year project demonstration.

Prioritize a clean dashboard, intuitive navigation, visually appealing trust scores, readable analysis explanations, and a smooth workflow from entering content to viewing results.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://trustlens-content-compass.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/d6bebd8c-00af-5f7a-9825-9cb7ebe7bcef).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
