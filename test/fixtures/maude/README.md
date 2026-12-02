# Optional Maude artifact flow fixture

This fixture models an unordered wire store, typed step and artifact references, two independent steps that share a capability, and a downstream step that needs one specific producer. The step uses an identity transform so the fixture can check scheduling and provenance independently of a language tool. Maude is optional and the normal chat and test runners have no dependency on it.

Run with a local Maude executable from the repository root.

```bash
maude -no-banner -no-advise test/fixtures/maude/artifact-flow.maude
```

Verified with Maude 3.2 from Ubuntu 24.04 ARM64 package `3.2-2build1`. The following reproducible installation extracts packages under the repository cache without changing the system installation. Other platforms can use the corresponding upstream executable. [Official Maude downloads](https://maude.cs.illinois.edu/get-maude) · [Maude manual](https://maude.cs.illinois.edu/manual.pdf)

```bash
mkdir -p .cache/maude-fixture
(
  cd .cache/maude-fixture
  apt-get download maude=3.2-2build1 libbdd0c2=2.4+dfsg-2build1 libtecla1t64=1.6.3-3.1build1 libsigsegv2=2.14-1ubuntu2 libgmpxx4ldbl=2:6.3.0+dfsg-2ubuntu6.1
  for package in ./*.deb; do dpkg-deb -x "$package" native; done
  LD_LIBRARY_PATH="$PWD/native/usr/lib/aarch64-linux-gnu" MAUDE_LIB="$PWD/native/usr/share/maude" \
    native/usr/bin/maude -no-banner -no-advise ../../test/fixtures/maude/artifact-flow.maude
)
```

The observed `rewrite` completed all three steps in seven rewrites. Both independent first-completion orders were reachable. Exhaustive terminal search for this fixture visited 15 states with 23 rewrites and found one final store. Each of the three forbidden searches returned `No solution`: binding the wrong-target decoy, bypassing the downstream predecessor, and binding with only a wrong-target input.

The fixture encodes selected SOP-like fields by hand and assumes unique wire IDs. Extending it would require explicit SOP-to-Maude semantics, validation of the emitted terms, an agreed rule order and replay format, and an effect boundary for operations whose outcomes are external. The finite search result applies to this fixture.
