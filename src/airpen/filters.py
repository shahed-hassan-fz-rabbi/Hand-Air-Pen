"""Adaptive low-pass smoothing. Parameters follow the One Euro filter model."""

from dataclasses import dataclass
from math import hypot, pi
from typing import Protocol

from .models import Point


class MotionFilter(Protocol):
    def filter(self, point: Point, timestamp: float) -> Point: ...
    def reset(self) -> None: ...


def _alpha(cutoff: float, dt: float) -> float:
    tau = 1.0 / (2.0 * pi * cutoff)
    return 1.0 / (1.0 + tau / dt)


@dataclass
class _LowPass:
    value: float | None = None

    def filter(self, value: float, alpha: float) -> float:
        self.value = value if self.value is None else alpha * value + (1.0 - alpha) * self.value
        return self.value

    def reset(self) -> None:
        self.value = None


class OneEuroFilter:
    """Smooths slow jitter while increasing responsiveness during fast motion."""

    def __init__(self, min_cutoff: float = 1.4, beta: float = 0.035, derivative_cutoff: float = 1.0):
        if min_cutoff <= 0 or derivative_cutoff <= 0 or beta < 0:
            raise ValueError("Cutoffs must be positive and beta cannot be negative.")
        self.min_cutoff = min_cutoff
        self.beta = beta
        self.derivative_cutoff = derivative_cutoff
        self._x = _LowPass()
        self._y = _LowPass()
        self._dx = _LowPass()
        self._dy = _LowPass()
        self._last: Point | None = None
        self._time: float | None = None

    def reset(self) -> None:
        self._x.reset()
        self._y.reset()
        self._dx.reset()
        self._dy.reset()
        self._last = None
        self._time = None

    def filter(self, point: Point, timestamp: float) -> Point:
        if self._time is not None and timestamp <= self._time:
            timestamp = self._time + 1e-6
        if self._time is None or self._last is None:
            self._time, self._last = timestamp, point
            self._x.value, self._y.value = point.x, point.y
            return point
        dt = timestamp - self._time
        dx = self._dx.filter((point.x - self._last.x) / dt, _alpha(self.derivative_cutoff, dt))
        dy = self._dy.filter((point.y - self._last.y) / dt, _alpha(self.derivative_cutoff, dt))
        speed = hypot(dx, dy)
        cutoff = self.min_cutoff + self.beta * speed
        result = Point(self._x.filter(point.x, _alpha(cutoff, dt)),
                       self._y.filter(point.y, _alpha(cutoff, dt)))
        self._time, self._last = timestamp, point
        return result


class ExponentialMovingAverageFilter:
    """Simple coordinate EMA used as a baseline in filter comparisons."""

    def __init__(self, alpha: float = 0.4):
        if not 0.0 < alpha <= 1.0:
            raise ValueError("alpha must be in (0, 1]")
        self.alpha = alpha
        self._value: Point | None = None

    def reset(self) -> None:
        self._value = None

    def filter(self, point: Point, timestamp: float) -> Point:
        if self._value is None:
            self._value = point
        else:
            self._value = Point(
                self.alpha * point.x + (1.0 - self.alpha) * self._value.x,
                self.alpha * point.y + (1.0 - self.alpha) * self._value.y,
            )
        return self._value


def _multiply(left: list[list[float]], right: list[list[float]]) -> list[list[float]]:
    return [[sum(left[i][k] * right[k][j] for k in range(len(right)))
             for j in range(len(right[0]))] for i in range(len(left))]


def _transpose(matrix: list[list[float]]) -> list[list[float]]:
    return [list(column) for column in zip(*matrix)]


class KalmanFilter2D:
    """Constant-velocity Kalman estimator with optional short-horizon prediction."""

    def __init__(self, measurement_noise: float = 0.0025, process_noise: float = 1.8,
                 prediction_horizon: float = 0.0):
        if measurement_noise <= 0 or process_noise <= 0 or prediction_horizon < 0:
            raise ValueError("Noise values must be positive and prediction cannot be negative.")
        self.measurement_noise = measurement_noise
        self.process_noise = process_noise
        self.prediction_horizon = prediction_horizon
        self._state: list[float] | None = None
        self._covariance: list[list[float]] | None = None
        self._time: float | None = None

    def reset(self) -> None:
        self._state = None
        self._covariance = None
        self._time = None

    @property
    def velocity(self) -> Point:
        if self._state is None:
            return Point(0.0, 0.0)
        return Point(self._state[2], self._state[3])

    def filter(self, point: Point, timestamp: float) -> Point:
        if self._state is None or self._covariance is None or self._time is None:
            self._state = [point.x, point.y, 0.0, 0.0]
            r = self.measurement_noise
            self._covariance = [[r, 0.0, 0.0, 0.0], [0.0, r, 0.0, 0.0],
                                [0.0, 0.0, 1.0, 0.0], [0.0, 0.0, 0.0, 1.0]]
            self._time = timestamp
            return point

        if timestamp <= self._time:
            timestamp = self._time + 1e-6
        dt = min(timestamp - self._time, 0.1)
        self._time = timestamp
        f = [[1.0, 0.0, dt, 0.0], [0.0, 1.0, 0.0, dt],
             [0.0, 0.0, 1.0, 0.0], [0.0, 0.0, 0.0, 1.0]]
        self._state = [self._state[0] + dt * self._state[2],
                       self._state[1] + dt * self._state[3],
                       self._state[2], self._state[3]]
        p = _multiply(_multiply(f, self._covariance), _transpose(f))
        q = self.process_noise
        q_position = q * dt ** 4 / 4.0
        q_cross = q * dt ** 3 / 2.0
        q_velocity = q * dt ** 2
        noise = [[q_position, 0.0, q_cross, 0.0],
                 [0.0, q_position, 0.0, q_cross],
                 [q_cross, 0.0, q_velocity, 0.0],
                 [0.0, q_cross, 0.0, q_velocity]]
        p = [[p[i][j] + noise[i][j] for j in range(4)] for i in range(4)]

        r = self.measurement_noise
        s00, s01, s10, s11 = p[0][0] + r, p[0][1], p[1][0], p[1][1] + r
        determinant = max(s00 * s11 - s01 * s10, 1e-12)
        inv_s = [[s11 / determinant, -s01 / determinant],
                 [-s10 / determinant, s00 / determinant]]
        gain = [[p[i][0] * inv_s[0][j] + p[i][1] * inv_s[1][j]
                 for j in range(2)] for i in range(4)]
        residual = [point.x - self._state[0], point.y - self._state[1]]
        self._state = [self._state[i] + gain[i][0] * residual[0] + gain[i][1] * residual[1]
                       for i in range(4)]
        correction = [[float(i == j) - (gain[i][0] if j == 0 else 0.0) -
                       (gain[i][1] if j == 1 else 0.0) for j in range(4)] for i in range(4)]
        self._covariance = _multiply(correction, p)
        for i in range(4):
            for j in range(i + 1, 4):
                average = 0.5 * (self._covariance[i][j] + self._covariance[j][i])
                self._covariance[i][j] = self._covariance[j][i] = average

        horizon = self.prediction_horizon
        return Point(self._state[0] + self._state[2] * horizon,
                     self._state[1] + self._state[3] * horizon)
