import os
from openai import OpenAI

client = OpenAI()

def narrate(text, narrator, path):
    model = os.getenv("OPENAI_TTS_MODEL", "gpt-4o-mini-tts")
    with client.audio.speech.with_streaming_response.create(
        model=model,
        voice=narrator["voice"],
        input=text,
        instructions=(
            "Read this original fictional story clearly and naturally for a vertical short video. "
            "Keep the narrator's personality consistent: " + narrator["style"] + ". "
            "Use expressive but understandable pacing. Do not add words."
        ),
        response_format="mp3",
    ) as response:
        response.stream_to_file(path)

    with open(path, "rb") as audio_file:
        transcript = client.audio.transcriptions.create(
            model="whisper-1",
            file=audio_file,
            response_format="verbose_json",
            timestamp_granularities=["word"],
        )

    words = [
        (item.word.strip(), float(item.start), float(item.end))
        for item in (getattr(transcript, "words", None) or [])
        if getattr(item, "word", "").strip()
    ]
    if not words:
        raise RuntimeError("Speech was created, but word timestamps were not returned for captions.")
    return words
