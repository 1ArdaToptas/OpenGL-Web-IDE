"""Görüntü akışındaki girdi kanalı sınırları (SECURITY-AUDIT.md): boyut ve hız. aiortc gerekmez."""
import json

import pytest

from backend import stream


class FakeChannel:
    def __init__(self):
        self.handler = None

    def on(self, event):
        def register(fn):
            self.handler = fn
            return fn
        return register


@pytest.fixture
def session(monkeypatch):
    applied = []
    monkeypatch.setattr(stream, "apply_input", lambda hwnd, msg, size: applied.append(msg))
    clock = [1000.0]
    monkeypatch.setattr(stream.time, "monotonic", lambda: clock[0])
    s = stream.StreamSession.__new__(stream.StreamSession)  # pencere/RTC kurmadan yalnız girdi yolu
    s.hwnd, s.track = 1, type("T", (), {"size": (100, 100)})()
    s._window_start, s._count = clock[0], 0
    ch = FakeChannel()
    s._on_datachannel(ch)
    return ch.handler, applied, clock


KEY = json.dumps({"type": "key", "key": "a"})


def test_oversized_message_is_dropped(session):
    send, applied, _ = session
    send(json.dumps({"type": "key", "key": "a", "pad": "x" * stream.INPUT_MAX_BYTES}))
    send(KEY)
    assert applied == [json.loads(KEY)]


def test_non_text_message_is_dropped(session):
    send, applied, _ = session
    send(KEY.encode())
    assert applied == []


def test_rate_limit_per_second_then_window_resets(session):
    send, applied, clock = session
    for _ in range(stream.INPUT_MAX_PER_SECOND + 50):
        send(KEY)
    assert len(applied) == stream.INPUT_MAX_PER_SECOND
    clock[0] += 1.0
    send(KEY)
    assert len(applied) == stream.INPUT_MAX_PER_SECOND + 1
