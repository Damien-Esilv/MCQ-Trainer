# Question Types & Syntax Guide

← [Back to README](../README.md) · [Browse raw screenshots folder](../assets/question-types/)

MCQ Trainer supports **6 interactive question types** under a single unified model. Every format supports **Markdown**, **LaTeX (`$...$` / `$$...$$`)**, **syntax-highlighted code blocks**, **custom points (`[points:2]`)**, **explanations (`> Explication : ...`)**, and **images** (remote URLs, Base64 data URIs, or local images bundled in a `.zip` archive).

---

## Table of Contents

1. [Single Choice (`single` / `boolean`)](#1-single-choice-single--boolean)
2. [Multiple Choice (`multiple`, including 0 answers)](#2-multiple-choice-multiple-including-0-answers)
3. [Matching (`matching` — `one-to-one` & `one-to-many`)](#3-matching-matching--one-to-one--one-to-many)
4. [Ordering (`ordering`)](#4-ordering-ordering)
5. [Matrix Grid (`matrix` — `single-per-row` & `multiple-per-row`)](#5-matrix-grid-matrix--single-per-row--multiple-per-row)
6. [Fill in the Blanks (`cloze`)](#6-fill-in-the-blanks-cloze)
7. [Answer Display Modes](#answer-display-modes)

---

## 1. Single Choice (`single` / `boolean`)

- **Behavior**: Exclusive radio selection (`1` expected correct option). Covers **True / False** (`boolean` is accepted as an alias in JSON).
- **Bottom pinning**: Append `[pin]` in Markdown (or `"pinToBottom": true` in JSON) to keep an option such as `"None of the above"` pinned at the bottom even when choices are shuffled.

<p align="center">
  <img src="../assets/question-types/single.png" alt="Single-choice question with inline SVG diagram" width="85%" />
</p>

**Markdown**
````markdown
## Q1
Which protocol encrypts HTTP traffic?
- ( ) FTP
- (x) TLS / HTTPS
- ( ) SMTP
- ( ) None of the above [pin]
> Explication : HTTPS wraps HTTP inside a **TLS** encryption layer.
````

**JSON**
```json
{
  "id": "q1",
  "type": "single",
  "points": 1,
  "prompt": "Which protocol encrypts HTTP traffic?",
  "options": [
    { "id": "a", "text": "FTP" },
    { "id": "b", "text": "TLS / HTTPS" },
    { "id": "c", "text": "SMTP" },
    { "id": "d", "text": "None of the above", "pinToBottom": true }
  ],
  "correctOptionIds": ["b"],
  "explanation": "HTTPS wraps HTTP inside a **TLS** encryption layer."
}
```

---

## 2. Multiple Choice (`multiple`, including 0 answers)

- **Behavior**: Checkboxes allowing **0, 1, or more** correct answers.
- **0-answer support**: Leaving all lines unchecked (`- [ ]` only, or `"correctOptionIds": []`) expects the user to validate without selecting anything. If the user selects an option anyway, negative marking / `0` applies.
- **Scoring modes**: **Proportional** (partial credit per selection minus wrong penalties) or **All or nothing**.

<p align="center">
  <img src="../assets/question-types/multiple.png" alt="Multiple-choice question with TypeScript code block and KaTeX formulas" width="85%" />
</p>

**Markdown**
````markdown
## Q2 [points:2]
Which statements about algorithmic complexity are true?
- [x] Hash table lookup: $O(1)$ on average.
- [ ] Merge Sort: $O(n^2)$ in all cases.
- [x] Binary search on a sorted array: $O(\log n)$.
> Explication : Merge Sort runs in $O(n \log n)$ in the worst case.

## Q3
Which of these languages run natively in a browser without compilation?
- [ ] Python
- [ ] Java
- [ ] C#
> Explication : Validate without checking anything (none of these apply).
````

**JSON**
```json
{
  "id": "q2",
  "type": "multiple",
  "points": 2,
  "prompt": "Which statements about algorithmic complexity are true?",
  "options": [
    { "id": "a", "text": "Hash table lookup: $O(1)$ on average." },
    { "id": "b", "text": "Merge Sort: $O(n^2)$ in all cases." },
    { "id": "c", "text": "Binary search on a sorted array: $O(\\log n)$." }
  ],
  "correctOptionIds": ["a", "c"],
  "explanation": "Merge Sort runs in $O(n \\log n)$ in the worst case."
}
```

---

## 3. Matching (`matching` — `one-to-one` & `one-to-many`)

- **Behavior**: Associate each left-hand source item (A) with either **1** target (`[matching:single]` / `"one-to-one"`) or **0, 1, or more** targets (`[matching:multiple]` / `"one-to-many"`) from the right-hand list (B).
- **Distractors**: Add `+ Distractor => Unmatched target` in Markdown (or unreferenced `rightItems` in JSON) to introduce unmatched decoy choices. Target items are shuffled independently.

<p align="center">
  <img src="../assets/question-types/matching.png" alt="Multiple matching question with chip tags and distractor support" width="85%" />
</p>

**Markdown**
````markdown
## Q4 [matching:multiple] [points:2]
Match each file or layer to its role(s) in MCQ Trainer.
- tokens.css => Color palette ; Border radii
- i18n => UI translations
- IndexedDB => Offline local persistence
+ Distractor => Remote cloud deployment
> Explication : `Remote cloud deployment` is an unmatched distractor.
````

**JSON**
```json
{
  "id": "q4",
  "type": "matching",
  "matchingMode": "one-to-many",
  "points": 2,
  "prompt": "Match each file or layer to its role(s) in MCQ Trainer.",
  "leftItems": [
    { "id": "l1", "text": "tokens.css" },
    { "id": "l2", "text": "i18n" },
    { "id": "l3", "text": "IndexedDB" }
  ],
  "rightItems": [
    { "id": "r1", "text": "Color palette" },
    { "id": "r2", "text": "Border radii" },
    { "id": "r3", "text": "UI translations" },
    { "id": "r4", "text": "Offline local persistence" },
    { "id": "r5", "text": "Remote cloud deployment" }
  ],
  "correctMatches": {
    "l1": ["r1", "r2"],
    "l2": ["r3"],
    "l3": ["r4"]
  },
  "explanation": "`Remote cloud deployment` is an unmatched distractor."
}
```

---

## 4. Ordering (`ordering`)

- **Behavior**: Arrange items into their exact chronological or logical sequence via drag-and-drop or accessible Up/Down buttons (`↑` / `↓` keyboard shortcuts).
- **Initial shuffle**: Automatically shuffled at session start and guaranteed to differ from the solved order (for lists of 2+ items). Write items in the **correct order** in your source file.

<p align="center">
  <img src="../assets/question-types/ordering.png" alt="Ordering question with keyboard and button reordering" width="85%" />
</p>

**Markdown**
````markdown
## Q5 [ordering] [points:2]
Order the days of the week from first to last (Monday at the top).
1. Monday
2. Tuesday
3. Wednesday
4. Thursday
> Explication : Standard chronological order starts with **Monday** through **Thursday**.
````

**JSON**
```json
{
  "id": "q5",
  "type": "ordering",
  "points": 2,
  "prompt": "Order the days of the week from first to last (Monday at the top).",
  "items": [
    { "id": "i1", "text": "Monday" },
    { "id": "i2", "text": "Tuesday" },
    { "id": "i3", "text": "Wednesday" },
    { "id": "i4", "text": "Thursday" }
  ],
  "correctOrder": ["i1", "i2", "i3", "i4"],
  "explanation": "Standard chronological order starts with **Monday** through **Thursday**."
}
```

---

## 5. Matrix Grid (`matrix` — `single-per-row` & `multiple-per-row`)

- **Behavior**: Evaluate several row statements against shared columns (for example `True` / `False` / `Not mentioned`, or categories).
- **Modes**:
  - `[matrix:single]` / `"single-per-row"`: radio buttons per row.
  - `[matrix:multiple]` / `"multiple-per-row"`: checkboxes per row (`=> Col1 ; Col2` in Markdown).

<p align="center">
  <img src="../assets/question-types/matrix.png" alt="Matrix grid question with radio buttons per row" width="85%" />
</p>

**Markdown**
````markdown
## Q6 [matrix:single] [points:2]
Evaluate each technical statement.
| Colonnes: True | False |
- IndexedDB can store binary Blobs offline. => True
- CSS gradients are allowed in this design system. => False
> Explication : IndexedDB natively stores objects and Blobs offline; gradients are forbidden.
````

**JSON**
```json
{
  "id": "q6",
  "type": "matrix",
  "matrixMode": "single-per-row",
  "points": 2,
  "prompt": "Evaluate each technical statement.",
  "columns": [
    { "id": "c1", "text": "True" },
    { "id": "c2", "text": "False" }
  ],
  "rows": [
    { "id": "r1", "text": "IndexedDB can store binary Blobs offline." },
    { "id": "r2", "text": "CSS gradients are allowed in this design system." }
  ],
  "correctMatrix": {
    "r1": ["c1"],
    "r2": ["c2"]
  },
  "explanation": "IndexedDB natively stores objects and Blobs offline; gradients are forbidden."
}
```

---

## 6. Fill in the Blanks (`cloze`)

- **Behavior**: Inline rounded dropdown selectors embedded directly inside the prompt sentence (`{{1}}`, `{{2}}`, ... in JSON, or `{=correct | distractor 1 | distractor 2}` directly in Markdown).

<p align="center">
  <img src="../assets/question-types/cloze.png" alt="Cloze fill-in-the-blanks question with inline dropdown selectors" width="85%" />
</p>

**Markdown**
````markdown
## Q7 [cloze]
In CSS, global colors are centralized in {=tokens.css | main.tsx | index.html} and mathematical formulas are rendered using {=KaTeX | Bootstrap | jQuery}.
> Explication : Design tokens live in `tokens.css` and math renders with `KaTeX`.
````

**JSON**
```json
{
  "id": "q7",
  "type": "cloze",
  "points": 1,
  "prompt": "In CSS, global colors are centralized in {{1}} and mathematical formulas are rendered using {{2}}.",
  "blanks": {
    "1": { "options": ["tokens.css", "main.tsx", "index.html"], "correctOption": "tokens.css" },
    "2": { "options": ["KaTeX", "Bootstrap", "jQuery"], "correctOption": "KaTeX" }
  },
  "explanation": "Design tokens live in `tokens.css` and math renders with `KaTeX`."
}
```

---

## Answer Display Modes

Before starting any session, you can override how choice questions (`single` & `multiple`) are displayed without altering the underlying quiz:

- **Mixed / Per question (default)**: Renders each question using its exact declared type and displays a cardinality badge (`1 answer`, `0 or more answers`, etc.).
- **Multiple choice everywhere (exam mode)**: Renders both `single` and `multiple` questions with square checkboxes so cardinality hints are hidden during exam simulation.
- **Single choice only**: Enabled automatically when every question in the quiz has a single expected answer.
