"""Checks for 00_check_setup.py that run without an Earth Engine account."""

import importlib.util
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "00_check_setup.py"
spec = importlib.util.spec_from_file_location("check_setup", SCRIPT)
check_setup = importlib.util.module_from_spec(spec)
spec.loader.exec_module(check_setup)


def test_every_dataset_has_a_name_and_id():
    assert len(check_setup.DATASETS) == 7
    for name, asset_id, kind, _band in check_setup.DATASETS:
        assert name and asset_id and kind == "collection"


def test_fmt_date():
    assert check_setup.fmt_date(0) == "1970-01-01"
    assert check_setup.fmt_date(None) == "no date"


def test_bengaluru_point_is_in_bengaluru():
    lon, lat = check_setup.BENGALURU
    assert 77.3 < lon < 77.9 and 12.7 < lat < 13.3
