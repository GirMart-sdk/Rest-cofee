"""Local speech worker. Audio stays in memory; only setup downloads model weights."""
import argparse
import base64
import io
import json
import os
from pathlib import Path
import sys


def emit(value):
    print(json.dumps(value, ensure_ascii=True), flush=True)


def decode_capture(raw):
    import av
    import numpy as np
    chunks = []
    count = 0
    with av.open(io.BytesIO(raw), mode="r") as container:
        resampler = av.AudioResampler(format="fltp", layout="mono", rate=16000)
        def collect(frame):
            nonlocal count
            values = frame.to_ndarray().reshape(-1).astype(np.float32, copy=False)
            count += len(values)
            if count > 30 * 16000:
                raise ValueError("audio_duration")
            chunks.append(values)
        for frame in container.decode(audio=0):
            for converted in resampler.resample(frame):
                collect(converted)
        for converted in resampler.resample(None):
            collect(converted)
    return np.concatenate(chunks) if chunks else np.empty(0, dtype=np.float32)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("mode", choices=["setup", "serve"])
    parser.add_argument("directory")
    args = parser.parse_args()
    directory = Path(args.directory).resolve()
    from faster_whisper import WhisperModel

    if args.mode == "setup":
        from faster_whisper.utils import download_model
        directory.mkdir(parents=True, exist_ok=True)
        download_model("base", output_dir=str(directory), use_auth_token=False)
        WhisperModel(str(directory), device="cpu", compute_type="int8", local_files_only=True)
        (directory / "ready.json").write_text(json.dumps({"engine": "faster-whisper", "model": "base", "language": "es"}), encoding="utf-8")
        emit({"ready": True, "message": "Modelo de voz local preparado."})
        return

    os.environ["HF_HUB_OFFLINE"] = "1"
    import numpy as np
    model = WhisperModel(str(directory), device="cpu", compute_type="int8", cpu_threads=4, num_workers=1, local_files_only=True)
    emit({"ready": True})
    for line in sys.stdin:
        request_id = None
        try:
            request = json.loads(line)
            request_id = request.get("id")
            encoded = request.get("audio", "")
            if len(encoded) > 2_800_000:
                raise ValueError("audio_limit")
            raw = base64.b64decode(encoded, validate=True)
            audio = decode_capture(raw)
            if not len(audio) or len(audio) > 30 * 16000:
                raise ValueError("audio_duration")
            if float(np.sqrt(np.mean(audio ** 2))) < 0.002:
                raise ValueError("no_speech")
            segments, _ = model.transcribe(audio, language="es", beam_size=5, condition_on_previous_text=False, vad_filter=False, initial_prompt="Pedidos y reservas Coffee TH. Café americano, café latte, desayuno tradicional, mesa, personas.")
            text = " ".join(segment.text.strip() for segment in segments if segment.no_speech_prob < 0.8 and segment.avg_logprob > -1.2).strip()
            if not text:
                raise ValueError("no_speech")
            emit({"id": request_id, "text": text[:1000]})
        except Exception as error:
            code = str(error) if isinstance(error, ValueError) and str(error) in {"audio_limit", "audio_duration", "no_speech"} else "invalid_audio"
            emit({"id": request_id, "error": code})


if __name__ == "__main__":
    try:
        main()
    except Exception:
        emit({"error": "speech_unavailable"})
        sys.exit(1)
