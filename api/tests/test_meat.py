from __future__ import annotations

import pandas as pd

from app.bridge import meat_cheese as MC
from app.routers import meat as meat_router


def _aisle(setattr_, mod, monkeypatch, fail):
    searched = []

    def prices(code):
        if code in fail:
            raise fail[code]
        return object()

    setattr_(mod, "raw_search_items", lambda term: searched.append(term) or [])
    setattr_(mod, "product_prices", prices)
    setattr_(MC, "AISLES", {"beef": {"label": "Beef", "search": ("a", "b", "c"), "match": (), "exclude": ()}})
    setattr_(MC, "MIN_PRODUCTS", 5)
    setattr_(MC, "find_products", lambda *a: {1: 1.0, 2: 1.0})
    setattr_(MC, "load", lambda aisle: (pd.DataFrame(), pd.DataFrame()))
    meat_router.KEEPER.clear()
    return searched


def test_meat_prefetches_every_search_word_and_marks_prices_that_failed(client, fake, monkeypatch):
    from osm_client import OSMError  # the stub's class

    setattr_, mod = fake
    searched = _aisle(setattr_, mod, monkeypatch, {2: OSMError("timeout")})
    body = client.get("/api/meat", params={"aisle": "beef"}).json()
    assert sorted(searched) == ["a", "b", "c"]
    assert body["partial"] is True and body["banners"] == [] and body["generated_at"]
    assert client.get("/api/meat", params={"aisle": "fish"}).status_code == 400
    meat_router.KEEPER.clear()


def test_a_barcode_the_upstream_does_not_have_is_not_a_failure(client, fake, monkeypatch):
    from osm_client import OSMNotFound

    setattr_, mod = fake
    _aisle(setattr_, mod, monkeypatch, {2: OSMNotFound("Not found")})
    assert client.get("/api/meat", params={"aisle": "beef"}).json()["partial"] is False
    meat_router.KEEPER.clear()
