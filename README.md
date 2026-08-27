# ✦ ConversaAI — Intelligent Conversation Engine

A **production-quality, full-stack AI chatbot** powered by **Google Gemini API** with NLP preprocessing, intent detection, topic extraction, and a premium three-column UI.

![Architecture](https://img.shields.io/badge/Architecture-HTML%20%2B%20CSS%20%2B%20JS%20→%20Flask%20→%20NLP%20→%20Gemini-blue)
![Python](https://img.shields.io/badge/Python-3.11%2B-green)
![Flask](https://img.shields.io/badge/Backend-Flask-black)
![Gemini](https://img.shields.io/badge/AI-Google%20Gemini-purple)

---

## 📋 Features

- **Real AI Conversations** — Powered by Google Gemini API via Flask backend
- **NLP Pipeline** — Text normalization, intent detection, and topic extraction
- **Multi-turn Context** — Full conversation memory across messages
- **Premium UI** — Glassmorphism, dark/light themes, smooth animations
- **Three-Column Layout** — Sidebar + Chat + AI Context Panel
- **Markdown Rendering** — Full markdown with syntax-highlighted code blocks
- **Conversation Management** — Create, rename, delete, search conversations
- **LocalStorage Persistence** — Chat history persists across browser sessions
- **Responsive Design** — Desktop, tablet, and mobile layouts
- **Pipeline Visualization** — Animated NLP processing stages in real-time
- **Keyboard Shortcuts** — Enter to send, Shift+Enter for newlines, Alt+N for new chat
- **Secure Architecture** — API key stays server-side, never exposed to frontend

---

## 🏗️ Architecture

```
HTML + CSS + JavaScript  →  Flask REST API  →  NLP Service  →  Gemini API
         ↑                                                        |
         └────────────── JSON Response ◄──────────────────────────┘
```

**Data flow per message:**

```
User types message
    ↓
JavaScript validates input
    ↓
POST /api/chat (JSON)
    ↓
Flask receives request
    ↓
Request validation (ChatRequestValidator)
    ↓
NLP preprocessing (normalize → intent → topics)
    ↓
Conversation context loaded
    ↓
Gemini API call (with history + NLP context)
    ↓
AI response generated
    ↓
Flask returns JSON (response + intent + topics + stats)
    ↓
JavaScript renders response (markdown + code highlighting)
    ↓
Context panel updated (intent, topics, stats, pipeline)
    ↓
Conversation saved (LocalStorage + server memory)
```

---

## 🛠️ Technology Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | HTML5, CSS3, Vanilla JavaScript, Fetch API |
| **Backend** | Python 3.11+, Flask, Flask-CORS |
| **AI/NLP** | Google Gemini API, Custom NLP pipeline |
| **Storage** | In-memory (server), LocalStorage (client) |
| **Deployment** | Gunicorn-ready |

---

## 📁 Project Structure

```
conversa-ai/
├── app/
│   ├── __init__.py              # Flask application factory
│   ├── routes/
│   │   ├── chat.py              # Chat API + conversation CRUD endpoints
│   │   └── health.py            # Health check endpoint
│   ├── services/
│   │   ├── nlp_service.py       # NLP pipeline (normalize, intent, topics)
│   │   ├── gemini_service.py    # Gemini API integration
│   │   └── conversation_service.py  # In-memory conversation store
│   ├── models/
│   │   └── chat_models.py       # Data classes + request validation
│   └── utils/
│       └── helpers.py           # Shared utilities
├── frontend/
│   ├── index.html               # Three-column layout
│   ├── css/
│   │   └── style.css            # Dark/light themes, glassmorphism
│   └── js/
│       └── app.js               # Full application logic
├── run.py                       # Entry point
├── .env                         # Environment variables (API key)
├── .env.example                 # Template
├── .gitignore
├── requirements.txt
└── README.md
```

---

## 🚀 Installation

### 1. Clone or navigate to the project

```bash
cd conversa-ai
```

### 2. Create a virtual environment

```bash
python -m venv venv
```

### 3. Activate the virtual environment

**Windows:**
```bash
venv\Scripts\activate
```

**Linux / macOS:**
```bash
source venv/bin/activate
```

### 4. Install dependencies

```bash
pip install -r requirements.txt
```

### 5. Configure the Gemini API key

1. Get your free API key at [Google AI Studio](https://aistudio.google.com/)
2. Copy `.env.example` to `.env`
3. Replace `your_api_key_here` with your actual key

```env
GEMINI_API_KEY=your_actual_api_key_here
```

### 6. Run the application

```bash
python run.py
```

### 7. Open in browser

```
http://localhost:5000
```

---

## 📡 API Endpoints

### Chat

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/chat` | Send a message and get AI response |
| `GET` | `/api/health` | Check server and Gemini status |
| `GET` | `/api/conversations` | List all conversations |
| `GET` | `/api/conversations/<id>` | Get single conversation |
| `POST` | `/api/conversations` | Create new conversation |
| `DELETE` | `/api/conversations/<id>` | Delete conversation |

### Example Request

```bash
curl -X POST http://localhost:5000/api/chat \
  -H "Content-Type: application/json" \
  -d '{
    "message": "Explain how Flask blueprints work",
    "conversation_id": "conv_abc123"
  }'
```

### Example Response

```json
{
  "status": "success",
  "response": "Flask blueprints are a way to organize...",
  "conversation_id": "conv_abc123",
  "intent": "technical_question",
  "topics": ["Flask", "Python"],
  "confidence": 0.8,
  "stats": {
    "messages": 2,
    "user_messages": 1,
    "ai_messages": 1
  }
}
```

---

## 🔧 Troubleshooting

| Issue | Solution |
|-------|---------|
| `GEMINI_API_KEY` error | Verify your `.env` file has a valid key |
| Module not found | Run `pip install -r requirements.txt` |
| Port already in use | Change `PORT` in `.env` or stop the other process |
| CORS errors | The app includes CORS support; ensure you're using the correct URL |
| Blank AI responses | Check your Gemini API key quota at Google AI Studio |

---

## 🔒 Security Notes

- **API key is server-side only** — Never exposed to frontend JavaScript
- **Request validation** — All inputs validated before processing
- **Error sanitization** — Stack traces and internal details never sent to client
- **CORS configured** — Restricted to API routes
- **Input length limits** — Messages capped at 10,000 characters
- **`.gitignore` protects `.env`** — API keys excluded from version control

---

## 🔮 Future Improvements

- [ ] **Database persistence** — PostgreSQL/Redis for conversations
- [ ] **Streaming responses** — Server-Sent Events for real-time generation
- [ ] **Transformer-based NLP** — Replace keyword matching with DistilBERT
- [ ] **User authentication** — JWT or session-based auth
- [ ] **File attachments** — Image/document uploads
- [ ] **Voice input/output** — Web Speech API integration
- [ ] **Rate limiting** — Flask-Limiter for API protection
- [ ] **Export conversations** — PDF/Markdown export
- [ ] **WebSocket support** — Real-time bidirectional communication
- [ ] **Docker deployment** — Containerized production setup

---

## 🚢 Deployment

### Development

```bash
python run.py
```

### Production (Gunicorn)

```bash
pip install gunicorn
gunicorn "app:create_app()" --bind 0.0.0.0:5000 --workers 4
```

### Docker (future)

```dockerfile
FROM python:3.11-slim
WORKDIR /app
COPY . .
RUN pip install -r requirements.txt
EXPOSE 5000
CMD ["gunicorn", "app:create_app()", "--bind", "0.0.0.0:5000"]
```

---

## 📄 License

This project is open source and available for educational and portfolio use.

---

Built with ✦ by ConversaAI — *Intelligent Conversation Engine*
