"""Read asserted named RDF triples from pinned N-Triples and RDF/XML ontologies."""

from pathlib import Path


FORMATS = {".nt": "nt", ".rdf": "xml", ".owl": "xml", ".xml": "xml"}


def edges(path, format=None, *, source_url=None, stats=None):
    """Yield (key, subject, predicate, object, source_id) with full RDF IRIs.

    Pass the release format for hash-named files. For RDF/XML with relative IRIs,
    supply the release URL as the document base. Optional stats count distinct
    triples, assigning triples with blank nodes to that category before literals.
    Only asserted triples are read. OWL restrictions and lists using blank nodes
    and literal annotations such as labels and comments remain outside this graph.
    """
    from rdflib import BNode, Graph, Literal, URIRef

    path = Path(path)
    format = format or FORMATS.get(path.suffix.lower())
    if format not in FORMATS.values():
        raise ValueError(f"Unsupported RDF ontology format: {format!r}")
    graph = Graph()
    with path.open("rb") as raw:
        graph.parse(source=raw, publicID=source_url, format=format)
    triples = []
    blank_node = 0
    literal = 0
    for subject, predicate, obj in graph:
        if isinstance(subject, BNode) or isinstance(obj, BNode):
            blank_node += 1
        elif isinstance(obj, Literal):
            literal += 1
        elif all(isinstance(term, URIRef) for term in (subject, predicate, obj)):
            triples.append((str(subject), str(predicate), str(obj)))
        else:
            raise ValueError("Unexpected RDF triple term types")
    if stats is not None:
        stats.update(total=len(graph), iri_edges=len(triples), blank_node=blank_node, literal=literal)
    for number, (subject, predicate, obj) in enumerate(sorted(triples), start=1):
        yield str(number), subject, predicate, obj, (source_url or subject)
