"""Preserve Princeton WordNet 3.1 synsets and lexical pointers as graph edges."""

from urllib.parse import quote
import zipfile

from wordnet import FILES, RELATIONS, synset_records


PREFIX = "urn:wordnet:3.1"
POS_CODES = {pos: str(index) for index, pos in enumerate(FILES, 1)}


def lemma_iri(term):
    """Return the searchable lemma identifier for a readable English term."""
    return f"{PREFIX}:lemma:en:{quote(term.casefold(), safe='')}"


def _synset_iri(pos, offset):
    return f"{PREFIX}:{pos}:{offset}"


def _sense_iri(pos, offset, number, term):
    return f"{PREFIX}:sense:{pos}:{offset}:{number}:{quote(term, safe='')}"


def predicate_iri(name):
    return f"{PREFIX}:relation:{name}"


def edges(path):
    """Yield (key, subject, predicate, object, source_id) for the pinned archive.

    Source order and identifiers are stable within WordNet 3.1. Lexical pointers
    select the numbered words. Semantic pointers connect the synsets directly.
    """
    with zipfile.ZipFile(path) as archive:
        lexnames = {}
        for line in archive.read("wordnet31/lexnames").decode("ascii").splitlines():
            number, name, _ = line.split()
            lexnames[number] = name
        index = {key: terms for key, terms, _, _, _ in synset_records(archive)}
        for (pos, offset), terms, _, pointers, lexical_file in synset_records(archive):
            synset = _synset_iri(pos, offset)
            key_prefix = f"{POS_CODES[pos]}{offset}"
            domain = lexnames[lexical_file]
            yield f"{key_prefix}00000", synset, predicate_iri("lexical_domain"), f"{PREFIX}:lexname:{domain}", synset
            for number, term in enumerate(terms, 1):
                sense = _sense_iri(pos, offset, number, term)
                yield f"{key_prefix}01{number:03d}", lemma_iri(term), predicate_iri("has_sense"), sense, synset
                yield f"{key_prefix}02{number:03d}", sense, predicate_iri("in_synset"), synset, synset
            seen = set()
            for number, (symbol, target_offset, target_pos, endpoints) in enumerate(pointers, 1):
                target_pos = target_pos.replace("s", "a")
                source_word = int(endpoints[:2], 16)
                target_word = int(endpoints[2:], 16)
                target_terms = index[target_pos, target_offset]
                if bool(source_word) != bool(target_word):
                    raise ValueError(f"Invalid WordNet pointer endpoints in {synset}: {endpoints}")
                subject = synset
                object_iri = _synset_iri(target_pos, target_offset)
                if source_word:
                    subject = _sense_iri(pos, offset, source_word, terms[source_word - 1])
                    object_iri = _sense_iri(target_pos, target_offset, target_word, target_terms[target_word - 1])
                relation = "derived_from_adjective" if symbol == "\\" and pos == "r" else RELATIONS[symbol]
                triple = subject, predicate_iri(relation), object_iri
                if triple not in seen:
                    seen.add(triple)
                    yield f"{key_prefix}03{number:03d}", *triple, synset
