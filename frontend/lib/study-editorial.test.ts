import { describe, expect, it } from "vitest";
import { checkStudyEditorial } from "./study-editorial";

describe("study editorial checks", () => {
  it("reports normalized duplicate headings and prayers without changing the payload", () => {
    const prayer = "Lord, help us listen. Amen.";
    const payload = Object.freeze({
      title: "Listening well",
      references: Object.freeze(["James 1:19"]),
      reflection: `${prayer}\n\nLord, help us   listen. Amen.`,
      blocks: Object.freeze([
        Object.freeze({ type: "prayer", title: "Pause and pray", text: prayer }),
        Object.freeze({ type: "prayer", title: " pause  AND pray ", text: "Lord, help us   listen. Amen." }),
        Object.freeze({ type: "prayer", title: "Closing prayer", text: "Lord, help us act. Amen." }),
      ]),
    });
    const expected = [
      { code: "duplicate-heading", field: "blocks.1.title" },
      { code: "duplicate-prayer", field: "blocks.1.text" },
    ];
    expect(checkStudyEditorial(payload)).toMatchObject(expected);
    expect(checkStudyEditorial(payload)).toEqual(checkStudyEditorial(payload));
    expect(payload.blocks[1].title).toBe(" pause  AND pray ");
    expect(payload.blocks[1].text).toBe("Lord, help us   listen. Amen.");
  });

  it("checks legacy labels and authored headings without injecting reader fallback copy", () => {
    expect(checkStudyEditorial({
      title: "Listening well",
      body: "Scripture: James 1:19\n\n## Listen",
      reflection: "Prayer: Lord, guide us.\n\n## Listen\n\n### Closing prayer\n\nLord, guide us.",
    })).toMatchObject([
      { code: "duplicate-heading", field: "reflection.paragraphs.1.heading" },
      { code: "duplicate-prayer", field: "reflection.paragraphs.2" },
    ]);
    expect(checkStudyEditorial({ title: "Listening well", body: "Scripture: James 1:19" })).toEqual([]);
  });

  it("checks reference structure while accepting source links and common citation formats", () => {
    expect(checkStudyEditorial({
      title: "Listening well",
      references: [
        "https://example.org/source",
        "[Study notes](https://example.org/notes)",
        "Psalm 23",
        "1 John 3:16–18 (KJV)",
        "2 Tim. 2:1–3:5",
        "John 3:16a, 18–20; 4:1",
        "John 3::16",
        "John 0:16",
        "John 3:19–16",
        "John 3:16–2:18",
        "John 3:16,",
      ],
    }).map(warning => [warning.code, warning.field])).toEqual([
      ["malformed-reference", "references.6"],
      ["malformed-reference", "references.7"],
      ["malformed-reference", "references.8"],
      ["malformed-reference", "references.9"],
      ["malformed-reference", "references.10"],
    ]);
  });

  it("points to malformed Scripture blocks, quizzes, matching activities and reading metadata", () => {
    expect(checkStudyEditorial({
      title: "Listening well",
      references: ["James 1:19", "James 1:"],
      blocks: [
        { type: "scripture", title: "Scripture", text: "James 1:19\n\nJames 1:" },
        { type: "quiz", title: "Quiz", quiz: { reference: "James 1:0" } },
        { type: "activity", title: "Matching activity", matching: { reference: "James 1:19-" } },
      ],
      scriptureReading: { reference: "James :" },
    })).toMatchObject([
      { code: "malformed-reference", field: "blocks.0.text.2", location: "Section 1 Scripture, line 3" },
      { code: "malformed-reference", field: "blocks.1.quiz.reference" },
      { code: "malformed-reference", field: "blocks.2.matching.reference" },
      { code: "malformed-reference", field: "scriptureReading.reference" },
    ]);
  });

  it("flags missing title, passage, section title and image alternative text", () => {
    expect(checkStudyEditorial({
      title: " ",
      references: ["https://example.org/source"],
      blocks: [{ type: "introduction", title: "", text: "Listen." }],
      image: { assetId: "study-image", altText: " " },
    }).map(warning => [warning.code, warning.field])).toEqual([
      ["missing-metadata", "title"],
      ["missing-metadata", "image.altText"],
      ["missing-metadata", "blocks.0.title"],
      ["missing-metadata", "references"],
    ]);
  });

  it("suggests checking repeated function words in current prose only", () => {
    expect(checkStudyEditorial({
      title: "Listening well",
      references: ["James 1:19"],
      body: "Listen to the the passage.\n\nRead with with care.",
      reflection: "Very very quietly. What it is is good.",
      blocks: [{ type: "introduction", title: "Listen", text: "Listen to the the passage." }],
      scriptureReading: { reference: "James 1:19", verses: [{ number: 19, text: "The the example." }] },
    })).toMatchObject([
      { code: "repeated-word", field: "blocks.0.text.paragraphs.0", message: "Check whether “the” is repeated by mistake." },
      { code: "repeated-word", field: "body.paragraphs.1", message: "Check whether “with” is repeated by mistake." },
    ]);
  });
});
