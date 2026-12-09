
from faster_whisper import WhisperModel

class WhisperSpeechService:
    def __init__(self, model_size="small"):
        print("Loading Whisper model...")

        self.model = WhisperModel(
            model_size,
            device="cpu",
            compute_type="int8"
        )

        print("Whisper model loaded successfully!")

    def transcribe(self, audio_path):
        segments, info = self.model.transcribe(
            audio_path,
            beam_size=5,
            vad_filter=True
        )

        text = " ".join(
            segment.text.strip() for segment in segments
        )

        return {
            "text": text,
            "language": info.language,
            "language_probability": info.language_probability
        }
