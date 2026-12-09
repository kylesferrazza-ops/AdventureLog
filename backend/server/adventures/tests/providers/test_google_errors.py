from unittest.mock import Mock, patch

import requests
from django.test import SimpleTestCase

from adventures.providers.places.google import fetch_place_details, search_places


def _http_error(status):
    response = Mock(status_code=status)
    response.raise_for_status.side_effect = requests.exceptions.HTTPError(response=response)
    return response


class GoogleErrorMessageTests(SimpleTestCase):
    @patch("adventures.providers.places.google.requests.post")
    def test_quota_exceeded_is_named(self, post):
        post.return_value = _http_error(429)
        self.assertEqual(search_places("Lisbon", api_key="k").error, "Google Maps quota exceeded")

    @patch("adventures.providers.places.google.requests.get")
    def test_refused_key_is_named(self, get):
        get.return_value = _http_error(403)
        self.assertIn("refused", fetch_place_details("abc", api_key="k").error)

    @patch("adventures.providers.places.google.requests.post")
    def test_other_failures_stay_generic(self, post):
        post.return_value = _http_error(500)
        self.assertEqual(search_places("Lisbon", api_key="k").error, "Google Maps service error")
