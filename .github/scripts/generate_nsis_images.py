from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "public" / "crafters-horizon-reversed-2048.png"
ICON_DIR = ROOT / "src-tauri" / "icons"


def main():
    ICON_DIR.mkdir(parents=True, exist_ok=True)
    with Image.open(SOURCE) as source:
        source = source.convert("RGB")
        background = source.getpixel((0, 0))
        sidebar = Image.new("RGB", (164, 314), background)
        logo = ImageOps.contain(source, (164, 164), method=Image.Resampling.LANCZOS)
        sidebar.paste(logo, ((164 - logo.width) // 2, (314 - logo.height) // 2))
        sidebar.save(ICON_DIR / "nsis-sidebar.bmp", format="BMP")

        header = ImageOps.fit(
            source,
            (150, 57),
            method=Image.Resampling.LANCZOS,
            centering=(0.5, 0.4),
        )
        header.save(ICON_DIR / "nsis-header.bmp", format="BMP")


if __name__ == "__main__":
    main()
