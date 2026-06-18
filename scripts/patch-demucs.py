#!/usr/bin/env python3
"""
Patch demucs audio.py to use soundfile instead of torchaudio for saving WAV files.
This is needed because torchaudio >= 2.9 requires torchcodec which may not be available.
Run this script once after installing demucs.
"""
import os
import sys

DEMUCS_AUDIO_PATH = None

# Find demucs installation
try:
    import demucs
    DEMUCS_AUDIO_PATH = os.path.join(os.path.dirname(demucs.__file__), "audio.py")
except ImportError:
    print("demucs not installed, skipping patch")
    sys.exit(0)

if not DEMUCS_AUDIO_PATH or not os.path.exists(DEMUCS_AUDIO_PATH):
    print(f"demucs audio.py not found at {DEMUCS_AUDIO_PATH}")
    sys.exit(1)

with open(DEMUCS_AUDIO_PATH, "r") as f:
    content = f.read()

# Check if already patched
if "soundfile" in content and "sf.write" in content:
    print("demucs audio.py already patched, skipping")
    sys.exit(0)

old_wav = """        ta.save(str(path), wav, sample_rate=samplerate,
                encoding=encoding, bits_per_sample=bits_per_sample)"""
new_wav = """        import soundfile as sf
        sf.write(str(path), wav.numpy().T, samplerate, subtype='PCM_16')"""

old_flac = """        ta.save(str(path), wav, sample_rate=samplerate, bits_per_sample=bits_per_sample)"""
new_flac = """        import soundfile as sf
        sf.write(str(path), wav.numpy().T, samplerate)"""

patched = False
if old_wav in content:
    content = content.replace(old_wav, new_wav)
    patched = True
    print("Patched WAV save in demucs/audio.py")

if old_flac in content:
    content = content.replace(old_flac, new_flac)
    patched = True
    print("Patched FLAC save in demucs/audio.py")

if patched:
    with open(DEMUCS_AUDIO_PATH, "w") as f:
        f.write(content)
    print("demucs audio.py patched successfully")
else:
    print("WARNING: Could not find expected patterns in demucs/audio.py")
    print("The file may have already been patched or has a different version")
