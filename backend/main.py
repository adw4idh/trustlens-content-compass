
import os
import re
from datetime import datetime, timezone
from urllib.parse import urlparse
from uuid import uuid4

import requests
from bs4 import BeautifulSoup
from dotenv import load_dotenv
from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from transformers import pipeline

from auth import router as auth_router, get_current_user
import time


# Load API key from backend/.env
load_dotenv()

FACT_CHECK_API_KEY = os.getenv("FACT_CHECK_API_KEY")

FACT_CHECK_URL = (
    "https://factchecktools.googleapis.com/v1alpha1/claims:search"
)

app = FastAPI(title="TrustLens API")
app.include_router(auth_router)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:8080",
        "http://127.0.0.1:8080",
        "http://localhost:8081",
        "http://127.0.0.1:8081",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Sentiment analysis using RoBERTa
sentiment_analyzer = pipeline(
    "sentiment-analysis",
    model="cardiffnlp/twitter-roberta-base-sentiment-latest",
)


@app.get("/")
def home():
    return {
        "message": "TrustLens backend is running!",
        "fact_check_configured": bool(FACT_CHECK_API_KEY),
    }


def classify_publisher_rating(rating):
    """
    Interpret common published fact-check ratings conservatively.
    This interprets the publisher's rating; it does not independently
    verify the user's exact claim.
    """
    rating = " ".join((rating or "").lower().strip().split())

    supported_ratings = {
        "true",
        "mostly true",
        "correct",
        "accurate",
        "mostly correct",
        "largely true",
        "completely true",
        "fully true",
        "verified",
    }

    contradicted_ratings = {
        "false",
        "mostly false",
        "incorrect",
        "pants on fire",
        "fake",
        "not true",
        "largely false",
        "completely false",
        "entirely false",
        "false claim",
        "debunked",
    }

    if rating in supported_ratings:
        return "supported"

    if rating in contradicted_ratings:
        return "contradicted"

    contradiction_phrases = [
        "this is not true",
        "this is false",
        "there is no evidence that",
        "there is no evidence to support",
        "no evidence supports",
        "the claim is false",
        "this claim is false",
        "the claim is incorrect",
        "the claim is not true",
        "does not cause",
        "is not linked to",
        "is not associated with",
        "is not responsible for",
        "has been debunked",
    ]

    if any(phrase in rating for phrase in contradiction_phrases):
        return "contradicted"

    support_phrases = [
        "the claim is true",
        "the claim is correct",
        "this claim is true",
        "this claim is correct",
    ]

    if any(phrase in rating for phrase in support_phrases):
        return "supported"

    # Ambiguous, mixed, misleading, and partial ratings remain unverified.
    return "unverified"


def detect_bias(text):
    """
    Simple rule-based screening for potentially biased wording.
    This does not determine whether a statement is true or false.
    """
    lower_text = text.lower()

    loaded_words = [
        "disgusting",
        "evil",
        "traitor",
        "ridiculous",
        "outrageous",
        "shameful",
        "corrupt",
        "disastrous",
        "horrible",
        "wonderful",
        "brilliant",
        "idiotic",
    ]

    absolute_words = [
        "always",
        "never",
        "everyone",
        "nobody",
        "undeniable",
        "guaranteed",
        "completely",
        "obviously",
        "impossible",
    ]

    generalization_phrases = [
        "those people",
        "these people",
        "all politicians",
        "all journalists",
        "all immigrants",
        "all scientists",
        "all companies",
    ]

    found_loaded = [
        word
        for word in loaded_words
        if re.search(r"\b" + re.escape(word) + r"\b", lower_text)
    ]

    found_absolute = [
        word
        for word in absolute_words
        if re.search(r"\b" + re.escape(word) + r"\b", lower_text)
    ]

    found_generalizations = [
        phrase
        for phrase in generalization_phrases
        if phrase in lower_text
    ]

    indicators = []

    if found_loaded:
        indicators.append({
            "type": "loaded_language",
            "description": "Potentially emotionally loaded wording",
            "examples": found_loaded,
        })

    if found_absolute:
        indicators.append({
            "type": "absolute_language",
            "description": "Absolute or categorical wording",
            "examples": found_absolute,
        })

    if found_generalizations:
        indicators.append({
            "type": "generalization",
            "description": "Potentially broad group generalizations",
            "examples": found_generalizations,
        })

    score = min(
        100,
        len(found_loaded) * 15
        + len(found_absolute) * 10
        + len(found_generalizations) * 15,
    )

    if score >= 40:
        level = "high"
    elif score >= 15:
        level = "moderate"
    else:
        level = "low"

    return {
        "score": score,
        "level": level,
        "indicators": indicators,
        "explanation": (
            "This heuristic score reflects selected wording patterns "
            "only. It is not proof of bias, intent, or falsehood."
        ),
    }


def search_fact_checks(query):
    """
    Search Google Fact Check Tools for existing published reviews.
    A returned review may concern a related claim rather than the
    exact text submitted by the user.
    """
    if not FACT_CHECK_API_KEY:
        return {
            "status": "not_configured",
            "reviews": [],
            "message": (
                "Fact-checking API key is missing. "
                "Configure FACT_CHECK_API_KEY in backend/.env."
            ),
        }

    try:
        response = requests.get(
            FACT_CHECK_URL,
            params={
                "query": query[:500],
                "key": FACT_CHECK_API_KEY,
                "pageSize": 10,
            },
            timeout=20,
        )

        response.raise_for_status()
        data = response.json()

        reviews = []
        seen_reviews = set()

        for claim in data.get("claims", []):
            claim_text = claim.get("text") or query
            claimant = claim.get("claimant") or "Not specified"
            claim_date = claim.get("claimDate")

            for review in claim.get("claimReview", []):
                publisher_info = review.get("publisher") or {}

                publisher = (
                    publisher_info.get("name")
                    or publisher_info.get("site")
                    or "Unknown publisher"
                )

                rating = (
                    review.get("textualRating")
                    or "Rating not provided"
                )

                review_url = review.get("url")

                if not review_url:
                    continue

                # Remove duplicate reviews with the same URL.
                review_key = (
                    review_url.split("?")[0].rstrip("/").lower()
                )

                if review_key in seen_reviews:
                    continue

                seen_reviews.add(review_key)

                review_title = (
                    review.get("title")
                    or "Published fact-check"
                )

                review_date = review.get("reviewDate")
                publisher_domain = urlparse(review_url).netloc

                reviews.append({
                    "text": claim_text,
                    "claimant": claimant,
                    "claimDate": claim_date,
                    "publisher": publisher,
                    "publisherDomain": publisher_domain,
                    "rating": rating,
                    "reviewTitle": review_title,
                    "reviewDate": review_date,
                    "url": review_url,
                    "status": classify_publisher_rating(rating),
                })

        return {
            "status": "success",
            "reviews": reviews,
            "message": (
                "Published fact-checks retrieved successfully."
                if reviews
                else "No matching published fact-check was found."
            ),
        }

    except requests.RequestException:
        return {
            "status": "unavailable",
            "reviews": [],
            "message": (
                "The fact-checking service could not be reached. "
                "Check your internet connection, API key, "
                "Google Cloud API configuration, and quota."
            ),
        }

    except (ValueError, TypeError):
        return {
            "status": "unavailable",
            "reviews": [],
            "message": (
                "The fact-checking service returned an "
                "unexpected response."
            ),
        }


def extract_article_from_url(url):
    """Fetch an article and filter common webpage clutter."""
    try:
        parsed_url = urlparse(url)

        if parsed_url.scheme not in ("http", "https"):
            return {
                "success": False,
                "message": "Only HTTP and HTTPS URLs are supported.",
            }

        if not parsed_url.hostname:
            return {
                "success": False,
                "message": "The URL does not contain a valid hostname.",
            }

        response = requests.get(
            url,
            headers={
                "User-Agent": (
                    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                    "AppleWebKit/537.36 (KHTML, like Gecko) "
                    "Chrome/131.0.0.0 Safari/537.36"
                )
            },
            timeout=15,
            allow_redirects=True,
        )
        response.raise_for_status()

        soup = BeautifulSoup(response.text, "html.parser")

        title_tag = soup.find("title")
        title = (
            title_tag.get_text(" ", strip=True)
            if title_tag else "Untitled article"
        )

        # Remove elements that normally do not contain article text.
        for element in soup([
            "script", "style", "nav", "footer", "header",
            "aside", "noscript", "form", "button", "svg",
            "figure", "figcaption", "picture",
        ]):
            element.decompose()

        # Remove common navigation, advertising and subscription containers.
        clutter_pattern = re.compile(
            r"subscribe|subscription|paywall|newsletter|"
            r"breadcrumb|social-share|share-buttons|"
            r"advertisement|cookie-banner|related-articles|"
            r"recommended-stories|author-bio|photo-credit",
            re.IGNORECASE,
        )

        for element in list(soup.find_all(True)):
            if not getattr(element, "attrs", None):
                continue

            identifier = " ".join([
                str(element.attrs.get("id", "")),
                " ".join(element.attrs.get("class", []))
                if isinstance(element.attrs.get("class"), list)
                else str(element.attrs.get("class", "")),
                str(element.attrs.get("aria-label", "")),
            ])

            if clutter_pattern.search(identifier):
                element.decompose()

        # Prefer the article container over the entire webpage.
        article = soup.find("article")
        if article is None:
            article = soup.find("main")
        if article is None:
            article = soup.body or soup

        unwanted_phrases = (
            "your active subscription",
            "subscription benefits",
            "account settings",
            "need help with your subscription",
            "unlock these with subscription",
            "sign in to continue",
            "read more stories",
            "download our app",
            "accept all cookies",
            "manage your preferences",
            "advertisement",
            "photo credit:",
            "image credit:",
            "file photo",
            "getty images",
            "follow us on",
        )

        paragraphs = []
        seen_paragraphs = set()

        for paragraph in article.find_all("p"):
            paragraph_text = " ".join(
                paragraph.get_text(" ", strip=True).split()
            )

            if len(paragraph_text) < 35:
                continue

            lower_text = paragraph_text.lower()

            if any(
                phrase in lower_text
                for phrase in unwanted_phrases
            ):
                continue

            if lower_text.count("subscription") >= 2:
                continue

            if lower_text.startswith((
                "read more:", "also read:", "photo:", "caption:"
            )):
                continue

            normalized = lower_text

            if normalized in seen_paragraphs:
                continue

            seen_paragraphs.add(normalized)
            paragraphs.append(paragraph_text)

        article_text = "\n\n".join(paragraphs)

        if len(article_text) < 100:
            return {
                "success": False,
                "message": (
                    "Could not extract enough clean article text. "
                    "The site may require a subscription or use content "
                    "that automated extraction cannot access. "
                    "Please paste the article text instead."
                ),
            }

        return {
            "success": True,
            "title": title,
            "domain": parsed_url.hostname,
            "text": article_text,
            "message": (
                "Article text extracted; some webpage clutter may remain."
            ),
        }

    except requests.RequestException:
        return {
            "success": False,
            "message": (
                "Could not retrieve this webpage. "
                "Check the URL or paste the article text instead."
            ),
        }

    except (ValueError, TypeError):
        return {
            "success": False,
            "message": (
                "The webpage could not be processed. "
                "Please paste the article text."
            ),
        }


def search_reference_sources(query, max_results=5):
    """
    Retrieve related news articles using Google News RSS.
    These are coverage leads, not proof that a claim is true.
    """
    import re
    import xml.etree.ElementTree as ET
    from urllib.parse import quote

    stop_words = set("""
        the a an and or but if then than that this these those is are was
        were be been being of to in on for by from with as at into about
        which who what when where how it its their they them we our you
        your can could may might will would should has have had do does did
        not no also more most some such very each both all any other another
        according reported states stated claim claims news latest says said
        after before during over under into its their
    """.split())

    words = re.findall(r"[a-z0-9]+", str(query).lower())
    terms = list(dict.fromkeys(
        word for word in words
        if len(word) >= 3 and word not in stop_words
    ))

    if len(terms) < 2:
        return {
            "status": "unavailable",
            "sources": [],
            "message": "Not enough distinctive terms to search for related news.",
            "sourceWarnings": [],
        }

    limit = max(1, min(int(max_results), 10))

    # Use distinctive terms to search for coverage of the same event.
    search_terms = terms[:8]
    search_query = " ".join(search_terms)

    url = (
        "https://news.google.com/rss/search?q="
        + quote(search_query)
        + "&hl=en-IN&gl=IN&ceid=IN:en"
    )

    try:
        response = requests.get(
            url,
            timeout=20,
            headers={"User-Agent": "Mozilla/5.0 TrustLens/1.0"},
        )
        response.raise_for_status()
        root = ET.fromstring(response.content)

    except Exception as exc:
        return {
            "status": "unavailable",
            "sources": [],
            "message": "Google News RSS search failed.",
            "sourceWarnings": [
                "Google News RSS error: " + type(exc).__name__
            ],
        }

    sources = []
    seen_urls = set()
    query_terms = set(terms)

    for item in root.findall(".//item"):
        title = (item.findtext("title") or "").strip()
        article_url = (item.findtext("link") or "").strip()
        source_element = item.find("source")
        publisher = (
            (source_element.text or "").strip()
            if source_element is not None
            else ""
        )
        published_at = (item.findtext("pubDate") or "").strip() or None

        if not title or not article_url or article_url in seen_urls:
            continue

        if not article_url.startswith(("https://", "http://")):
            continue

        title_terms = set(re.findall(r"[a-z0-9]+", title.lower()))
        overlap = query_terms & title_terms
        denominator = min(len(query_terms), len(title_terms))
        relevance = (
            round(100 * len(overlap) / denominator)
            if denominator else 0
        )

        # If the RSS source field is missing, infer publisher from title suffix.
        if not publisher and " - " in title:
            publisher = title.rsplit(" - ", 1)[-1].strip()

        seen_urls.add(article_url)
        sources.append({
            "title": title,
            "excerpt": (
                "Related news result from Google News RSS. "
                "Open the article and assess its evidence independently."
            ),
            "url": article_url,
            "publisher": publisher or "News publisher",
            "sourceType": "news",
            "publishedAt": published_at,
            "relevance": relevance,
        })

    sources.sort(
        key=lambda item: item["relevance"],
        reverse=True,
    )

    # Keep reasonably similar headlines and avoid overwhelming the results page.
    filtered = [
        item for item in sources
        if item["relevance"] >= 15
    ][:limit]

    return {
        "status": "success" if filtered else "unavailable",
        "sources": filtered,
        "message": (
            "Related news coverage found. Search relevance does not "
            "prove that articles independently confirm the claim."
            if filtered else
            "Google News returned no sufficiently similar headlines."
        ),
        "sourceWarnings": [],
    }

def extract_candidate_claims(text, max_claims=5):
    """Select candidate factual statements while filtering obvious clutter and opinion."""
    paragraphs = re.split(r"\n\s*\n", text)

    unwanted_phrases = (
        "your active subscription",
        "subscription benefits",
        "account settings",
        "need help with your subscription",
        "unlock these with subscription",
        "sign in to continue",
        "read more stories",
        "download our app",
        "advertisement",
        "photo credit:",
        "image credit:",
        "follow us on",
        "privacy policy",
        "terms and conditions",
    )

    opinion_phrases = (
        "ring truer than before",
        "set to make history",
        "the law is the launchpad",
        "remains grounded",
        "is the launchpad",
        "risk being propelled",
        "race to explore",
    )

    candidates = []
    seen = set()

    for paragraph in paragraphs:
        paragraph = " ".join(paragraph.split()).strip()

        if not paragraph:
            continue

        # Skip publication timestamps and standalone page metadata.
        if re.match(
            r"^(published|updated|last updated)\s*[-:–—]",
            paragraph,
            re.IGNORECASE,
        ):
            continue

        # Protect initials from being mistaken for sentence endings.
        protected = paragraph.replace("A.P.J.", "APJ_INITIALS_TOKEN")
        protected = protected.replace("U.N.", "UN_INITIALS_TOKEN")

        sentences = re.split(r"(?<=[.!?])\s+", protected)

        for sentence in sentences:
            sentence = sentence.replace(
                "APJ_INITIALS_TOKEN", "A.P.J."
            )
            sentence = sentence.replace(
                "UN_INITIALS_TOKEN", "U.N."
            )
            sentence = " ".join(sentence.split()).strip()
            lower = sentence.lower()

            if len(sentence) < 40 or len(sentence) > 500:
                continue

            if any(phrase in lower for phrase in unwanted_phrases):
                continue

            if any(phrase in lower for phrase in opinion_phrases):
                continue

            if lower.count("subscription") >= 2:
                continue

            if lower.startswith((
                "subscribe",
                "sign in",
                "log in",
                "read more:",
                "also read:",
                "photo:",
                "caption:",
            )):
                continue

            if re.match(
                r"^(photo|image|file photo|representational image|"
                r"advertisement|related stories)\b",
                lower,
            ):
                continue

            normalized = re.sub(r"\s+", " ", lower)

            if normalized in seen:
                continue

            seen.add(normalized)
            candidates.append(sentence)

    # Prefer statements containing dates, numbers, or factual reporting verbs.
    factual_verbs = (
        "establishes", "prohibits", "ratified", "enacted",
        "approved", "reported", "confirmed", "announced",
        "published", "contains", "requires", "states",
        "conducted", "provides", "created", "signed",
        "launched", "discovered", "found", "was", "were",
        "has", "have", "had", "is", "are",
    )

    def factual_priority(sentence):
        lower = sentence.lower()
        score = 0

        if re.search(
            r"\b(?:19|20)\d{2}\b|\b\d+(?:\.\d+)?%?\b",
            sentence,
        ):
            score += 2

        if any(
            re.search(r"\b" + re.escape(verb) + r"\b", lower)
            for verb in factual_verbs
        ):
            score += 2

        if re.search(
            r"\b(treaty|legislation|law|mission|government|"
            r"organization|organisation|agency|study|report)\b",
            lower,
        ):
            score += 1

        return score

    candidates.sort(key=factual_priority, reverse=True)

    return candidates[:max_claims]


@app.post("/analyze")
def analyze(data: dict, user=Depends(get_current_user)):
    text = str(data.get("text") or "").strip()
    article_url = str(data.get("url") or "").strip()

    article_title = None
    article_domain = None

    # If a URL was supplied, retrieve the article text first.
    if article_url:
        extraction = extract_article_from_url(article_url)

        if not extraction["success"]:
            return {
                "error": extraction["message"]
            }

        text = extraction["text"]
        article_title = extraction["title"]
        article_domain = extraction["domain"]

    if not text:
        return {
            "error": "Please enter article text or provide an article URL."
        }

    # 1. Analyze sentiment and retrieve scores for all three classes.
    raw_results = sentiment_analyzer(text[:512], top_k=None)

    if raw_results and isinstance(raw_results[0], dict):
        all_results = raw_results
    else:
        all_results = raw_results[0] if raw_results else []

    scores = {
        "positive": 0.0,
        "negative": 0.0,
        "neutral": 0.0,
    }

    for item in all_results:
        sentiment_class = item["label"].lower()

        if sentiment_class in scores:
            scores[sentiment_class] = round(
                item["score"] * 100, 2
            )

    label = max(scores, key=scores.get)
    confidence = scores[label]

    # 2. Extract candidate claims and search for published fact-checks.
    candidate_claims = extract_candidate_claims(
        text,
        max_claims=5,
    )

    if not candidate_claims and text:
        candidate_claims = [text[:500]]

    verification_results = [
        search_fact_checks(candidate)
        for candidate in candidate_claims
    ]

    # Combine published reviews while removing duplicate URLs.
    combined_reviews = []
    seen_review_urls = set()

    for result in verification_results:
        for review in result["reviews"]:
            review_url = review.get("url", "")

            if review_url and review_url not in seen_review_urls:
                seen_review_urls.add(review_url)
                combined_reviews.append(review)

    successful_search = any(
        result["status"] == "success"
        for result in verification_results
    )

    if successful_search:
        verification = {
            "status": "success",
            "reviews": combined_reviews,
            "message": (
                "Published fact-checks retrieved successfully."
                if combined_reviews
                else (
                    "No matching published fact-check was found "
                    "for the extracted candidate claims."
                )
            ),
        }
    else:
        verification = {
            "status": (
                verification_results[0]["status"]
                if verification_results
                else "unavailable"
            ),
            "reviews": [],
            "message": (
                verification_results[0]["message"]
                if verification_results
                else "No candidate claims could be extracted."
            ),
        }

    bias_result = detect_bias(text)
    claims = []
    related = []

    # Add claims from published fact-check reviews.
    for review in verification["reviews"]:
        explanation = (
            f"Publisher's original rating: {review['rating']}. "
            f"Publisher: {review['publisher']}."
        )

        if review["reviewDate"]:
            explanation += (
                f" Review date: {review['reviewDate']}."
            )

        if review["claimant"] != "Not specified":
            explanation += (
                f" Claim attributed to: {review['claimant']}."
            )

        explanation += (
            " This is the publisher's assessment of the listed claim. "
            "Check the original review to see whether it applies "
            "to your exact statement."
        )

        claims.append({
            "text": review["text"],
            "status": review["status"],
            "explanation": explanation,
            "sourceUrl": review["url"],
        })

        related.append({
            "title": review["reviewTitle"],
            "publisher": review["publisher"],
            "summary": (
                f"Publisher's rating: {review['rating']}. "
                f"Review date: "
                f"{review['reviewDate'] or 'Not provided'}. "
                "Open the original review to read its evidence "
                "and full conclusion."
            ),
            "relevance": 0,
            "url": review["url"],
            "sourceType": "fact_check",
            "publishedAt": review["reviewDate"],
        })

    # 3. Search supplementary news and research sources.
    # These sources are evidence leads, not automatic verdicts.
    existing_urls = {
        item.get("url")
        for item in related
        if item.get("url")
    }

    reference_count = 0

    for candidate in candidate_claims[:3]:
        reference_result = search_reference_sources(
            candidate,
            max_results=3,
        )

        if reference_result["status"] != "success":
            continue

        for source in reference_result["sources"]:
            source_url = source.get("url")

            if not source_url or source_url in existing_urls:
                continue

            related.append({
                "title": source["title"],
                "publisher": source.get(
                    "publisher",
                    "Evidence source",
                ),
                "summary": source.get("excerpt", ""),
                "relevance": source.get("relevance", 0),
                "url": source_url,
                "sourceType": source.get(
                    "sourceType",
                    "supplementary_reference",
                ),
                "publishedAt": source.get("publishedAt"),
            })

            existing_urls.add(source_url)
            reference_count += 1

            # Keep the response reasonably sized.
            if reference_count >= 5:
                break

        if reference_count >= 5:
            break

    # 4. If no reviews are returned, show candidate claims as unverified.
    if not claims:
        if verification["status"] == "success":
            unverified_explanation = (
                "No matching published fact-check was found for "
                "this candidate statement. This does not mean "
                "the statement is true or false."
            )
        else:
            unverified_explanation = (
                "This candidate statement could not be checked because "
                + verification["message"]
            )

        for candidate in candidate_claims:
            claims.append({
                "text": candidate,
                "status": "unverified",
                "explanation": unverified_explanation,
                "sourceUrl": None,
            })

    # 5. Return data expected by the TrustLens frontend.
    return {
        "id": str(uuid4()),
        "createdAt": datetime.now(timezone.utc).isoformat(),
        "isDemo": False,
        "title": article_title or text[:80],
        "input": (
            {
                "type": "url",
                "url": article_url,
            }
            if article_url
            else {
                "type": "text",
                "text": text[:2000],
            }
        ),
        "sentiment": scores,
        "sentimentLabel": label,
        "sentimentConfidence": confidence,
        "message": verification["message"],
        "verificationStatus": verification["status"],
        "verificationMessage": verification["message"],
        "trustScore": None,
        "bias": bias_result,
        "claims": claims,
        "source": {
            "domain": article_domain,
            "reliability": None,
            "explanation": (
                f"Article retrieved from {article_domain}. "
                "Source reliability has not been independently evaluated."
                if article_domain
                else (
                    "Source reliability has not been independently "
                    "evaluated."
                )
            ),
        },
        "factors": [],
        "related": related,
    }
