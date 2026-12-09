import requests


def google_error_message(exc: requests.exceptions.RequestException) -> str:
    """Name the usual causes of a failed Google Maps Platform call instead of a generic error."""
    status = getattr(getattr(exc, "response", None), "status_code", None)
    if status == 429:
        return "Google Maps quota exceeded"
    if status == 403:
        return "Google Maps refused the request (check the API key and which APIs it may use)"
    return "Google Maps service error"
