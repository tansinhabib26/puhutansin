# Sanasto: 3000 Finnish words

3,007 everyday Finnish words for A1, A2 and B1 (the YKI intermediate level), each with an English meaning, word class, key forms and an original example sentence with its translation.

| File | What it is |
|---|---|
| `src/*.txt` | The source, one file per topic. One word per line: `fi\|class\|forms\|English\|level\|example\|example in English` |
| `build.py` | Checks the source and writes the two files below: `python3 vocab/build.py` |
| `sanasto-data.js` | The words as compact data for the courses (generated) |
| `sanasto-3000.csv` | The same words as a spreadsheet (UTF-8 with BOM, opens in Excel and Google Sheets) |
| `sanasto.js` | Shared helper used by both courses: level decks for the flashcards, the daily new-word limit and the search list |

Forms: nouns and adjectives show the genitive and partitive (`talon, taloa`). Verbs show the verb type and the *minä* form (`1: puhun`). All example sentences were written for this project.
