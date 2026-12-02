"""Stream the CC BY 4.0 Netzschleuder CSV export of Wikidata5M (transductive)."""

from array import array
import csv
from contextlib import contextmanager
from io import TextIOWrapper
from zipfile import ZipFile

ENTITY = "http://www.wikidata.org/entity/"
DIRECT_PROPERTY = "http://www.wikidata.org/prop/direct/"
NODES_HEADER = ["# index", "wikidata_id", "name"]
EDGES_HEADER = ["# source", "target", "relation", "relation_name", "split"]


@contextmanager
def _rows(archive, member, header):
    with archive.open(member) as raw, TextIOWrapper(raw, encoding="utf-8", newline="") as text:
        # Graph-tool escapes embedded quotes with backslashes.
        rows = csv.reader(text, escapechar="\\")
        fields = [field.strip() for field in next(rows, [])]
        if fields != header:
            raise ValueError(f"Unexpected Wikidata5M header in {member}: {fields}")
        yield rows


def _item_number(item_id):
    number = item_id[1:]
    if not item_id.startswith("Q") or not number.isascii() or not number.isdecimal() or number.startswith("0"):
        raise ValueError(f"Invalid Wikidata5M item ID: {item_id}")
    return int(number)


def _property_uri(property_id):
    number = property_id[1:]
    if not property_id.startswith("P") or not number.isascii() or not number.isdecimal() or number.startswith("0"):
        raise ValueError(f"Invalid Wikidata5M property ID: {property_id}")
    return DIRECT_PROPERTY + property_id


def edges(path):
    """Yield local key, subject IRI, direct predicate IRI, object IRI, and archive row ID."""
    with ZipFile(path) as archive:
        # The export points to dense node ordinals. Store only integer QIDs.
        item_numbers = array("Q")
        with _rows(archive, "nodes.csv", NODES_HEADER) as rows:
            for index, item_id, _name in rows:
                if int(index) != len(item_numbers):
                    raise ValueError(f"Non-consecutive Wikidata5M node ordinal: {index}")
                item_numbers.append(_item_number(item_id))
        properties = {}
        with _rows(archive, "edges.csv", EDGES_HEADER) as rows:
            for record, (subject, object_id, pid, _name, _split) in enumerate(rows, 1):
                source = int(subject)
                target = int(object_id)
                if not (0 <= source < len(item_numbers) and 0 <= target < len(item_numbers)):
                    raise ValueError(f"Invalid Wikidata5M endpoint ordinal in edges.csv record {record}")
                predicate = properties.get(pid)
                if predicate is None:
                    predicate = properties[pid] = _property_uri(pid)
                yield (str(record), f"{ENTITY}Q{item_numbers[source]}", predicate,
                       f"{ENTITY}Q{item_numbers[target]}", f"edges.csv:{record}")


def labels(path):
    """Yield an IRI and supplied display labels. The release supplies one node alias."""
    with ZipFile(path) as archive:
        with _rows(archive, "nodes.csv", NODES_HEADER) as rows:
            for _index, item_id, name in rows:
                if name.strip():
                    yield f"{ENTITY}Q{_item_number(item_id)}", (name.strip(),)
        properties = {}
        with _rows(archive, "edges.csv", EDGES_HEADER) as rows:
            for _source, _target, pid, name, _split in rows:
                if pid not in properties and name.strip():
                    properties[pid] = name.strip()
        for pid, name in properties.items():
            yield _property_uri(pid), (name,)
