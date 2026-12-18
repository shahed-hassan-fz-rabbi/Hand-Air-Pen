import unittest
from math import cos, radians, sin
from tempfile import TemporaryDirectory
from types import SimpleNamespace

from airpen import (
    AirPenEngine, CalibrationProfile, CalibrationSession, EngineState, Gesture, GestureClassifier,
    ExponentialMovingAverageFilter, HandObservation, InkEventType, InterpolationMethod,
    KalmanFilter2D, Landmark, OneEuroFilter, Point, StrokeInterpolator, sample_segment,
)
from airpen.camera_demo import _select_hand


def pose(extended=(True, False, False, False), thumb_extended=False, pinch=False, time=0.0):
    lm = [Landmark(0.5, 0.7) for _ in range(21)]
    lm[0] = Landmark(0.5, 0.82)
    finger_x = (0.43, 0.47, 0.51, 0.55)
    for x, (mcp, pip, dip, tip), is_extended in zip(
        finger_x, ((5, 6, 7, 8), (9, 10, 11, 12), (13, 14, 15, 16), (17, 18, 19, 20)), extended
    ):
        lm[mcp] = Landmark(x, 0.61)
        lm[pip] = Landmark(x, 0.51)
        lm[dip] = Landmark(x, 0.41 if is_extended else 0.55)
        lm[tip] = Landmark(x, 0.31 if is_extended else 0.57)
    lm[2] = Landmark(0.39, 0.71)
    lm[3] = Landmark(0.35, 0.69)
    lm[4] = Landmark(0.31, 0.67) if thumb_extended else Landmark(0.43, 0.72)
    if pinch:
        lm[4] = lm[8]
    return HandObservation(time, tuple(lm), 1.0, "right")


def index_angle(hand, angle_degrees):
    lm = list(hand.landmarks)
    theta = radians(180 - angle_degrees)
    lm[8] = Landmark(lm[6].x + 0.1 * sin(theta), lm[6].y - 0.1 * cos(theta))
    return HandObservation(hand.timestamp, tuple(lm), hand.confidence, hand.handedness)


class GestureTests(unittest.TestCase):
    def setUp(self):
        self.classifier = GestureClassifier()

    def test_default_gesture_poses(self):
        cases = (
            (pose((True, False, False, False)), Gesture.DRAW),
            (pose((True, True, False, False)), Gesture.HOVER),
            (pose((True, True, True, True), thumb_extended=True), Gesture.ERASE),
            (pose((False, False, False, False)), Gesture.PAUSE),
            (pose((True, False, False, False), pinch=True), Gesture.SELECT),
        )
        for hand, expected in cases:
            with self.subTest(expected=expected):
                self.assertEqual(self.classifier.classify(hand), expected)

    def test_low_confidence_and_incomplete_landmarks_are_rejected(self):
        hand = pose()
        self.assertEqual(self.classifier.classify(HandObservation(0, hand.landmarks[:20])), Gesture.NONE)
        self.assertEqual(self.classifier.classify(HandObservation(0, hand.landmarks, 0.1)), Gesture.NONE)

    def test_joint_hysteresis_retains_pose_between_enter_and_release_angles(self):
        hand = pose()
        self.assertEqual(self.classifier.classify(hand), Gesture.DRAW)
        self.assertEqual(self.classifier.classify(index_angle(hand, 145)), Gesture.DRAW)
        self.assertEqual(self.classifier.classify(index_angle(hand, 139)), Gesture.PAUSE)


class CalibrationAndFilterTests(unittest.TestCase):
    def test_calibration_mirrors_clamps_and_maps_bounds(self):
        profile = CalibrationProfile(0.1, 0.2, 0.9, 0.8, mirror_x=True)
        self.assertEqual(profile.map(Point(0.1, 0.2)), Point(1.0, 0.0))
        self.assertEqual(profile.map(Point(0.9, 0.8)), Point(0.0, 1.0))
        self.assertEqual(profile.map(Point(-2, 2)), Point(1.0, 1.0))

    def test_guided_calibration_builds_and_persists_a_local_profile(self):
        session = CalibrationSession(mirror_x=False, sensitivity=1.2)
        for i in range(8):
            for j in range(8):
                session.add(Point(0.2 + i * 0.08, 0.15 + j * 0.1))
        profile = session.finish()
        self.assertLess(profile.left, 0.25)
        self.assertGreater(profile.right, 0.7)
        with TemporaryDirectory() as folder:
            path = f"{folder}/calibration.json"
            profile.save(path)
            self.assertEqual(CalibrationProfile.load(path), profile)

    def test_calibration_session_rejects_too_few_or_too_narrow_samples(self):
        session = CalibrationSession()
        with self.assertRaises(ValueError):
            session.finish()
        for _ in range(20):
            session.add(Point(0.5, 0.5))
        with self.assertRaises(ValueError):
            session.finish()

    def test_filter_initializes_exactly_and_responds_faster_to_fast_motion(self):
        filter_ = OneEuroFilter()
        self.assertEqual(filter_.filter(Point(0, 0), 0), Point(0, 0))
        slow = filter_.filter(Point(0.01, 0), 1 / 30)
        filter_.reset()
        filter_.filter(Point(0, 0), 0)
        fast = filter_.filter(Point(0.5, 0), 1 / 30)
        self.assertGreater(fast.x, slow.x)
        self.assertLess(fast.x, 0.5)

    def test_kalman_estimates_velocity_and_prediction_leads_unpredicted_point(self):
        filter_ = KalmanFilter2D(prediction_horizon=0.02)
        first = filter_.filter(Point(0.0, 0.0), 0.0)
        self.assertEqual(first, Point(0.0, 0.0))
        filter_.filter(Point(0.08, 0.0), 1 / 30)
        predicted = filter_.filter(Point(0.16, 0.0), 2 / 30)
        self.assertGreater(filter_.velocity.x, 0.0)
        baseline = KalmanFilter2D()
        baseline.filter(Point(0.0, 0.0), 0.0)
        baseline.filter(Point(0.08, 0.0), 1 / 30)
        unpredicted = baseline.filter(Point(0.16, 0.0), 2 / 30)
        self.assertGreater(predicted.x, unpredicted.x)

    def test_ema_initializes_exactly_then_blends_input(self):
        filter_ = ExponentialMovingAverageFilter(alpha=0.25)
        self.assertEqual(filter_.filter(Point(0, 0), 0), Point(0, 0))
        self.assertEqual(filter_.filter(Point(1, 0), 1 / 30), Point(0.25, 0))


class EngineTests(unittest.TestCase):
    def test_dwell_prevents_accidental_pen_down_and_loss_splits_strokes(self):
        engine = AirPenEngine(dwell_seconds=0.1)
        hand = pose()
        self.assertEqual(engine.update(hand, 0.0).events, ())
        self.assertEqual(engine.update(hand, 0.05).events, ())
        start = engine.update(hand, 0.11)
        self.assertEqual(start.state, EngineState.DRAWING)
        self.assertEqual([event.type for event in start.events], [InkEventType.STROKE_START])
        point = engine.update(hand, 0.12)
        self.assertEqual([event.type for event in point.events], [InkEventType.STROKE_POINT])

        lost = engine.update(None, 0.13)
        self.assertEqual(lost.state, EngineState.TRACKING_LOST)
        self.assertEqual([event.type for event in lost.events], [InkEventType.STROKE_END])

        engine.update(pose(time=0.14), 0.14)
        resumed = engine.update(pose(time=0.25), 0.25)
        self.assertEqual([event.type for event in resumed.events], [InkEventType.STROKE_START])

    def test_pose_change_lifts_pen_while_new_gesture_is_validated(self):
        engine = AirPenEngine(dwell_seconds=0.1)
        draw = pose()
        engine.update(draw, 0.0)
        engine.update(draw, 0.11)
        changed = engine.update(pose((True, True, False, False), time=0.12), 0.12)
        self.assertEqual(changed.state, EngineState.HOVER)
        self.assertEqual([event.type for event in changed.events], [InkEventType.STROKE_END])


class InterpolationTests(unittest.TestCase):
    def test_curves_end_at_the_sampled_anchor_and_bezier_differs_from_catmull(self):
        before, start, end, after = Point(0, 0.4), Point(0.3, 0.4), Point(0.7, 0.5), Point(1, 0.95)
        catmull = sample_segment(start, end, before, after, InterpolationMethod.CATMULL_ROM, 8)
        bezier = sample_segment(start, end, before, after, InterpolationMethod.BEZIER, 8)
        self.assertEqual(catmull[-1], end)
        self.assertEqual(bezier[-1], end)
        self.assertNotEqual(catmull[3], bezier[3])

    def test_streaming_curve_holds_one_sample_and_flushes_its_final_endpoint(self):
        curve = StrokeInterpolator(InterpolationMethod.CATMULL_ROM, subdivisions=4)
        start, middle, end = Point(0, 0), Point(0.4, 0.5), Point(1, 0.2)
        curve.start(start)
        self.assertEqual(curve.append(middle), ())
        resolved = curve.append(end)
        self.assertEqual(resolved[-1], middle)
        flushed = curve.finish()
        self.assertEqual(flushed[-1], end)

    def test_streaming_curve_keeps_a_sharp_corner_linear(self):
        curve = StrokeInterpolator(InterpolationMethod.CATMULL_ROM, subdivisions=4)
        start, corner, end = Point(0, 0), Point(0.5, 0), Point(0.5, 0.5)
        curve.start(start)
        curve.append(corner)
        incoming = curve.append(end)
        self.assertEqual(incoming[-1], corner)
        self.assertEqual(incoming[1], Point(0.25, 0.0))
        outgoing = curve.finish()
        self.assertEqual(outgoing[1], Point(0.5, 0.25))


class CameraAdapterTests(unittest.TestCase):
    @staticmethod
    def _landmarks(offset):
        return [SimpleNamespace(x=offset + i / 100, y=i / 100, z=-i / 100) for i in range(21)]

    def test_selects_highest_confidence_hand_and_preserves_handedness(self):
        result = SimpleNamespace(
            hand_landmarks=[self._landmarks(0.1), self._landmarks(0.2)],
            handedness=[
                [SimpleNamespace(score=0.61, category_name="Left")],
                [SimpleNamespace(score=0.93, category_name="Right")],
            ],
        )
        hand = _select_hand(result, 4.2)
        self.assertEqual(hand.timestamp, 4.2)
        self.assertEqual(hand.handedness, "Right")
        self.assertAlmostEqual(hand.confidence, 0.93)
        self.assertEqual(hand.landmarks[8], Landmark(0.28, 0.08, -0.08))

    def test_no_detected_hands_returns_none(self):
        self.assertIsNone(_select_hand(SimpleNamespace(hand_landmarks=[], handedness=[]), 0.0))

    def test_keeps_selected_handedness_and_lifts_for_a_distant_hand_switch(self):
        first = SimpleNamespace(
            hand_landmarks=[self._landmarks(0.2), self._landmarks(0.6)],
            handedness=[
                [SimpleNamespace(score=0.7, category_name="Right")],
                [SimpleNamespace(score=0.96, category_name="Left")],
            ],
        )
        selected = _select_hand(first, 1.0)
        self.assertEqual(selected.handedness, "Left")

        next_frame = SimpleNamespace(
            hand_landmarks=[self._landmarks(0.23), self._landmarks(0.61)],
            handedness=[
                [SimpleNamespace(score=0.68, category_name="Right")],
                [SimpleNamespace(score=0.99, category_name="Left")],
            ],
        )
        kept = _select_hand(next_frame, 1.03, selected)
        self.assertEqual(kept.handedness, "Left")

        switched = SimpleNamespace(
            hand_landmarks=[self._landmarks(0.2)],
            handedness=[[SimpleNamespace(score=0.99, category_name="Right")]],
        )
        self.assertIsNone(_select_hand(switched, 1.06, selected))


if __name__ == "__main__":
    unittest.main()
