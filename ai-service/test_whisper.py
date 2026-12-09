import sounddevice as sd
from scipy.io.wavfile import write
from speech.whisper_service import WhisperSpeechService

# Load Whisper
whisper = WhisperSpeechService(model_size="small")

# Recording settings
sample_rate = 16000
duration = 10

print("\nSpeak in Telugu, Hindi, or English.")
input("Press ENTER when you are ready to record...")

print("Recording started... Speak now!")

audio = sd.rec(
    int(duration * sample_rate),
    samplerate=sample_rate,
    channels=1,
    dtype="int16",
    device=1
)

sd.wait()

# Save temporary recording
audio_path = "test_audio.wav"
write(audio_path, sample_rate, audio)

print("Recording completed!")
print("Transcribing audio...")

result = whisper.transcribe(audio_path)

print("\n--- TRANSCRIPTION RESULT ---")
print("Detected language:", result["language"])
print("Confidence:", result["language_probability"])
print("Recognized text:", result["text"])
