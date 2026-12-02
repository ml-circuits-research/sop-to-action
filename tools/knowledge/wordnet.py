"""Yield canonical knowledge rows derived from Princeton WordNet 3.1 data files."""

import io
import re
from urllib.parse import quote
import zipfile


FILES = {"n": "noun", "v": "verb", "a": "adj", "r": "adv"}
RELATIONS = {
    "!": "antonym",
    "@": "hypernym",
    "@i": "instance_of",
    "~": "hyponym",
    "~i": "has_instance",
    "#m": "member_of",
    "#s": "substance_of",
    "#p": "part_of",
    "%m": "has_member",
    "%s": "has_substance",
    "%p": "has_part",
    "=": "attribute",
    "+": "derivationally_related",
    ";c": "topic_domain",
    "-c": "has_topic_member",
    ";r": "region_domain",
    "-r": "has_region_member",
    ";u": "usage_domain",
    "-u": "has_usage_member",
    "*": "entails",
    ">": "causes",
    "^": "see_also",
    "$": "verb_group",
    "&": "similar_to",
    "<": "participle_of",
    "\\": "pertains_to",
}


def synset_records(archive, positions=FILES):
    for pos in positions:
        extension = FILES[pos]
        with archive.open(f"wordnet31/data.{extension}") as raw:
            for line in io.TextIOWrapper(raw, encoding="ascii"):
                if line.startswith(" "):
                    continue
                fields, separator, gloss = line.partition("|")
                tokens = fields.split()
                offset, lexical_file, actual_pos, word_count = tokens[:4]
                if not separator or not gloss.strip() or not re.fullmatch(r"[0-9]{8}", offset):
                    raise ValueError(f"Invalid WordNet synset {pos}:{offset}")
                if actual_pos.replace("s", "a") != pos:
                    raise ValueError(f"Invalid WordNet synset part of speech {pos}:{offset}")
                pointer_start = 4 + 2 * int(word_count, 16)
                terms = tuple(
                    re.sub(r"\((?:a|p|ip)\)$", "", term).replace("_", " ")
                    for term in tokens[4:pointer_start:2]
                )
                count = int(tokens[pointer_start])
                pointer_tokens = tokens[pointer_start + 1:pointer_start + 1 + count * 4]
                if not terms or len(pointer_tokens) != count * 4:
                    raise ValueError(f"Invalid WordNet terms or pointers {pos}:{offset}")
                pointers = tuple(tuple(pointer_tokens[i:i + 4]) for i in range(0, count * 4, 4))
                yield (pos, offset), terms, gloss.strip(), pointers, lexical_file


def synsets(archive):
    for key, terms, gloss, pointers, _ in synset_records(archive):
        yield key, terms, gloss, pointers


def sense_iri(pos, offset, number, term):
    return f"urn:wordnet:3.1:sense:{pos}:{offset}:{number}:{quote(term, safe='')}"


def kind_definitions(path):
    """Project lower-case noun lemmas whose synset has an ordinary noun hypernym."""
    with zipfile.ZipFile(path) as archive:
        for (pos, offset), terms, gloss, pointers, _ in synset_records(archive, ("n",)):
            if any(symbol == "@i" for symbol, *_ in pointers):
                continue
            if not any(symbol == "@" and target_pos == "n" and endpoints == "0000"
                       for symbol, _, target_pos, endpoints in pointers):
                continue
            for number, term in enumerate(terms, 1):
                if term.islower():
                    yield f"{offset}{number:03d}", term, "kind_definition", gloss, sense_iri(pos, offset, number, term)


def wordnet(path):
    """Yield (key, label, relation, value, source_id) tuples.

    The first pass resolves offsets to lemmas. The second streams facts. A synset
    relation applies to every lemma in its source sense. A lexical pointer is
    emitted for its specified source and target lemmas only.
    """
    with zipfile.ZipFile(path) as archive:
        index = {key: terms for key, terms, _, _ in synsets(archive)}
        for (pos, offset), terms, gloss, pointers in synsets(archive):
            pos_number = tuple(FILES).index(pos) + 1
            source_id = f"urn:wordnet:3.1:{pos}:{offset}"
            for word_number, term in enumerate(terms, 1):
                key = f"{pos_number}{offset}{word_number:03d}"
                seen = set()
                facts = [("definition", gloss)]
                facts.extend(("synonym", synonym) for synonym in terms if synonym.casefold() != term.casefold())
                for symbol, target_offset, target_pos, endpoints in pointers:
                    source_word = int(endpoints[:2], 16)
                    target_word = int(endpoints[2:], 16)
                    if source_word and source_word != word_number:
                        continue
                    target_terms = index[target_pos.replace("s", "a"), target_offset]
                    target = target_terms[target_word - 1 if target_word else 0]
                    relation = RELATIONS[symbol]
                    if symbol == "\\" and pos == "r":
                        relation = "derived_from_adjective"
                    facts.append((relation, target))
                for fact_number, (relation, value) in enumerate(facts):
                    signature = relation, value.casefold()
                    if signature not in seen:
                        seen.add(signature)
                        yield f"{key}{fact_number:04d}", term, relation, value, source_id
