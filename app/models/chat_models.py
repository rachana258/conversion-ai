"""
ConversaAI — Data Models & Request/Response Validation
Defines structured data classes for the chat system.
Designed for easy migration to Pydantic or SQLAlchemy models.
"""

from dataclasses import dataclass, field
from typing import List, Optional
from datetime import datetime, timezone
import uuid


@dataclass
class ConversationMessage:
    """Represents a single message in a conversation."""
    role: str  # 'user' or 'assistant'
    content: str
    timestamp: str = field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    message_id: str = field(default_factory=lambda: str(uuid.uuid4())[:8])


@dataclass
class Conversation:
    """Represents a full conversation with metadata."""
    conversation_id: str
    title: str
    messages: List[ConversationMessage] = field(default_factory=list)
    created_at: str = field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    updated_at: str = field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

    def to_dict(self):
        return {
            "conversation_id": self.conversation_id,
            "title": self.title,
            "messages": [
                {
                    "role": m.role,
                    "content": m.content,
                    "timestamp": m.timestamp,
                    "message_id": m.message_id,
                }
                for m in self.messages
            ],
            "created_at": self.created_at,
            "updated_at": self.updated_at,
        }


@dataclass
class NLPResult:
    """Result from the NLP preprocessing pipeline."""
    cleaned_text: str
    intent: str
    topics: List[str]
    confidence: float = 0.0

    def to_dict(self):
        return {
            "intent": self.intent,
            "topics": self.topics,
            "confidence": self.confidence,
        }


class ChatRequestValidator:
    """Validates incoming chat API requests."""

    MAX_MESSAGE_LENGTH = 10000
    MIN_MESSAGE_LENGTH = 1

    @staticmethod
    def validate(data: dict) -> tuple:
        """
        Validate the chat request payload.
        Returns (is_valid: bool, error_message: str | None, cleaned_data: dict | None)
        """
        if not data or not isinstance(data, dict):
            return False, "Request body must be a valid JSON object.", None

        message = data.get("message", "")
        if not isinstance(message, str):
            return False, "Field 'message' must be a string.", None

        message = message.strip()
        if len(message) < ChatRequestValidator.MIN_MESSAGE_LENGTH:
            return False, "Message cannot be empty.", None

        if len(message) > ChatRequestValidator.MAX_MESSAGE_LENGTH:
            return (
                False,
                f"Message exceeds maximum length of {ChatRequestValidator.MAX_MESSAGE_LENGTH} characters.",
                None,
            )

        conversation_id = data.get("conversation_id", "")
        if conversation_id and not isinstance(conversation_id, str):
            return False, "Field 'conversation_id' must be a string.", None

        cleaned = {
            "message": message,
            "conversation_id": conversation_id if conversation_id else None,
        }

        return True, None, cleaned
