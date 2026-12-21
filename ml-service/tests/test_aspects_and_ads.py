import unittest
from app.services.aspects import analyze_aspects
from app.services.ad_generator import _build_template_ad
from app.schemas import AdGenerationRequest, AspectEvidence


class TestAspectsAndAds(unittest.TestCase):
    def test_whole_word_and_negation(self):
        reviews = [
            {
                "review_id": "r1",
                "rating": 2,
                "text": "The quality is not good and the zipper broke quickly. Comfort is great though.",
            },
            {
                "review_id": "r2",
                "rating": 5,
                "text": "True to size, soft fabric, and fast shipping. No shrinkage after washing.",
            },
            {
                "review_id": "r3",
                "rating": 3,
                "text": "Fits great in the waist, but runs small in the length.",
            },
        ]
        result = analyze_aspects(reviews)
        by_aspect = {a["aspect"]: a for a in result["aspects"]}

        self.assertEqual(by_aspect["quality"]["negative"], 1)
        self.assertEqual(by_aspect["comfort"]["positive"], 2)
        self.assertEqual(by_aspect["material"]["positive"], 1)
        self.assertEqual(by_aspect["delivery"]["positive"], 1)
        self.assertEqual(by_aspect["durability"]["positive"], 1)
        self.assertEqual(by_aspect["size"]["mixed"], 1)
        self.assertTrue(len(result["limitations"]) >= 2)

    def test_template_ad_is_explicitly_labelled_and_grounded(self):
        req = AdGenerationRequest(
            product_id="B0000AT7N2",
            tone="professional",
            output_format="product_description",
            review_count=42,
            average_rating=4.5,
            positive_percentage=88.1,
            evidence=[
                AspectEvidence(
                    aspect="durability",
                    positive_mentions=20,
                    total_mentions=22,
                    sample_quotes=["Held up well to work environment."],
                ),
                AspectEvidence(
                    aspect="comfort",
                    positive_mentions=18,
                    total_mentions=19,
                    sample_quotes=["All-day comfortable."],
                ),
            ],
        )
        res = _build_template_ad(req)
        self.assertEqual(res.generation_mode, "template_fallback")
        self.assertIn("B0000AT7N2", res.full_text)
        self.assertIn("durability", res.grounded_aspects)
        self.assertIn("Held up well", res.full_text)


if __name__ == "__main__":
    unittest.main()
