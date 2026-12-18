"""Reproducible synthetic comparison. These traces are not user handwriting."""

from __future__ import annotations

import math
import random
from statistics import median
from time import perf_counter

from airpen import (
    ExponentialMovingAverageFilter, InterpolationMethod, KalmanFilter2D,
    OneEuroFilter, Point, sample_segment,
)


TIMING_REPEATS = 20


def path(kind: str, t: float) -> Point:
    if kind == "wave":
        return Point(0.08 + 0.84 * t, 0.5 + 0.17 * math.sin(2 * math.pi * t))
    if t < 0.5:
        return Point(0.1 + 1.6 * t, 0.3)
    return Point(0.9, 0.3 + 1.2 * (t - 0.5))


def noisy_trace(kind: str, count: int, seed: int) -> tuple[list[Point], list[Point]]:
    rng = random.Random(seed)
    clean = [path(kind, i / (count - 1)) for i in range(count)]
    observed = [Point(p.x + rng.gauss(0, 0.0025),
                      p.y + rng.gauss(0, 0.0025) + 0.001 * (-1) ** i)
                for i, p in enumerate(clean)]
    return clean, observed


def rmse(actual: list[Point], expected: list[Point]) -> float:
    return math.sqrt(sum((a.x - e.x) ** 2 + (a.y - e.y) ** 2
                         for a, e in zip(actual, expected)) / len(expected))


def residual_jitter(actual: list[Point], expected: list[Point]) -> float:
    errors = [Point(a.x - e.x, a.y - e.y) for a, e in zip(actual, expected)]
    if len(errors) < 3:
        return 0.0
    total = 0.0
    for a, b, c in zip(errors, errors[1:], errors[2:]):
        total += (c.x - 2 * b.x + a.x) ** 2 + (c.y - 2 * b.y + a.y) ** 2
    return math.sqrt(total / (len(errors) - 2))


def compare_filters() -> None:
    print("Motion filters: 300 samples at 30 Hz; values are synthetic normalized-coordinate errors")
    print("trace,filter,rmse,jitter_ratio,us_per_sample")
    for trace_name in ("wave", "corner"):
        clean, observed = noisy_trace(trace_name, 300, 17)
        factories = {
            "raw": lambda: None,
            "ema": ExponentialMovingAverageFilter,
            "one_euro": OneEuroFilter,
            "one_euro_fast": lambda: OneEuroFilter(min_cutoff=2.0, beta=0.10),
            "one_euro_responsive": lambda: OneEuroFilter(min_cutoff=4.0, beta=0.30),
            "kalman": KalmanFilter2D,
            "kalman_predict_20ms": lambda: KalmanFilter2D(prediction_horizon=0.020),
        }
        raw_jitter = residual_jitter(observed, clean)
        for name, factory in factories.items():
            timings = []
            output = observed
            for _ in range(TIMING_REPEATS):
                filter_ = factory()
                start_time = perf_counter()
                if filter_ is None:
                    output = observed
                else:
                    output = [filter_.filter(point, i / 30) for i, point in enumerate(observed)]
                timings.append(perf_counter() - start_time)
            ratio = residual_jitter(output, clean) / raw_jitter
            elapsed = median(timings)
            print(f"{trace_name},{name},{rmse(output, clean):.6f},{ratio:.3f},{elapsed / len(observed) * 1e6:.2f}")


def compare_curves() -> None:
    print("\nCurve interpolation: fixed clean synthetic samples; Euclidean error against analytic path")
    print("trace,curve,rmse,us_per_input_segment")
    for trace_name in ("wave", "corner"):
        count, subdivisions = 80, 8
        clean = [path(trace_name, i / (count - 1)) for i in range(count)]
        for method in (InterpolationMethod.LINEAR, InterpolationMethod.BEZIER,
                       InterpolationMethod.CATMULL_ROM):
            errors = []
            for i in range(count - 1):
                points = sample_segment(clean[i], clean[i + 1],
                                        clean[max(i - 1, 0)], clean[min(i + 2, count - 1)],
                                        method, subdivisions)
                for step, point in enumerate(points, start=1):
                    target_t = (i + step / subdivisions) / (count - 1)
                    truth = path(trace_name, target_t)
                    errors.append((point.x - truth.x) ** 2 + (point.y - truth.y) ** 2)
            timings = []
            for _ in range(TIMING_REPEATS):
                start_time = perf_counter()
                for i in range(count - 1):
                    sample_segment(clean[i], clean[i + 1], clean[max(i - 1, 0)],
                                   clean[min(i + 2, count - 1)], method, subdivisions)
                timings.append(perf_counter() - start_time)
            elapsed = median(timings)
            print(f"{trace_name},{method.name.lower()},{math.sqrt(sum(errors) / len(errors)):.6f},{elapsed / (count - 1) * 1e6:.2f}")


if __name__ == "__main__":
    compare_filters()
    compare_curves()
