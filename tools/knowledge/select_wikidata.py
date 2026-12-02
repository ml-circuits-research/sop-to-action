"""Export a connected, degree-ranked slice of the pinned Wikidata5M graph."""

import argparse
from array import array
from collections import Counter
import gzip
from hashlib import file_digest
from heapq import heappop, heappush, nlargest
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile

from wikidata_graph import DIRECT_PROPERTY, EDGES_HEADER, ENTITY, NODES_HEADER, _item_number, _rows

ROOT = Path(__file__).resolve().parents[2]
ARCHIVE_SHA256 = "59763980635fa7ed6579b6fe30363674cacc934a86e80772061d6fca742c09f9"


def read_ids_and_degrees(archive):
    qids = array("Q")
    with _rows(archive, "nodes.csv", NODES_HEADER) as rows:
        for ordinal, item_id, _name in rows:
            if int(ordinal) != len(qids):
                raise ValueError(f"Non-consecutive Wikidata5M node ordinal: {ordinal}")
            qids.append(_item_number(item_id))

    degrees = array("I", [0]) * len(qids)
    with _rows(archive, "edges.csv", EDGES_HEADER) as rows:
        for _source, target, _pid, _name, _split in rows:
            degrees[int(target)] += 1
    return qids, degrees


class CandidateEdges:
    def __init__(self, size):
        self.out_head = array("i", [-1]) * size
        self.in_head = array("i", [-1]) * size
        self.out_next = array("i")
        self.in_next = array("i")
        self.source = array("I")
        self.target = array("I")
        self.predicate = array("H")
        self.record = array("I")

    def add(self, source, target, predicate, record):
        index = len(self.record)
        self.out_next.append(self.out_head[source])
        self.in_next.append(self.in_head[target])
        self.out_head[source] = index
        self.in_head[target] = index
        self.source.append(source)
        self.target.append(target)
        self.predicate.append(predicate)
        self.record.append(record)

    def incident(self, node):
        index = self.out_head[node]
        while index != -1:
            yield index, self.target[index]
            index = self.out_next[index]
        index = self.in_head[node]
        while index != -1:
            yield index, self.source[index]
            index = self.in_next[index]


def candidates(archive, qids, degrees, anchors, fanout):
    graph = CandidateEdges(len(qids))
    properties = {}
    property_labels = []
    pending = []
    last = -1

    def flush():
        counts = Counter()
        # Candidate insertion order is reversed in the adjacency list.
        retained = []
        for pid, target, record in sorted(pending, key=lambda edge: (edge[0], -degrees[edge[1]], qids[edge[1]], edge[2])):
            if counts[pid] < fanout:
                retained.append((pid, target, record))
                counts[pid] += 1
        for pid, target, record in reversed(retained):
            graph.add(last, target, pid, record)
        pending.clear()

    with _rows(archive, "edges.csv", EDGES_HEADER) as rows:
        for record, (source, target, pid, name, _split) in enumerate(rows, 1):
            source_id = int(source)
            if not anchors[source_id]:
                continue
            if source_id != last:
                if source_id < last:
                    raise ValueError("Expected the pinned CSV to group edges by subject ordinal")
                flush()
                last = source_id
            slot = properties.get(pid)
            if slot is None:
                slot = properties[pid] = len(property_labels)
                property_labels.append((DIRECT_PROPERTY + pid, name.strip()))
            pending.append((slot, int(target), record))
        flush()

    return graph, property_labels


def connected_edges(graph, qids, degrees, ranked, budget):
    root = next((node for node in ranked if graph.out_head[node] >= 0 or graph.in_head[node] >= 0), None)
    if root is None:
        raise ValueError("No ranked anchors have graph edges")
    selected = bytearray(len(graph.record))
    visited = bytearray(len(qids))
    visited[root] = 1
    frontier = [(-degrees[root], qids[root], root)]
    count = 0
    while frontier and count < budget:
        _, _, node = heappop(frontier)
        for edge, neighbor in graph.incident(node):
            if selected[edge]:
                continue
            selected[edge] = 1
            count += 1
            if not visited[neighbor]:
                visited[neighbor] = 1
                heappush(frontier, (-degrees[neighbor], qids[neighbor], neighbor))
            if count == budget:
                break
    return selected, visited, root, count


def gzip_output(destination):
    # Empty embedded filename and fixed timestamp make the compressed output reproducible.
    return gzip.GzipFile(filename="", mode="wb", fileobj=destination, compresslevel=5, mtime=0)


def export(archive, out, qids, graph, properties, selected, visited):
    edge_path = out / "wikidata5m.sop.gz"
    label_path = out / "wikidata5m.labels.jsonl.gz"
    predicates = Counter()
    with edge_path.open("wb") as destination, gzip_output(destination) as output:
        for edge, take in enumerate(selected):
            if not take:
                continue
            subject = f"{ENTITY}Q{qids[graph.source[edge]]}"
            object_id = f"{ENTITY}Q{qids[graph.target[edge]]}"
            predicate, _name = properties[graph.predicate[edge]]
            record = graph.record[edge]
            predicates[predicate] += 1
            line = (f'@wikidata5m.{record} kb.edge subject="{subject}" predicate="{predicate}" '
                    f'object="{object_id}" source=wikidata5m source_id="edges.csv:{record}"\n')
            output.write(line.encode("utf-8"))

    written = 0
    with label_path.open("wb") as destination, gzip_output(destination) as output:
        with _rows(archive, "nodes.csv", NODES_HEADER) as rows:
            for index, item_id, name in rows:
                if visited[int(index)] and name.strip():
                    line = json.dumps([ENTITY + item_id, name.strip()], ensure_ascii=False) + "\n"
                    output.write(line.encode("utf-8"))
                    written += 1
        for iri, name in sorted(properties):
            if iri in predicates and name:
                line = json.dumps([iri, name], ensure_ascii=False) + "\n"
                output.write(line.encode("utf-8"))
                written += 1
    return written, predicates


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, default=ROOT / ".cache/knowledge-inputs" / ARCHIVE_SHA256)
    parser.add_argument("--out", type=Path, default=ROOT / "knowledge/data/browser-inputs")
    parser.add_argument("--edges", type=int, default=1_800_000)
    parser.add_argument("--anchors", type=int, default=180_000)
    parser.add_argument("--fanout", type=int, default=24)
    options = parser.parse_args()
    if min(options.edges, options.anchors, options.fanout) < 1:
        parser.error("Selection budgets must be positive")
    with options.input.open("rb") as raw:
        if file_digest(raw, "sha256").hexdigest() != ARCHIVE_SHA256:
            parser.error("Wikidata5M archive checksum mismatch")
    with ZipFile(options.input) as archive:
        qids, degrees = read_ids_and_degrees(archive)
        ranked = nlargest(options.anchors, range(len(qids)), key=lambda node: (degrees[node], -qids[node]))
        anchors = bytearray(len(qids))
        for node in ranked:
            anchors[node] = 1
        graph, properties = candidates(archive, qids, degrees, anchors, options.fanout)
        selected, visited, root, count = connected_edges(graph, qids, degrees, ranked, options.edges)
        options.out.mkdir(parents=True, exist_ok=True)
        with TemporaryDirectory(dir=options.out) as temporary:
            staging = Path(temporary)
            labels, predicates = export(archive, staging, qids, graph, properties, selected, visited)
            for filename in ("wikidata5m.sop.gz", "wikidata5m.labels.jsonl.gz"):
                (staging / filename).replace(options.out / filename)
    print(json.dumps({
        "archive_sha256": ARCHIVE_SHA256, "edges": count, "nodes": sum(visited),
        "labels": labels, "predicates": len(predicates), "root": f"Q{qids[root]}",
        "anchors": len(ranked), "fanout": options.fanout, "candidate_edges": len(graph.record),
        "relations_by_count": predicates.most_common(15),
    }, indent=2))


if __name__ == "__main__":
    main()
