import asyncio
import io
import pydub
import numpy as np
from speed_ai_server import _tts_bytes

async def test():
    print("Testing TTS bytes")
    audio_bytes = await _tts_bytes("Hello from FastRTC", voice="en-IN-NeerjaNeural")
    print(f"Got {len(audio_bytes)} bytes")
    audio_segment = pydub.AudioSegment.from_file(io.BytesIO(audio_bytes), format="mp3")
    print(f"Sample rate: {audio_segment.frame_rate}, channels: {audio_segment.channels}")
    samples = np.array(audio_segment.get_array_of_samples())
    if audio_segment.channels == 2:
        samples = samples.reshape((-1, 2))
    print(f"Samples shape: {samples.shape}, dtype: {samples.dtype}")

asyncio.run(test())
