"""A small in-process TTL cache. The upstream prices change a few times a day, so
answers are reused for minutes rather than fetched on every request."""

from __future__ import annotations

import threading
import time
from collections.abc import Callable
from typing import Any


class TTLCache:
    def __init__(self, ttl_seconds: float, max_items: int = 512):
        self.ttl = ttl_seconds
        self.max_items = max_items
        self._data: dict[Any, tuple[float, Any]] = {}
        self._lock = threading.Lock()

    def get_or_load(self, key: Any, loader: Callable[[], Any]) -> Any:
        now = time.monotonic()
        with self._lock:
            hit = self._data.get(key)
            if hit and now - hit[0] < self.ttl:
                return hit[1]
        value = loader()  # an exception is not cached
        with self._lock:
            self._data[key] = (time.monotonic(), value)
            if len(self._data) > self.max_items:
                oldest = min(self._data, key=lambda k: self._data[k][0])
                self._data.pop(oldest, None)
        return value

    def clear(self) -> None:
        with self._lock:
            self._data.clear()
