"""API tests with the upstream faked: no network, no token needed."""

import httpx
import pytest
from fastapi.testclient import TestClient

from app import main
from app.osm import OSMClient, UpstreamError, shape_product

CROSS = {
    "productBarcode": 7290000066318,
    "productName": "במבה אסם 80 גרם",
    "overallStatistics": {
        "minPrice": 2.9,
        "maxPrice": 9.9,
        "avgPrice": 6.677,
        "totalStores": 1671,
        "totalChains": 48,
    },
    "chainComparison": [
        {
            "chainId": "c2",
            "chainName": "יקר",
            "chainCode": "2",
            "storeCount": 1,
            "minPrice": 9.9,
            "maxPrice": 9.9,
            "avgPrice": 9.9,
            "storePrices": [{"storeName": "ת", "city": "תל אביב", "totalPrice": 9.9}],
        },
        {
            "chainId": "c1",
            "chainName": "זול",
            "chainCode": "1",
            "storeCount": 2,
            "minPrice": 2.9,
            "maxPrice": 3.9,
            "avgPrice": 3.4,
            "storePrices": [
                {"storeName": "א", "city": "חדרה", "totalPrice": 3.9, "isOnSale": False},
                {"storeName": "ב", "city": "באר שבע", "totalPrice": 2.9, "isOnSale": True},
            ],
        },
    ],
}


@pytest.fixture
def api(monkeypatch):
    fake = type("Fake", (), {})()
    fake.cross_chain = lambda barcode: CROSS if barcode == "7290000066318" else None
    fake.barcode = lambda barcode: {"productName": "במבה אסם{80ג", "unitOfMeasure": "1 KG"}
    fake.search = lambda q, limit: [
        {"productBarcode": 7290000066318, "productName": "במבה", "unitOfMeasure": "80 גרם"}
    ]
    fake.chains = lambda: [
        {"chain": {"id": "c1", "chainName": "זול", "chainCode": 1}, "statistics": {"storeCount": 3}}
    ]
    monkeypatch.setattr(main, "client", lambda: fake)
    main._cache.clear()
    return TestClient(main.app)


def test_health(api):
    assert api.get("/api/health").json() == {"status": "ok"}


def test_product_is_sorted_cheapest_chain_first_with_cheapest_store(api):
    body = api.get("/api/products/7290000066318").json()
    assert body["name"] == "במבה אסם 80 גרם"  # the cleaner name, not the barcode record's "{80ג"
    assert body["stats"] == {"min": 2.9, "max": 9.9, "avg": 6.68, "stores": 1671, "chains": 48}
    assert [c["name"] for c in body["chains"]] == ["זול", "יקר"]
    assert body["chains"][0]["cheapest_store"] == {
        "name": "ב",
        "city": "באר שבע",
        "price": 2.9,
        "on_sale": True,
    }


def test_unknown_barcode_is_404(api):
    assert api.get("/api/products/1234567890123").status_code == 404


def test_bad_barcode_is_400_before_any_upstream_call(api):
    assert api.get("/api/products/abc").status_code == 400


def test_search_returns_shaped_results_and_refuses_barcodes(api):
    body = api.get("/api/search", params={"q": "במבה"}).json()
    assert body["results"] == [
        {"barcode": "7290000066318", "name": "במבה", "manufacturer": ""}
    ]
    assert api.get("/api/search", params={"q": "7290000066318"}).status_code == 400


def test_chains_list(api):
    assert api.get("/api/chains").json() == {
        "count": 1,
        "chains": [{"id": "c1", "name": "זול", "code": "1", "stores": 3}],
    }


def test_upstream_failure_is_a_clear_502(monkeypatch):
    class Broken:
        def cross_chain(self, barcode):
            raise UpstreamError("upstream returned HTTP 503")

    monkeypatch.setattr(main, "client", lambda: Broken())
    main._cache.clear()
    r = TestClient(main.app).get("/api/products/7290000066318")
    assert r.status_code == 502
    assert "503" in r.json()["detail"]


def test_client_sends_the_token_only_as_a_bearer_header():
    seen = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen["auth"] = request.headers["Authorization"]
        seen["url"] = str(request.url)
        return httpx.Response(200, json={"items": []})

    c = OSMClient(token="secret-token", base="https://example.test", transport=httpx.MockTransport(handler))
    assert c.search("x") == []
    assert seen["auth"] == "Bearer secret-token"
    assert "secret-token" not in seen["url"]


def test_missing_token_fails_loudly(monkeypatch):
    monkeypatch.delenv("OSM_API_TOKEN", raising=False)
    with pytest.raises(UpstreamError):
        OSMClient()


def test_shape_product_handles_missing_data():
    out = shape_product("1", None, None)
    assert out["chains"] == [] and out["stats"]["min"] is None


def test_chain_placeholder_names_fall_back_to_the_code():
    from app.osm import shape_chains

    raw = [
        {"chain": {"id": "x", "chainName": "''", "chainCode": 7290455000004}, "statistics": {"storeCount": 5}},
        {"chain": {"id": "y", "chainName": "Dabach", "chainCode": 7290526500006}, "statistics": {"storeCount": 12}},
    ]
    out = shape_chains(raw)
    assert [c["name"] for c in out] == ["Dabach", "7290455000004"]
    assert out[0]["stores"] == 12


def test_unknown_api_path_is_a_json_404_not_the_app_shell(api):
    r = api.get("/api/nope")
    assert r.status_code == 404


def test_overall_cheapest_store_is_across_all_chains():
    body = shape_product("7290000066318", None, CROSS)
    assert body["cheapest"] == {
        "chain": "זול",
        "name": "ב",
        "city": "באר שבע",
        "price": 2.9,
        "on_sale": True,
    }


def test_chain_range_comes_from_its_store_prices():
    cross = {
        "chainComparison": [
            {
                "chainName": "X",
                "storeCount": 2,
                "minPrice": 3.9,  # disagrees with the store prices on purpose
                "maxPrice": 2.9,
                "avgPrice": 3.4,
                "storePrices": [{"totalPrice": 3.9}, {"totalPrice": 2.9}],
            }
        ]
    }
    chain = shape_product("1", None, cross)["chains"][0]
    assert (chain["min"], chain["max"]) == (2.9, 3.9)
