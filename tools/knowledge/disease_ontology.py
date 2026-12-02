"""Project named disease ontology axioms and structurally represent OWL restrictions."""

import csv
import gzip
import hashlib
import json
import re

from rdflib import BNode, Graph, Literal, URIRef
from rdflib.namespace import OWL, RDF, RDFS


DOID = "http://purl.obolibrary.org/obo/DOID_"
WIKIDATA = "http://www.wikidata.org/entity/"
XREF_PREDICATE = "urn:sop:disease-ontology:wikidata-disease-id-cross-reference"
EXPRESSION_PREFIX = "urn:sop:disease-ontology:owl-expression:"
OBO_SYNONYMS = {
    URIRef("http://www.geneontology.org/formats/oboInOwl#" + kind)
    for kind in ("hasExactSynonym", "hasRelatedSynonym", "hasBroadSynonym", "hasNarrowSynonym")
}
AXIOMS = {RDFS.subClassOf, OWL.equivalentClass, OWL.disjointWith}
STRUCTURE = {
    RDF.type, RDF.first, RDF.rest, OWL.onProperty, OWL.someValuesFrom,
    OWL.allValuesFrom, OWL.hasValue, OWL.intersectionOf, OWL.unionOf,
    OWL.complementOf, OWL.oneOf, OWL.onClass,
}


def _owl_expression(graph, node, ancestry=frozenset()):
    """Return a stable identifier and structure for a supported anonymous class expression."""
    if isinstance(node, URIRef):
        return str(node), ()
    if not isinstance(node, BNode) or node in ancestry:
        return None
    outgoing = list(graph.predicate_objects(node))
    if not outgoing or any(predicate not in STRUCTURE for predicate, _ in outgoing):
        return None
    pairs = []
    triples = []
    for predicate, obj in outgoing:
        child = _owl_expression(graph, obj, ancestry | {node})
        if child is None:
            return None
        name, structure = child
        pairs.append((str(predicate), name))
        triples.extend(structure)
    shape = json.dumps(sorted(pairs), separators=(",", ":")).encode()
    identifier = EXPRESSION_PREFIX + hashlib.sha256(shape).hexdigest()
    triples.extend((identifier, predicate, obj) for predicate, obj in pairs)
    return identifier, triples


def _wikidata_xrefs(path, doids):
    with gzip.open(path, "rt", encoding="utf-8", newline="") as raw:
        rows = csv.reader(raw, delimiter="\t")
        if next(rows) != ["?item", "?doid"]:
            raise ValueError("Unexpected Wikidata disease ID query header")
        for number, (entity, doid) in enumerate(rows, 2):
            entity = re.fullmatch(r"<http://www.wikidata.org/entity/(Q[1-9][0-9]*)>", entity)
            target = re.fullmatch(r"DOID:([0-9]+)", doid)
            if not entity or not target:
                raise ValueError(f"Invalid Wikidata disease ID mapping at line {number}")
            target = DOID + target.group(1)
            if target in doids:
                qid = entity.group(1)
                yield (WIKIDATA + qid, XREF_PREDICATE, target), f"https://www.wikidata.org/wiki/{qid}#P699"


def read_projection(path, xrefs_path):
    """Return deterministic edge tuples, separate English labels and scope counts."""
    graph = Graph()
    with path.open("rb") as raw:
        graph.parse(source=raw, format="xml")
    source_ids = sorted({term for term in graph.subjects() if isinstance(term, URIRef)})
    doids = {str(term) for term in source_ids if str(term).startswith(DOID)}
    projection = {}
    labels = set()
    counts = {"disease_ids": len(doids), "supported_anonymous_axioms": 0, "unsupported_anonymous_axioms": 0}
    for subject in source_ids:
        source_id = str(subject)
        for predicate, obj in graph.predicate_objects(subject):
            if isinstance(obj, URIRef):
                projection[(source_id, str(predicate), str(obj))] = source_id
            elif isinstance(obj, Literal) and (predicate == RDFS.label or predicate in OBO_SYNONYMS):
                if obj.language in (None, "en") and str(obj).strip():
                    labels.add((source_id, str(obj).strip()))
            elif isinstance(obj, BNode) and predicate in AXIOMS:
                expression = _owl_expression(graph, obj)
                if expression is None:
                    counts["unsupported_anonymous_axioms"] += 1
                    continue
                counts["supported_anonymous_axioms"] += 1
                target, structure = expression
                projection[(source_id, str(predicate), target)] = source_id
                for triple in structure:
                    projection.setdefault(triple, source_id)
    crossrefs = dict(_wikidata_xrefs(xrefs_path, doids))
    projection.update(crossrefs)
    counts["wikidata_cross_references"] = len(crossrefs)
    rows = [(str(index), *triple, projection[triple]) for index, triple in enumerate(sorted(projection), 1)]
    terms = {term for triple in projection for term in triple}
    bound_labels = sorted((iri, label) for iri, label in labels if iri in terms)
    counts["unbound_labels"] = len(labels) - len(bound_labels)
    return rows, bound_labels, counts
