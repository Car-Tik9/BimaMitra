
import os
import tempfile

from contextlib import asynccontextmanager
from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from speech.whisper_service import WhisperSpeechService


whisper_service = None

# Whisper language codes offered in the app, plus "auto" (detect).
SUPPORTED_LANGUAGES = {"en", "te", "hi", "ta", "kn", "mr", "bn", "auto"}


@asynccontextmanager
async def lifespan(app: FastAPI):
    global whisper_service

    # Load Whisper once when the server starts
    whisper_service = WhisperSpeechService(
        model_size="small"
    )

    yield

    whisper_service = None


app = FastAPI(
    title="BimaMitra Voice API",
    description="Speech-to-text service using Faster-Whisper",
    version="1.0.0",
    lifespan=lifespan
)


# Allow requests from the React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def home():
    return {
        "message": "BimaMitra Whisper API is running"
    }


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "service": "Whisper"
    }


@app.post("/transcribe")
async def transcribe_audio(
    audio: UploadFile = File(...),
    # Speech language. English by default; "auto" lets Whisper detect it.
    language: str = Form("en"),
):

    language = (language or "en").strip().lower()
    if language not in SUPPORTED_LANGUAGES:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported language '{language}'. Use one of: {', '.join(sorted(SUPPORTED_LANGUAGES))}."
        )

    if not audio.content_type or not audio.content_type.startswith("audio/"):
        raise HTTPException(
            status_code=400,
            detail="Please upload a valid audio file."
        )

    if whisper_service is None:
        raise HTTPException(
            status_code=503,
            detail="Whisper model is not ready."
        )

    temp_path = None

    try:
        # Save uploaded audio temporarily
        suffix = os.path.splitext(audio.filename or "")[1] or ".webm"

        with tempfile.NamedTemporaryFile(
            delete=False,
            suffix=suffix
        ) as temp_file:

            temp_path = temp_file.name

            content = await audio.read()

            if not content:
                raise HTTPException(
                    status_code=400,
                    detail="Uploaded audio is empty."
                )

            temp_file.write(content)

        # Convert speech into text
        result = whisper_service.transcribe(
            temp_path,
            language=None if language == "auto" else language
        )

        return {
            "success": True,
            "text": result["text"],
            "language": result["language"],
            "language_probability": result["language_probability"]
        }

    except HTTPException:
        raise

    except Exception as error:
        print("Transcription error:", error)

        raise HTTPException(
            status_code=500,
            detail="Audio transcription failed."
        )

    finally:
        if temp_path and os.path.exists(temp_path):
            os.remove(temp_path)

        await audio.close()
