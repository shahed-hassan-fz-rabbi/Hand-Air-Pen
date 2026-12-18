"""Central Mist & Lagoon colors and desktop theme tokens."""

from __future__ import annotations


LIGHT = {
    "primary": "#245E68",
    "primary_hover": "#1D5059",
    "primary_pressed": "#173C45",
    "accent": "#269C93",
    "accent_hover": "#20867F",
    "mint_light": "#D8ECEB",
    "mint_soft": "#EDF7F6",
    "canvas": "#FFFFFF",
    "app_bg": "#F7FAFA",
    "surface": "#FFFFFF",
    "text": "#173C45",
    "text_secondary": "#587478",
    "muted": "#718A8D",
    "border": "#DFE9E9",
    "divider": "#E7EEEE",
    "success": "#218568",
    "warning": "#D99A32",
    "error": "#D95353",
    "info": "#397DB7",
    "focus": "#269C93",
    "shadow": "rgba(23,60,69,0.08)",
}

DARK = {
    "primary": "#46C5B7",
    "primary_hover": "#5CD0C3",
    "primary_pressed": "#32A99D",
    "accent": "#46C5B7",
    "accent_hover": "#5CD0C3",
    "mint_light": "#29484B",
    "mint_soft": "#233A3D",
    "canvas": "#FFFFFF",
    "app_bg": "#101D20",
    "surface": "#192C30",
    "floating": "#20373B",
    "text": "#EFF8F7",
    "text_secondary": "#A6C3C3",
    "muted": "#88A5A6",
    "border": "#304A4D",
    "divider": "#2A4144",
    "success": "#57C99F",
    "warning": "#F0BD60",
    "error": "#F07B7B",
    "info": "#80B8EB",
    "focus": "#46C5B7",
    "shadow": "rgba(0,0,0,0.22)",
}

INK_PALETTE = (
    "#173C45", "#269C93", "#397DB7", "#7857C8",
    "#E66060", "#F1A53C", "#202020", "#FFFFFF",
)

BOARD_COLORS = (
    ("White", "#FFFFFF"),
    ("Soft white", "#F8FAFA"),
    ("Mist", "#EAF6F5"),
    ("Cream", "#FFF8E9"),
    ("Soft pink", "#FFF0F3"),
    ("Lavender", "#F2EFFF"),
    ("Sky blue", "#EFF6FF"),
    ("Chalkboard", "#173C45"),
    ("Dark gray", "#202629"),
    ("Black", "#000000"),
)

PATTERNS = (
    ("Plain", "plain"),
    ("Dots", "dots"),
    ("Small grid", "small-grid"),
    ("Large grid", "large-grid"),
    ("Ruled lines", "ruled"),
    ("Graph paper", "graph"),
    ("Math grid", "math"),
    ("Isometric", "isometric"),
)

DEFAULT_BOARD = {
    "title": "Untitled Board",
    "background_color": "#FFFFFF",
    "pattern": "plain",
    "pattern_color": "#DFE9E9",
    "pattern_opacity": 0.75,
    "pattern_spacing": 24,
}


def stylesheet(colors: dict[str, str]) -> str:
    """Return the centralized light/dark widget theme stylesheet."""
    return f"""
    QWidget {{
        color: {colors['text']};
        font-family: 'Inter', 'Segoe UI', sans-serif;
        font-size: 13px;
    }}
    QMainWindow, QWidget#workspace {{ background: {colors['app_bg']}; }}
    QFrame#floatingPanel, QFrame#popupPanel {{
        background: {colors['surface']};
        border: 1px solid {colors['border']};
        border-radius: 14px;
    }}
    QFrame#popupPanel {{ border-radius: 16px; }}
    QToolButton, QPushButton {{
        color: {colors['text']};
        background: transparent;
        border: 1px solid transparent;
        border-radius: 9px;
        min-width: 34px;
        min-height: 34px;
        padding: 2px 0;
    }}
    QToolButton:hover, QPushButton:hover {{
        background: {colors['mint_soft']};
        border-color: {colors['border']};
    }}
    QToolButton:pressed, QPushButton:pressed {{
        background: {colors['mint_light']};
    }}
    QToolButton:checked {{
        color: {colors['primary']};
        background: {colors['mint_soft']};
        border-color: {colors['mint_light']};
    }}
    QPushButton#primaryAction {{
        background: {colors['primary']};
        border-color: {colors['primary']};
        color: {'#101D20' if colors is DARK else '#FFFFFF'};
        font-weight: 600;
        min-height: 38px;
        padding: 0 16px;
    }}
    QPushButton#primaryAction:hover {{ background: {colors['primary_hover']}; }}
    QPushButton#primaryAction:pressed {{ background: {colors['primary_pressed']}; }}
    QLineEdit, QComboBox, QSpinBox {{
        background: {colors['app_bg']};
        border: 1px solid {colors['border']};
        border-radius: 8px;
        padding: 6px 9px;
        selection-background-color: {colors['accent']};
    }}
    QSlider::groove:horizontal {{
        height: 4px;
        background: {colors['border']};
        border-radius: 2px;
    }}
    QSlider::sub-page:horizontal {{
        background: {colors['accent']}; border-radius: 2px;
    }}
    QSlider::handle:horizontal {{
        background: {colors['surface']};
        border: 2px solid {colors['accent']};
        width: 14px; height: 14px; margin: -6px 0; border-radius: 8px;
    }}
    QToolTip {{
        background: {colors['primary_pressed']};
        color: #FFFFFF; border: 0; padding: 5px 8px; border-radius: 6px;
    }}
    QToolButton:focus, QPushButton:focus, QLineEdit:focus, QComboBox:focus {{
        border: 2px solid {colors['focus']};
    }}
    QScrollBar:horizontal, QScrollBar:vertical {{ background: transparent; border: none; }}
    QScrollBar::handle:horizontal, QScrollBar::handle:vertical {{
        background: {colors['muted']}; border-radius: 4px; min-width: 32px; min-height: 32px;
    }}
    """
