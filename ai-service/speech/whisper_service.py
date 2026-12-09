
import av
import numpy as np
from faster_whisper import WhisperModel

SAMPLE_RATE = 16000


def load_audio(audio_path, sampling_rate=SAMPLE_RATE):
    """Decode any audio file (webm/opus from the browser, wav, mp3, ...) into a
    16 kHz mono float32 array.

    We decode ourselves instead of letting faster-whisper do it, because
    faster-whisper 1.2.x calls av.open(..., metadata_errors=...) which newer
    PyAV releases (the only ones with Python 3.14 wheels) no longer accept.
    """
    resampler = av.audio.resampler.AudioResampler(
        format="s16", layout="mono", rate=sampling_rate
    )
    chunks = []
    with av.open(audio_path, mode="r") as container:
        for frame in container.decode(audio=0):
            for out in resampler.resample(frame):
                chunks.append(out.to_ndarray().reshape(-1))
        for out in resampler.resample(None):  # flush buffered samples
            chunks.append(out.to_ndarray().reshape(-1))

    if not chunks:
        return np.zeros(0, dtype=np.float32)
    return np.concatenate(chunks).astype(np.float32) / 32768.0


class WhisperSpeechService:
    def __init__(self, model_size="small"):
        print("Loading Whisper model...")

        self.model = WhisperModel(
            model_size,
            device="cpu",
            compute_type="int8"
        )

        print("Whisper model loaded successfully!")

    def transcribe(self, audio_path, language=None):
        audio = load_audio(audio_path)

        segments, info = self.model.transcribe(
            audio,
            language=language,  # None = auto-detect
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
