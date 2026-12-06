"""EventHub: abonelik sırası, yavaş istemci ve bellekte boş kayıt birikmemesi."""
import asyncio

from backend.events import EventHub


def test_publish_reaches_subscriber_in_order():
    async def go():
        hub = EventHub()
        q = hub.subscribe("p")
        for i in range(3):
            hub.publish("p", {"i": i})
        await asyncio.sleep(0)
        return [q.get_nowait()["i"] for _ in range(3)]
    assert asyncio.run(go()) == [0, 1, 2]


def test_slow_client_events_dropped_without_blocking():
    async def go():
        hub = EventHub(queue_size=2)
        q = hub.subscribe("p")
        for i in range(10):
            hub.publish("p", {"i": i})
        await asyncio.sleep(0)
        return q.qsize()
    assert asyncio.run(go()) == 2


def test_no_empty_entries_accumulate():
    """Abonesi olmayan projeye yayın kayıt açmaz; son abone ayrılınca proje kaydı silinir (sınırsız büyüme yok)."""
    async def go():
        hub = EventHub()
        for i in range(100):
            hub.publish(f"yok-{i}", {"x": 1})
        q = hub.subscribe("p")
        hub.unsubscribe("p", q)
        hub.unsubscribe("p", q)  # iki kez: hata yok
        return dict(hub._subs)
    assert asyncio.run(go()) == {}
