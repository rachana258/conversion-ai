"""
ConversaAI — Chat & Conversation Routes
Main API endpoints for the chatbot.

Pipeline: Request → Validation → NLP → Gemini → Response
"""

import logging
from flask import Blueprint, request, jsonify

from app.models.chat_models import ChatRequestValidator
from app.services.nlp_service import nlp_service
from app.services.gemini_service import gemini_service
from app.services.conversation_service import conversation_service
from app.utils.helpers import safe_json_error

logger = logging.getLogger(__name__)

chat_bp = Blueprint("chat", __name__)


# ============================================================================
# POST /api/chat — Main Chat Endpoint
# ============================================================================

@chat_bp.route("/api/chat", methods=["POST"])
def chat():
    """
    Main chat endpoint.
    
    Pipeline:
    1. Validate request
    2. NLP preprocessing (normalize, detect intent, extract topics)
    3. Load/create conversation context
    4. Generate Gemini response
    5. Store messages
    6. Return response with NLP metadata
    
    Request Body:
    {
        "message": "Your question here",
        "conversation_id": "optional-conversation-id"
    }
    
    Response:
    {
        "response": "AI response text",
        "conversation_id": "conv_abc123",
        "intent": "technical_question",
        "topics": ["Flask", "Python"],
        "stats": { "messages": 2, "user_messages": 1, "ai_messages": 1 }
    }
    """
    try:
        data = request.get_json(silent=True)

        # Step 1: Validate request
        is_valid, error_msg, cleaned = ChatRequestValidator.validate(data)
        if not is_valid:
            return jsonify(safe_json_error(error_msg, 400)), 400

        user_message = cleaned["message"]
        conversation_id = cleaned["conversation_id"]

        logger.info(
            f"Chat request | Length: {len(user_message)} chars | "
            f"Conversation: {conversation_id or 'new'}"
        )

        # Step 2: NLP preprocessing
        nlp_result = nlp_service.process(user_message)

        logger.info(
            f"NLP result | Intent: {nlp_result.intent} | "
            f"Topics: {nlp_result.topics} | Confidence: {nlp_result.confidence}"
        )

        # Step 3: Load or create conversation
        conversation = conversation_service.get_or_create(
            conversation_id=conversation_id,
            title=user_message[:40] if not conversation_id else "New Conversation",
        )
        actual_conv_id = conversation.conversation_id

        # Reconstruct history from client if server storage was wiped/restarted
        history_data = data.get("history", []) if data else []
        if len(conversation.messages) == 0 and history_data:
            for msg_data in history_data:
                role = msg_data.get("role")
                content = msg_data.get("content")
                if role in ["user", "assistant"] and content:
                    conversation_service.add_message(actual_conv_id, role, content)

        # Store user message
        conversation_service.add_message(actual_conv_id, "user", nlp_result.cleaned_text)

        # Get conversation history for context
        history = conversation_service.get_history(actual_conv_id)

        # Step 4: Generate Gemini response
        requested_model = data.get("model") if isinstance(data, dict) else None
        ai_response = gemini_service.generate_response(
            message=nlp_result.cleaned_text,
            history=history[:-1],  # Exclude the just-added user message
            intent=nlp_result.intent,
            topics=nlp_result.topics,
            model=requested_model,
        )

        # Step 5: Store AI response
        conversation_service.add_message(actual_conv_id, "assistant", ai_response)

        # Step 6: Get conversation stats
        stats = conversation_service.get_stats(actual_conv_id)

        return jsonify({
            "status": "success",
            "response": ai_response,
            "conversation_id": actual_conv_id,
            "intent": nlp_result.intent,
            "topics": nlp_result.topics,
            "confidence": nlp_result.confidence,
            "stats": stats,
        })

    except Exception as e:
        logger.error(f"Chat endpoint error: {e}", exc_info=True)
        return jsonify(safe_json_error(str(e), 500)), 500


# ============================================================================
# Conversation Management Endpoints
# ============================================================================

@chat_bp.route("/api/conversations", methods=["GET"])
def list_conversations():
    """GET /api/conversations — List all conversations."""
    conversations = conversation_service.list_all()
    return jsonify({
        "status": "success",
        "conversations": conversations,
        "count": len(conversations),
    })


@chat_bp.route("/api/conversations", methods=["DELETE"])
def clear_all_conversations():
    """DELETE /api/conversations — Clear all conversations."""
    count = conversation_service.clear_all()
    return jsonify({
        "status": "success",
        "message": f"All {count} conversations cleared.",
        "count": count,
    })


@chat_bp.route("/api/conversations/<conversation_id>", methods=["GET"])
def get_conversation(conversation_id):
    """GET /api/conversations/<id> — Get a single conversation with messages."""
    conversation = conversation_service.get(conversation_id)
    if not conversation:
        return jsonify(safe_json_error("Conversation not found.", 404)), 404

    return jsonify({
        "status": "success",
        "conversation": conversation.to_dict(),
    })


@chat_bp.route("/api/conversations", methods=["POST"])
def create_conversation():
    """POST /api/conversations — Create a new empty conversation."""
    data = request.get_json(silent=True) or {}
    title = data.get("title", "New Conversation")

    conversation = conversation_service.create(title=title)
    return jsonify({
        "status": "success",
        "conversation": conversation.to_dict(),
    }), 201


@chat_bp.route("/api/conversations/<conversation_id>", methods=["DELETE"])
def delete_conversation(conversation_id):
    """DELETE /api/conversations/<id> — Delete a conversation."""
    deleted = conversation_service.delete(conversation_id)
    if not deleted:
        return jsonify(safe_json_error("Conversation not found.", 404)), 404

    return jsonify({
        "status": "success",
        "message": "Conversation deleted.",
    })


@chat_bp.route("/api/conversations/<conversation_id>", methods=["PUT"])
def rename_conversation(conversation_id):
    """PUT /api/conversations/<id> — Rename a conversation."""
    data = request.get_json(silent=True) or {}
    title = data.get("title")
    if not title or not isinstance(title, str) or not title.strip():
        return jsonify(safe_json_error("Title must be a non-empty string.", 400)), 400

    success = conversation_service.update_title(conversation_id, title.strip())
    if not success:
        return jsonify(safe_json_error("Conversation not found.", 404)), 404

    return jsonify({
        "status": "success",
        "message": "Conversation renamed successfully.",
    })
