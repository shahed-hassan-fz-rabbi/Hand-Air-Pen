from pathlib import Path

from PyInstaller.utils.hooks import collect_data_files, collect_dynamic_libs, collect_submodules

project_root = Path(SPECPATH).parent
datas = collect_data_files("mediapipe")
binaries = collect_dynamic_libs("mediapipe")
site_packages = project_root / ".venv" / "Lib" / "site-packages"
for distribution in site_packages.glob("*.dist-info"):
    license_dir = distribution / "licenses"
    if license_dir.is_dir():
        datas.append((str(license_dir), f"licenses/python/{distribution.name}"))
hiddenimports = collect_submodules(
    "mediapipe",
    filter=lambda name: not any(part in name for part in (
        ".test", ".tests", ".benchmark", ".metadata_writers",
    )),
)

model_path = project_root / "models" / "hand_landmarker.task"
if not model_path.is_file():
    raise FileNotFoundError(f"Download the model before packaging: {model_path}")
datas.append((str(model_path), "models"))
notices_path = project_root / "docs" / "THIRD_PARTY_LICENSES.md"
datas.append((str(notices_path), "licenses"))
assets_path = project_root / "src" / "likhio" / "assets"
datas.append((str(assets_path), "likhio/assets"))
font_licenses = project_root / "licenses" / "fonts"
if font_licenses.is_dir():
    datas.append((str(font_licenses), "licenses/fonts"))

a = Analysis(
    [str(project_root / "scripts" / "likhio_board.py")],
    pathex=[str(project_root / "src")],
    binaries=binaries,
    datas=datas,
    hiddenimports=hiddenimports,
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=["tkinter", "pytest"],
    noarchive=False,
)
pyz = PYZ(a.pure)
exe = EXE(
    pyz,
    a.scripts,
    [],
    name="LikhioBoard",
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=False,
    console=False,
    disable_windowed_traceback=False,
)
coll = COLLECT(
    exe,
    a.binaries,
    a.datas,
    strip=False,
    upx=False,
    name="LikhioBoard",
)
