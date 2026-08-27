"""
ConversaAI — NLP Preprocessing Service
Handles text normalization, intent detection, and topic extraction.

Architecture: Modular design so each component (normalizer, intent classifier,
topic extractor) can be independently replaced with a transformer-based model later.
"""

import re
from typing import List, Dict, Tuple
from app.models.chat_models import NLPResult


# ============================================================================
# Intent Detection Configuration
# ============================================================================

INTENT_PATTERNS: Dict[str, List[str]] = {
    "greeting": [
        r"\b(hi|hello|hey|greetings|good\s*(morning|afternoon|evening)|howdy|sup|what'?s\s*up)\b",
    ],
    "farewell": [
        r"\b(bye|goodbye|see\s*you|take\s*care|later|ciao|farewell|good\s*night)\b",
    ],
    "coding_question": [
        r"\b(code|program|function|class|method|algorithm|bug|debug|error|compile|syntax|implement|refactor|api|endpoint|deploy)\b",
        r"\b(write\s*(a|me|the)?\s*(code|script|function|program|class))\b",
        r"```",
        r"\b(def |import |const |let |var |function\s*\(|class\s+\w)",
    ],
    "technical_question": [
        r"\b(how\s*(does|do|to|can|is)|what\s*(is|are|does)|explain|describe|difference\s*between|compare|architecture|design\s*pattern|framework|library|system)\b",
        r"\b(concept|theory|principle|mechanism|protocol|standard)\b",
    ],
    "question": [
        r"\?\s*$",
        r"\b(what|why|how|when|where|which|who|can\s*you|could\s*you|tell\s*me|do\s*you\s*know)\b",
    ],
    "general_information": [
        r"\b(list|give\s*me|show\s*me|provide|summarize|overview|introduction|guide|tutorial|example|explain)\b",
    ],
}

# Priority order for intent classification (first match wins in case of ties)
INTENT_PRIORITY = [
    "greeting",
    "farewell",
    "coding_question",
    "technical_question",
    "question",
    "general_information",
    "unknown",
]


# ============================================================================
# Topic Extraction Configuration
# ============================================================================

TOPIC_KEYWORDS: Dict[str, List[str]] = {
    "Python": ["python", "pip", "virtualenv", "venv", "django", "pydantic", "dataclass", "decorator", "generator"],
    "Flask": ["flask", "jinja", "werkzeug", "blueprint", "wsgi", "gunicorn"],
    "JavaScript": ["javascript", "js", "node", "npm", "dom", "fetch", "async", "await", "promise", "vanilla js"],
    "HTML/CSS": ["html", "css", "responsive", "flexbox", "grid", "tailwind", "sass", "scss", "dom"],
    "NLP": ["nlp", "natural language", "tokenization", "embedding", "sentiment", "ner", "named entity", "text processing", "spacy", "nltk"],
    "Machine Learning": ["machine learning", "ml", "model", "training", "neural network", "classification", "regression", "clustering", "deep learning", "tensorflow", "pytorch", "scikit"],
    "Data Engineering": ["data engineering", "etl", "pipeline", "spark", "hadoop", "kafka", "airflow", "data warehouse", "data lake", "batch processing", "stream processing"],
    "LLM": ["llm", "large language model", "gpt", "transformer", "attention", "fine-tuning", "fine tuning", "prompt engineering", "prompt"],
    "RAG": ["rag", "retrieval augmented", "vector database", "embeddings", "chromadb", "pinecone", "faiss", "semantic search"],
    "Gemini": ["gemini", "google ai", "google genai", "vertex ai", "palm"],
    "SQL": ["sql", "mysql", "postgresql", "postgres", "sqlite", "database", "query", "join", "index", "table"],
    "AWS": ["aws", "amazon", "s3", "ec2", "lambda", "sagemaker", "dynamodb", "cloudformation", "iam"],
    "Docker": ["docker", "container", "kubernetes", "k8s", "compose", "dockerfile"],
    "Git": ["git", "github", "gitlab", "version control", "branch", "merge", "commit", "pull request"],
    "API": ["api", "rest", "graphql", "grpc", "websocket", "http", "endpoint", "microservice"],
}


class NLPService:
    """
    NLP preprocessing pipeline for ConversaAI.
    
    Pipeline stages:
    1. Text Normalization — Clean and validate input
    2. Intent Detection — Classify user intent using pattern matching
    3. Topic Extraction — Identify relevant topics/domains
    
    Designed for modularity: each method can be overridden or replaced
    with a transformer-based classifier independently.
    """

    def __init__(self):
        self.intent_patterns = INTENT_PATTERNS
        self.topic_keywords = TOPIC_KEYWORDS
        self.intent_priority = INTENT_PRIORITY

    def process(self, text: str) -> NLPResult:
        """
        Run the full NLP pipeline on input text.
        Returns an NLPResult with cleaned text, intent, and topics.
        """
        # Stage 1: Normalize
        cleaned = self.normalize_text(text)

        # Stage 2: Detect Intent
        intent, confidence = self.detect_intent(cleaned)

        # Stage 3: Extract Topics
        topics = self.extract_topics(cleaned)

        return NLPResult(
            cleaned_text=cleaned,
            intent=intent,
            topics=topics,
            confidence=confidence,
        )

    # ========================================================================
    # Stage 1: Text Normalization
    # ========================================================================

    def normalize_text(self, text: str) -> str:
        """
        Normalize input text:
        - Strip leading/trailing whitespace
        - Collapse excessive whitespace (but preserve code block formatting)
        - Remove null bytes and control characters (except newlines/tabs)
        """
        if not text:
            return ""

        text = text.strip()

        # Remove null bytes and non-printable control characters (keep \n, \t)
        text = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", "", text)

        # Collapse runs of 3+ spaces to 2 (preserve intentional indentation)
        text = re.sub(r" {3,}", "  ", text)

        # Collapse excessive blank lines (3+ newlines to 2)
        text = re.sub(r"\n{4,}", "\n\n\n", text)

        return text

    # ========================================================================
    # Stage 2: Intent Detection
    # ========================================================================

    def detect_intent(self, text: str) -> Tuple[str, float]:
        """
        Classify the user's intent using regex pattern matching.
        Returns (intent_label, confidence_score).
        
        This is a rule-based classifier designed to be replaceable
        with a transformer-based model (e.g., DistilBERT fine-tuned
        on intent classification).
        """
        text_lower = text.lower()
        scores: Dict[str, int] = {}

        for intent, patterns in self.intent_patterns.items():
            match_count = 0
            for pattern in patterns:
                matches = re.findall(pattern, text_lower, re.IGNORECASE)
                match_count += len(matches)
            if match_count > 0:
                scores[intent] = match_count

        if not scores:
            return "unknown", 0.0

        # Resolve using priority order when scores are tied
        max_score = max(scores.values())
        top_intents = [i for i, s in scores.items() if s == max_score]

        for priority_intent in self.intent_priority:
            if priority_intent in top_intents:
                confidence = min(max_score / 5.0, 1.0)  # Normalize to 0-1
                return priority_intent, round(confidence, 2)

        winner = top_intents[0]
        confidence = min(max_score / 5.0, 1.0)
        return winner, round(confidence, 2)

    # ========================================================================
    # Stage 3: Topic Extraction
    # ========================================================================

    def extract_topics(self, text: str) -> List[str]:
        """
        Extract relevant topics/domains from the text.
        Returns a list of matched topic names.
        
        Uses keyword matching with word boundary awareness.
        Designed to be replaceable with a topic model (LDA, BERTopic, etc.).
        """
        text_lower = text.lower()
        detected: List[str] = []

        for topic, keywords in self.topic_keywords.items():
            for keyword in keywords:
                # Use word boundary matching for multi-word keywords
                if " " in keyword:
                    if keyword in text_lower:
                        detected.append(topic)
                        break
                else:
                    pattern = rf"\b{re.escape(keyword)}\b"
                    if re.search(pattern, text_lower):
                        detected.append(topic)
                        break

        return detected


# Module-level singleton instance
nlp_service = NLPService()
