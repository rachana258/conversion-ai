"""
ConversaAI — Health Check Route
Provides system health and Gemini connection status.
"""

from flask import Blueprint, jsonify
from app.services.gemini_service import gemini_service

health_bp = Blueprint("health", __name__)


@health_bp.route("/api/health", methods=["GET"])
def health_check():
    """
    GET /api/health
    
    Returns the health status of the ConversaAI backend
    and the Gemini API connection state.
    """
    gemini_status = gemini_service.get_status()

    return jsonify({
        "status": "healthy",
        "service": "ConversaAI Backend",
        "gemini": "connected" if gemini_status["connected"] else "disconnected",
        "model": gemini_status["model"],
        "sdk": gemini_status["sdk"],
    })
