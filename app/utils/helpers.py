"""
ConversaAI — Shared Utility Functions
Common helpers used across the application.
"""

import uuid
import re
from datetime import datetime, timezone


def generate_id(prefix: str = "conv") -> str:
    """Generate a unique ID with an optional prefix."""
    short_uuid = str(uuid.uuid4())[:12].replace("-", "")
    return f"{prefix}_{short_uuid}"


def get_timestamp() -> str:
    """Return the current UTC timestamp in ISO 8601 format."""
    return datetime.now(timezone.utc).isoformat()


def truncate_text(text: str, max_length: int = 40) -> str:
    """Safely truncate text and append ellipsis if needed."""
    if not text:
        return ""
    text = text.strip()
    if len(text) <= max_length:
        return text
    return text[:max_length - 3].rstrip() + "..."


def sanitize_input(text: str) -> str:
    """
    Basic input sanitization:
    - Strip leading/trailing whitespace
    - Collapse multiple spaces
    - Remove null bytes
    """
    if not text:
        return ""
    text = text.strip()
    text = text.replace("\x00", "")
    text = re.sub(r" {3,}", "  ", text)
    return text


def safe_json_error(message: str, status_code: int = 500) -> dict:
    """
    Create a safe JSON error response that never exposes internals.
    Maps status codes to user-friendly messages when the provided message
    might contain sensitive information.
    """
    safe_messages = {
        400: "Invalid request. Please check your input.",
        401: "Authentication required.",
        403: "Access denied.",
        404: "Resource not found.",
        429: "Too many requests. Please try again later.",
        500: "Something went wrong. Please try again.",
        502: "AI service temporarily unavailable.",
        503: "Service temporarily unavailable.",
    }

    # Use the provided message if it looks safe (no stack traces, paths, or keys)
    sensitive_patterns = [
        "Traceback",
        "File \"",
        "api_key",
        "API_KEY",
        "password",
        "secret",
        "/home/",
        "C:\\",
        "D:\\",
    ]

    is_safe = not any(pattern in message for pattern in sensitive_patterns)

    return {
        "status": "error",
        "error": message if is_safe else safe_messages.get(status_code, safe_messages[500]),
    }
