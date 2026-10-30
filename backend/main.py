
import os
from datetime import datetime, timezone
from uuid import uuid4
from urllib.parse import urlparse

import requests
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from transformers import pipeline

# Load API key from backend/.env
load_dotenv()

FACT_CHECK_API_KEY = os.getenv("FACT_CHECK_API_KEY")

FACT_CHECK_URL = (
    "https://factchecktools.googleapis.com/v1alpha1/claims:search"
)

app = FastAPI(title="TrustLens API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:8080",
        "http://127.0.0.1:8080",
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


@app.post("/analyze")
def analyze(data: dict):
    text = str(data.get("text") or "").strip()

    if not text:
        return {
            "error": "Please enter some text to analyze."
        }

    # 1. Analyze sentiment.
    result = sentiment_analyzer(text[:512])[0]

    label = result["label"].lower()
    confidence = round(result["score"] * 100, 2)

    scores = {
        "positive": 0.0,
        "negative": 0.0,
        "neutral": 0.0,
    }

    if label in scores:
        scores[label] = confidence
    else:
        label = "neutral"
        scores[label] = confidence

    # 2. Retrieve published fact-checks.
    verification = search_fact_checks(text)

    claims = []
    related = []

    for review in verification["reviews"]:
        explanation = (
            f"Publisher's original rating: {review['rating']}. "
            f"Publisher: {review['publisher']}."
        )

        if review["reviewDate"]:
            explanation += f" Review date: {review['reviewDate']}."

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
                f"Review date: {review['reviewDate'] or 'Not provided'}. "
                "Open the original review to read its evidence "
                "and full conclusion."
            ),
            # No relevance score is calculated yet.
            "relevance": 0,
            "url": review["url"],
        })

    # 3. If no reviews are returned, do not invent a verdict.
    if not claims:
        if verification["status"] == "success":
            unverified_explanation = (
                "No matching published fact-check was found. "
                "This does not mean the claim is true or false."
            )
        else:
            unverified_explanation = verification["message"]

        claims.append({
            "text": text[:1000],
            "status": "unverified",
            "explanation": unverified_explanation,
            "sourceUrl": None,
        })

    if verification["status"] == "success":
        message = (
            "Sentiment analysis completed. "
            + verification["message"]
        )
    else:
        message = (
            "Sentiment analysis completed, but fact-checking "
            "could not be completed. "
            + verification["message"]
        )

    # 4. Return data expected by the TrustLens frontend.
    return {
        "id": str(uuid4()),
        "createdAt": datetime.now(timezone.utc).isoformat(),
        "isDemo": False,
        "title": text[:80],
        "input": {
            "type": "text",
            "text": text[:2000],
        },
        "sentiment": scores,
        "sentimentLabel": label,
        "sentimentConfidence": confidence,
        "message": message,
        "verificationStatus": verification["status"],
        "verificationMessage": verification["message"],
        "trustScore": None,
        "bias": None,
        "claims": claims,
        "source": {
            "domain": None,
            "reliability": None,
            "explanation": (
                "Source reliability has not been independently "
                "evaluated."
            ),
        },
        "factors": [],
        "related": related,
    }
