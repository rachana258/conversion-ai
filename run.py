"""
ConversaAI — Application Entry Point
Run this file to start the Flask development server.

Usage:
    python run.py

Production:
    gunicorn "app:create_app()"
"""

import os
from app import create_app

app = create_app()

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    debug = os.environ.get("FLASK_ENV", "development") == "development"

    print()
    print("=" * 60)
    print("  ✦ ConversaAI — Intelligent Conversation Engine")
    print("=" * 60)
    print(f"  🌐  http://127.0.0.1:{port}")
    print(f"  🌐  http://localhost:{port}")
    print(f"  📡  API Health: http://localhost:{port}/api/health")
    print(f"  ⚙️   Mode: {'Development' if debug else 'Production'}")
    print("=" * 60)
    print()

    app.run(host="0.0.0.0", port=port, debug=debug)
