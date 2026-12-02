import json
from base64 import b64encode
from io import BytesIO
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile
from PIL import Image

work = Path(__file__).resolve().parent
outputs = work.parent / "outputs"
outputs.mkdir(parents=True, exist_ok=True)

def jpeg(filename, max_edge):
    buffer = BytesIO()
    with Image.open(work / filename) as original:
        image = original.convert("RGB")
        image.thumbnail((max_edge, max_edge), Image.Resampling.LANCZOS)
        image.save(buffer, format="JPEG", quality=89, optimize=True)
    return buffer.getvalue()

map_image = jpeg("training-ground.png", 1672)
portrait = jpeg("title-landscape-v2.png", 1672)
combat_texture = jpeg("combat-textures.png", 1536)
fighter_buffer = BytesIO()
with Image.open(work / "fighter-atlas.png") as original:
    original.convert("RGBA").resize((704, 352), Image.Resampling.LANCZOS).save(
        fighter_buffer, format="WEBP", quality=89, method=6
    )
fighter_sheet = fighter_buffer.getvalue()
school_sheet = Image.new("RGBA", (704, 352))
for row, (name, centers) in enumerate((
    ("charge", (550, 333, 550, 278)),
    ("venom", (550, 336, 553, 309)),
)):
    with Image.open(work / f"{name}-poses.png") as source:
        grid_width, grid_height = source.width // 2, source.height // 2
        for column, center in enumerate(centers):
            x, y = (column % 2) * grid_width, (column // 2) * grid_height
            frame = source.crop((x, y, x + grid_width, y + grid_height))
            frame = frame.crop((center - 220, -17, center + 252, 455))
            school_sheet.alpha_composite(frame.resize((176, 176), Image.Resampling.LANCZOS),
                                         (column * 176, row * 176))
school_buffer = BytesIO()
school_sheet.save(school_buffer, format="WEBP", quality=89, method=6)
school_heroes = school_buffer.getvalue()
weather_buffer = BytesIO()
with Image.open(work / "weather-atlas.png") as original:
    original.convert("RGBA").resize((896, 896), Image.Resampling.LANCZOS).save(
        weather_buffer, format="WEBP", quality=90, method=5
    )
weather_sheet = weather_buffer.getvalue()
pixelfx_wind = (work / "pixelfx-wind.webp").read_bytes()
pixelfx_source = work / "pixelfx-tornado"
pixelfx_license = (pixelfx_source / "LICENSE").read_text(encoding="utf-8")
pixelfx_notice = (pixelfx_source / "NOTICE.md").read_text(encoding="utf-8")
pixelfx_revision = (pixelfx_source / "REVISION").read_text(encoding="utf-8").strip()
pixelfx_attribution = (
    "Pixelfx / nature/tornado, by Patch.\n"
    f"Source: https://github.com/patch-gg/pixelfx/tree/{pixelfx_revision}\n"
    "Used here as a recolored, baked animation.\n\n" + pixelfx_license + "\n\n" + pixelfx_notice
)
card_sheets = {
    f"__CARD_{name.replace('-', '_').upper()}__": (f"assets/card-{name}.jpg", jpeg(f"card-{name}.png", 1440))
    for name in ("combat-a", "combat-b", "buff-a", "buff-b")
}
template = (work / "game.html").read_text(encoding="utf-8-sig").replace(
    "__ORDINARY_ARTS__", (work / "ordinary-arts.js").read_text(encoding="utf-8")
).replace("__BUFF_ARTS__", (work / "buff-arts.js").read_text(encoding="utf-8")).replace(
    "__DIFFICULTY__", (work / "difficulty.js").read_text(encoding="utf-8")
).replace(
    "__COMBAT_VFX__", (work / "combat-vfx.js").read_text(encoding="utf-8")
).replace(
    "__PAUSE_BOOK__", (work / "pause-book.js").read_text(encoding="utf-8")
).replace(
    "__FIGHTER_MOTION__", (work / "fighter-motion.js").read_text(encoding="utf-8")
).replace(
    "__WEATHER_MOTION__", (work / "weather-motion.js").read_text(encoding="utf-8")
).replace("__PIXELFX_WIND_META__", (work / "pixelfx-wind.json").read_text(encoding="utf-8")).replace(
    "__ULTIMATE__", (work / "ultimate.js").read_text(encoding="utf-8")
).replace(
    "__SWORD_SCHOOLS__", (work / "sword-schools.js").read_text(encoding="utf-8")
).replace(
    "__ULTIMATE_SCHOOLS__", (work / "ultimate-schools.js").read_text(encoding="utf-8")
).replace(
    "__ACHIEVEMENTS__", (work / "achievements.js").read_text(encoding="utf-8")
).replace(
    "__META__", (work / "meta.js").read_text(encoding="utf-8")
).replace(
    "__BOSS_MOVES__", (work / "boss-moves.js").read_text(encoding="utf-8")
).replace(
    "__JUICE__", (work / "juice.js").read_text(encoding="utf-8")
)
sound_effects = {path.stem: path.read_bytes() for path in sorted((work / "sfx").glob("*.mp3"))}
dragon_buffer = BytesIO()
with Image.open(work / "ink-dragon.png") as original:
    dragon = original.convert("RGBA")
    visible = dragon.getchannel("A").point(lambda a: 255 if a > 24 else 0)
    dragon = dragon.crop(visible.getbbox())
    dragon.thumbnail((830, 420), Image.Resampling.LANCZOS)
    dragon.save(dragon_buffer, format="WEBP", quality=90, method=6)
dragon_sprite = dragon_buffer.getvalue()

def inline(data, kind="jpeg"):
    return "data:image/" + kind + ";base64," + b64encode(data).decode("ascii")

preview = template.replace("__BACKDROP__", inline(map_image)).replace("__PORTRAIT__", inline(portrait)).replace(
    "__DRAGON__", inline(dragon_sprite, "webp")
)
for placeholder, (_, content) in card_sheets.items():
    preview = preview.replace(placeholder, inline(content))
preview = preview.replace("__COMBAT_TEXTURE__", inline(combat_texture))
preview = preview.replace("__FIGHTER_SHEET__", inline(fighter_sheet, "webp"))
preview = preview.replace("__SCHOOL_HEROES__", inline(school_heroes, "webp"))
preview = preview.replace("__WEATHER_SHEET__", inline(weather_sheet, "webp"))
preview = preview.replace("__PIXELFX_WIND__", inline(pixelfx_wind, "webp"))
preview = preview.replace("__SFX__", json.dumps(
    {name: "data:audio/mpeg;base64," + b64encode(data).decode("ascii") for name, data in sound_effects.items()}
))
preview = preview.replace("</html>", "<!--\n" + pixelfx_attribution + "\n-->\n</html>")
(outputs / "night-ferry.html").write_text(preview, encoding="utf-8")

stage = work / "h5-stage"
(stage / "assets").mkdir(parents=True, exist_ok=True)
page = template.replace("__BACKDROP__", "./assets/training-ground.jpg").replace(
    "__PORTRAIT__", "./assets/title-cover.jpg"
).replace("__DRAGON__", "./assets/ink-dragon.webp")
for placeholder, (path, _) in card_sheets.items():
    page = page.replace(placeholder, "./" + path)
page = page.replace("__COMBAT_TEXTURE__", "./assets/combat-textures.jpg")
page = page.replace("__FIGHTER_SHEET__", "./assets/fighter-sheet.webp")
page = page.replace("__SCHOOL_HEROES__", "./assets/school-heroes.webp")
page = page.replace("__WEATHER_SHEET__", "./assets/weather-sheet.webp")
page = page.replace("__PIXELFX_WIND__", "./assets/pixelfx-wind.webp")
page = page.replace("__SFX__", json.dumps({name: f"./assets/sfx/{name}.mp3" for name in sound_effects}))
files = {
    "index.html": page.encode(),
    "assets/training-ground.jpg": map_image,
    "assets/title-cover.jpg": portrait,
    "assets/ink-dragon.webp": dragon_sprite,
    "assets/combat-textures.jpg": combat_texture,
    "assets/fighter-sheet.webp": fighter_sheet,
    "assets/school-heroes.webp": school_heroes,
    "assets/weather-sheet.webp": weather_sheet,
    "assets/pixelfx-wind.webp": pixelfx_wind,
    "licenses/pixelfx.txt": pixelfx_attribution.encode(),
    **dict(card_sheets.values()),
    **{f"assets/sfx/{name}.mp3": data for name, data in sound_effects.items()}
}
with ZipFile(outputs / "jianzou-pianfeng-h5.zip", "w", compression=ZIP_DEFLATED) as package:
    # TapTap requires exactly one game folder at the archive root.
    for name, data in files.items():
        package.writestr("game/" + name, data)
        target = stage / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)

with ZipFile(outputs / "jianzou-pianfeng-h5.zip") as package:
    assert package.testzip() is None, "H5 archive checksum failed"
    assert {name.split("/", 1)[0] for name in package.namelist()} == {"game"}
    assert "game/index.html" in package.namelist(), "Missing TapTap game entry"

(work / "check-game.js").write_text(template.split("<script>", 1)[1].split("</script>", 1)[0], encoding="utf-8")
