"""Camera independent gesture and ink primitives for the AirPen prototype."""

from .calibration import CalibrationProfile, CalibrationSession
from .engine import AirPenEngine, EngineOutput, InkEvent, InkEventType
from .filters import ExponentialMovingAverageFilter, KalmanFilter2D, OneEuroFilter
from .gestures import Gesture, GestureClassifier
from .interpolation import InterpolationMethod, StrokeInterpolator, sample_segment
from .models import EngineState, HandObservation, Landmark, Point

__all__ = [
    "AirPenEngine", "CalibrationProfile", "CalibrationSession", "EngineOutput", "EngineState",
    "ExponentialMovingAverageFilter", "Gesture", "GestureClassifier", "HandObservation", "InkEvent",
    "InkEventType", "InterpolationMethod", "KalmanFilter2D", "Landmark",
    "OneEuroFilter", "Point", "StrokeInterpolator", "sample_segment",
]
