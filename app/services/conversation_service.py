"""
ConversaAI — Conversation Management Service
In-memory conversation store with CRUD operations.

Designed for easy replacement with PostgreSQL, Redis, or any
persistent storage backend. The interface (create, get, list,
delete, add_message) remains the same regardless of storage.
"""

import logging
from typing import Dict, List, Optional
from datetime import datetime

from app.models.chat_models import Conversation, ConversationMessage
from app.utils.helpers import generate_id, truncate_text, get_timestamp

logger = logging.getLogger(__name__)


class ConversationService:
    """
    Manages conversation storage and retrieval.
    
    Current implementation: In-memory dictionary.
    Future: Replace self._store with a database adapter
    while keeping the same public API.
    """

    def __init__(self):
        self._store: Dict[str, Conversation] = {}

    def create(self, conversation_id: Optional[str] = None, title: str = "New Conversation") -> Conversation:
        """Create a new conversation."""
        conv_id = conversation_id or generate_id("conv")
        conversation = Conversation(
            conversation_id=conv_id,
            title=title,
            messages=[],
            created_at=get_timestamp(),
            updated_at=get_timestamp(),
        )
        self._store[conv_id] = conversation
        logger.info(f"Created conversation: {conv_id}")
        return conversation

    def get(self, conversation_id: str) -> Optional[Conversation]:
        """Retrieve a conversation by ID."""
        return self._store.get(conversation_id)

    def get_or_create(self, conversation_id: Optional[str], title: str = "New Conversation") -> Conversation:
        """Get an existing conversation or create a new one."""
        if conversation_id and conversation_id in self._store:
            return self._store[conversation_id]
        return self.create(conversation_id=conversation_id, title=title)

    def list_all(self) -> List[dict]:
        """List all conversations (metadata only, no messages)."""
        conversations = []
        for conv in sorted(
            self._store.values(),
            key=lambda c: c.updated_at,
            reverse=True,
        ):
            conversations.append({
                "conversation_id": conv.conversation_id,
                "title": conv.title,
                "message_count": len(conv.messages),
                "created_at": conv.created_at,
                "updated_at": conv.updated_at,
            })
        return conversations

    def delete(self, conversation_id: str) -> bool:
        """Delete a conversation by ID."""
        if conversation_id in self._store:
            del self._store[conversation_id]
            logger.info(f"Deleted conversation: {conversation_id}")
            return True
        return False

    def clear_all(self) -> int:
        """Delete all conversations and return the number of deleted items."""
        count = len(self._store)
        self._store.clear()
        logger.info(f"Cleared all {count} conversations.")
        return count

    def update_title(self, conversation_id: str, title: str) -> bool:
        """Update the title of an existing conversation."""
        conversation = self._store.get(conversation_id)
        if not conversation:
            return False
        conversation.title = title
        conversation.updated_at = get_timestamp()
        logger.info(f"Updated conversation title: {conversation_id} -> {title}")
        return True

    def add_message(
        self,
        conversation_id: str,
        role: str,
        content: str,
    ) -> Optional[ConversationMessage]:
        """
        Add a message to an existing conversation.
        Updates the conversation's updated_at timestamp.
        """
        conversation = self._store.get(conversation_id)
        if not conversation:
            return None

        message = ConversationMessage(role=role, content=content)
        conversation.messages.append(message)
        conversation.updated_at = get_timestamp()

        # Auto-update title from first user message if still default
        if (
            role == "user"
            and len(conversation.messages) == 1
            and conversation.title == "New Conversation"
        ):
            conversation.title = truncate_text(content, 40)

        return message

    def get_history(self, conversation_id: str) -> List[ConversationMessage]:
        """Get the message history for a conversation."""
        conversation = self._store.get(conversation_id)
        if not conversation:
            return []
        return conversation.messages

    def get_stats(self, conversation_id: str) -> dict:
        """Get conversation statistics."""
        conversation = self._store.get(conversation_id)
        if not conversation:
            return {"messages": 0, "user_messages": 0, "ai_messages": 0}

        user_count = sum(1 for m in conversation.messages if m.role == "user")
        ai_count = sum(1 for m in conversation.messages if m.role == "assistant")

        return {
            "messages": len(conversation.messages),
            "user_messages": user_count,
            "ai_messages": ai_count,
        }


# Module-level singleton
conversation_service = ConversationService()
