"""
ConversaAI — Flask Application Factory
Creates and configures the Flask application.
"""

import os
import logging
from flask import Flask, send_from_directory
from flask_cors import CORS
from dotenv import load_dotenv


def create_app() -> Flask:
    """
    Application factory pattern.
    Creates and configures the Flask app, registers blueprints,
    and initializes services.
    """
    # Load environment variables from .env file
    load_dotenv()

    # Configure logging
    log_level = logging.DEBUG if os.environ.get("FLASK_ENV") == "development" else logging.INFO
    logging.basicConfig(
        level=log_level,
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    )
    logger = logging.getLogger(__name__)

    # Create Flask app with frontend as static folder
    frontend_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), "frontend")
    app = Flask(
        __name__,
        static_folder=frontend_dir,
        static_url_path="",
    )

    # ========================================================================
    # Configuration
    # ========================================================================
    app.config["SECRET_KEY"] = os.environ.get("SECRET_KEY", "conversa-ai-dev-key")
    app.config["MAX_CONTENT_LENGTH"] = 1 * 1024 * 1024  # 1MB max request size

    # ========================================================================
    # CORS Configuration
    # ========================================================================
    CORS(app, resources={
        r"/api/*": {
            "origins": "*",
            "methods": ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
            "allow_headers": ["Content-Type", "Authorization"],
        }
    })

    # ========================================================================
    # Register Blueprints
    # ========================================================================
    from app.routes.health import health_bp
    from app.routes.chat import chat_bp

    app.register_blueprint(health_bp)
    app.register_blueprint(chat_bp)

    # ========================================================================
    # Error Handlers for API Routes
    # ========================================================================
    from app.utils.helpers import safe_json_error
    from flask import jsonify, request

    @app.errorhandler(404)
    def handle_404(e):
        if request.path.startswith("/api/"):
            return jsonify(safe_json_error("Endpoint not found.", 404)), 404
        return send_from_directory(frontend_dir, "index.html")

    @app.errorhandler(405)
    def handle_405(e):
        if request.path.startswith("/api/"):
            return jsonify(safe_json_error("Method not allowed.", 405)), 405
        return "Method Not Allowed", 405

    @app.errorhandler(500)
    def handle_500(e):
        return jsonify(safe_json_error("Internal server error.", 500)), 500

    # ========================================================================
    # Static File Serving (Frontend)
    # ========================================================================
    @app.route("/")
    def serve_index():
        """Serve the main ConversaAI frontend."""
        return send_from_directory(frontend_dir, "index.html")

    @app.route("/<path:path>")
    def serve_static(path):
        """Serve static CSS, JS, and asset files."""
        return send_from_directory(frontend_dir, path)

    # ========================================================================
    # Initialize Services
    # ========================================================================
    with app.app_context():
        from app.services.gemini_service import gemini_service
        gemini_service.initialize()

        gemini_status = gemini_service.get_status()
        logger.info(f"Gemini service: {'connected' if gemini_status['connected'] else 'disconnected'}")

    logger.info("ConversaAI application created successfully.")
    return app
