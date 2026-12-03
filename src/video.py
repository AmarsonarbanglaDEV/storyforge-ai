import glob
import math
import os
import random
import subprocess
import textwrap
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
GAME_DIR = ROOT / "assets" / "gameplay"
MUSIC_DIR = ROOT / "assets" / "music"
WORK_DIR = ROOT / "work"

def font(size, bold=True):
    candidates = [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/liberation2/LiberationSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/liberation2/LiberationSans-Regular.ttf",
    ]
    for path in candidates:
        try:
            return ImageFont.truetype(path, size)
        except OSError:
            pass
    return ImageFont.load_default()

def duration(path):
    value = subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path],
        text=True,
    ).strip()
    return float(value)

def draw_story_card(post, post_type, narrator, path):
    width, height = 960, 560
    image = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle((0, 0, width, height), radius=34, fill=(250, 250, 253, 248), outline=(218, 222, 233, 255), width=3)
    draw.rounded_rectangle((32, 30, 194, 82), radius=20, fill=(101, 78, 219, 255))
    draw.text((52, 42), "STORY THREAD", font=font(22), fill=(255, 255, 255))
    draw.text((34, 112), "FICTIONAL • AI-ASSISTED", font=font(22), fill=(101, 78, 219))
    draw.text((34, 158), post_type.upper(), font=font(25), fill=(45, 51, 66))
    draw.text((34, 202), "u/" + post["username"] + "  ·  fictional narrator", font=font(22, False), fill=(106, 113, 127))

    y = 264
    for line in textwrap.wrap(post["title"], width=34)[:3]:
        draw.text((34, y), line, font=font(42), fill=(22, 28, 40))
        y += 55
    draw.line((34, 492, width - 34, 492), fill=(225, 228, 235), width=2)
    draw.text((34, 512), "A short original story narrated by " + narrator["name"], font=font(20, False), fill=(91, 99, 115))
    image.save(path)

def _ass_time(seconds):
    total = max(0, int(round(seconds * 100)))
    hours = total // 360000
    minutes = (total // 6000) % 60
    centiseconds = total % 100
    secs = (total // 100) % 60
    return f"{hours}:{minutes:02d}:{secs:02d}.{centiseconds:02d}"

def _safe_ass_text(value):
    return str(value).replace("\\", "／").replace("{", "(").replace("}", ")").replace("\n", " ").replace("\r", " ").upper()

def write_captions(words, path):
    header = (
        "[Script Info]\n"
        "ScriptType: v4.00+\n"
        "PlayResX: 1080\n"
        "PlayResY: 1920\n"
        "ScaledBorderAndShadow: yes\n"
        "[V4+ Styles]\n"
        "Format: Name,Fontname,Fontsize,PrimaryColour,OutlineColour,Bold,Italic,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV\n"
        "Style: Caption,DejaVu Sans,82,&H00FFFFFF,&H00101010,1,0,1,5,1,2,70,70,440\n"
        "[Events]\n"
        "Format: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text\n"
    )
    lines = []
    # Show short readable word groups rather than rapidly flashing one word at a time.
    for index in range(0, len(words), 3):
        group = words[index:index + 3]
        start = max(0.0, float(group[0][1]))
        end = max(start + 0.12, float(group[-1][2]))
        text = " ".join(_safe_ass_text(item[0]) for item in group)
        lines.append(
            f"Dialogue: 0,{_ass_time(start)},{_ass_time(end)},Caption,,0,0,0,,{text}\n"
        )
    Path(path).write_text(header + "".join(lines), encoding="utf-8")
    return max((float(item[2]) for item in words), default=0.0)

def create_original_arcade_loop(output_path):
    """Create a small original, non-branded arcade-runner-style loop if no licensed gameplay clip is supplied."""
    width, height = 540, 960
    fps, seconds = 24, 6
    frame_dir = WORK_DIR / "arcade_frames"
    frame_dir.mkdir(parents=True, exist_ok=True)

    obstacle_specs = [
        (0.30, 0.14, 0), (0.68, 0.38, 1), (0.48, 0.72, 2),
        (0.24, 0.92, 1), (0.76, 0.02, 2), (0.52, 0.50, 0),
    ]

    for frame_index in range(fps * seconds):
        phase = frame_index / (fps * seconds)
        image = Image.new("RGB", (width, height), (7, 11, 28))
        draw = ImageDraw.Draw(image, "RGBA")
        # Layered horizontal bands create a dark gradient without a slow per-pixel loop.
        for y in range(0, height, 12):
            blend = y / height
            base = (int(8 + 10 * blend), int(13 + 8 * blend), int(31 + 22 * blend))
            draw.rectangle((0, y, width, min(height, y + 12)), fill=base)
        # Distant neon horizon and a perspective running track.
        draw.ellipse((110, 135, 430, 350), outline=(38, 208, 239, 100), width=3)
        draw.ellipse((155, 175, 385, 320), outline=(137, 92, 255, 110), width=2)
        track = [(220, 270), (320, 270), (width + 130, height), (-130, height)]
        draw.polygon(track, fill=(18, 28, 57, 220))
        draw.line((220, 270, -20, height), fill=(54, 222, 242, 210), width=4)
        draw.line((320, 270, width + 20, height), fill=(54, 222, 242, 210), width=4)

        for lane in (0.38, 0.50, 0.62):
            top_x = width * lane
            bottom_x = width * (0.5 + (lane - 0.5) * 2.9)
            draw.line((top_x, 300, bottom_x, height), fill=(94, 112, 171, 120), width=2)

        scroll = (frame_index * 13) % 120
        for row in range(9):
            y = 300 + row * 105 + scroll
            if y < height:
                perspective = (y - 270) / (height - 270)
                half = 48 + int(perspective * 350)
                draw.line((width // 2 - half, y, width // 2 + half, y), fill=(55, 145, 204, 60), width=2)

        palette = [(34, 220, 244, 230), (155, 110, 255, 235), (255, 179, 78, 235)]
        for x_factor, offset, color_index in obstacle_specs:
            y = int(((frame_index * 12 + offset * height) % (height + 180)) - 110)
            if y < 300:
                continue
            scale = max(0.30, (y - 240) / 720)
            center_x = int(width * x_factor)
            box_w, box_h = int(34 + 32 * scale), int(28 + 38 * scale)
            color = palette[color_index]
            draw.rounded_rectangle(
                (center_x - box_w, y - box_h, center_x + box_w, y + box_h),
                radius=max(6, int(12 * scale)),
                fill=(color[0], color[1], color[2], 55),
                outline=color,
                width=max(2, int(4 * scale)),
            )

        # Original abstract runner avatar, not a character from an existing game.
        bob = int(math.sin(frame_index / 4) * 8)
        avatar_x = width // 2
        avatar_y = 745 + bob
        draw.ellipse((avatar_x - 62, avatar_y + 86, avatar_x + 62, avatar_y + 112), fill=(0, 0, 0, 110))
        draw.rounded_rectangle((avatar_x - 35, avatar_y - 22, avatar_x + 35, avatar_y + 78), radius=22, fill=(44, 209, 229, 255), outline=(222, 255, 255, 255), width=3)
        draw.ellipse((avatar_x - 31, avatar_y - 80, avatar_x + 31, avatar_y - 18), fill=(238, 245, 255, 255), outline=(81, 222, 242, 255), width=4)
        draw.ellipse((avatar_x - 12, avatar_y - 58, avatar_x - 3, avatar_y - 49), fill=(23, 36, 72, 255))
        draw.ellipse((avatar_x + 4, avatar_y - 58, avatar_x + 13, avatar_y - 49), fill=(23, 36, 72, 255))
        draw.line((avatar_x - 18, avatar_y + 25, avatar_x - 53, avatar_y + 55 + bob), fill=(243, 249, 255, 255), width=11)
        draw.line((avatar_x + 18, avatar_y + 25, avatar_x + 52, avatar_y + 52 - bob), fill=(243, 249, 255, 255), width=11)
        draw.text((25, 30), "ORIGINAL ARCADE RUN", font=font(20), fill=(221, 239, 255, 220))
        draw.text((25, 62), "GENERATED GAME-STYLE BACKGROUND", font=font(13, False), fill=(132, 185, 215, 210))
        image.save(frame_dir / f"frame_{frame_index:04d}.png", optimize=True)

    subprocess.run(
        [
            "ffmpeg", "-y", "-framerate", str(fps), "-i", str(frame_dir / "frame_%04d.png"),
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "24",
            "-pix_fmt", "yuv420p", "-an", str(output_path),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    return str(output_path)

def build(post, post_type, narrator, words, voice_path, output_path):
    WORK_DIR.mkdir(parents=True, exist_ok=True)
    GAME_DIR.mkdir(parents=True, exist_ok=True)
    MUSIC_DIR.mkdir(parents=True, exist_ok=True)

    games = (
        glob.glob(str(GAME_DIR / "*.mp4"))
        + glob.glob(str(GAME_DIR / "*.mov"))
        + glob.glob(str(GAME_DIR / "*.webm"))
    )
    if games:
        game = random.choice(games)
    else:
        game = create_original_arcade_loop(str(WORK_DIR / "original_arcade_loop.mp4"))

    voice_duration = duration(voice_path)
    required_duration = voice_duration + 0.8
    game_duration = duration(game)
    seek = random.uniform(0, max(game_duration - required_duration - 0.5, 0)) if game_duration > required_duration + 0.5 else 0

    card_path = str(WORK_DIR / "story_card.png")
    subtitles_path = str(WORK_DIR / "captions.ass")
    draw_story_card(post, post_type, narrator, card_path)
    title_end = min(max(2.7, len(post["title"].split()) * 0.28), 5.0)
    write_captions(words, subtitles_path)

    music_files = (
        glob.glob(str(MUSIC_DIR / "*.mp3"))
        + glob.glob(str(MUSIC_DIR / "*.wav"))
        + glob.glob(str(MUSIC_DIR / "*.m4a"))
    )
    command = [
        "ffmpeg", "-y",
        "-stream_loop", "-1", "-ss", str(seek), "-i", game,
        "-i", voice_path,
    ]
    if music_files:
        music_path = random.choice(music_files)
        command += ["-stream_loop", "-1", "-i", music_path]
        card_input = 3
        audio_filter = "[1:a]volume=1.0[voice];[2:a]volume=0.12[music];[voice][music]amix=inputs=2:duration=first:dropout_transition=2,alimiter=limit=0.95[a]"
    else:
        card_input = 2
        audio_filter = "[1:a]aresample=44100,alimiter=limit=0.95[a]"

    filters = (
        "[0:v]scale=1080:1920:force_original_aspect_ratio=increase,"
        "crop=1080:1920,setsar=1[bg];"
        f"[bg][{card_input}:v]overlay=(W-w)/2:(H-h)/2-240:"
        f"enable='lt(t,{title_end})'[carded];"
        f"[carded]subtitles={subtitles_path}:force_style='FontName=DejaVu Sans,FontSize=48,Outline=4,Shadow=1,Alignment=2,MarginV=420'[v];"
        + audio_filter
    )
    command += [
        "-i", card_path,
        "-filter_complex", filters,
        "-map", "[v]", "-map", "[a]",
        "-t", str(required_duration),
        "-r", "30",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "22",
        "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "160k",
        "-movflags", "+faststart",
        output_path,
    ]
    subprocess.run(command, check=True)
